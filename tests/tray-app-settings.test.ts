/**
 * N21/N22 testovi: skrivanje u tray, Escape odluka, postavke aplikacije izvan sefa,
 * validacija i registracija Auto-Type prečaca s injektiranim globalShortcut,
 * i18n parnost 5 jezika te statičke provjere main/renderer povezivanja.
 *
 * Pokretanje: npm run test:tray-app-settings
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decideWindowAction } from '../src/main/window-behavior.js';
import {
  appSettingsPath,
  loadAppSettings,
  saveAppSettings,
  updateAppSettings,
} from '../src/main/app-settings.js';
import {
  createAutoTypeShortcutRegistrar,
  type GlobalShortcutLike,
} from '../src/main/autotype-shortcut.js';
import { AutoTypeConfigSchema, AUTO_TYPE_PRESETS } from '../src/main/autotype-config.js';
import { validateAutoTypeShortcut } from '../src/shared/autotype-shortcut.js';
import {
  APP_SETTINGS_LABELS,
  DEFAULT_APP_SETTINGS,
  formatAppSettingsLabel,
} from '../src/shared/app-settings.js';
import {
  AppSettingsGetArgs,
  AppSettingsSchema,
  AppSettingsUpdateArgs,
  IPC,
  WindowHideToTrayArgs,
} from '../src/shared/ipc.js';
import { decideEscapeAction, isEditableElement } from '../src/renderer/lib/escape-hide.js';
import { DICTS, LANGS, translate, type I18nKey } from '../src/renderer/i18n.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

const read = (p: string) => readFile(p, 'utf8');

const DEFAULTS = { closeToTray: false, lockOnHideToTray: true };

function makeFakeShortcut() {
  const active = new Map<string, () => void>();
  const calls: string[] = [];
  const failFor = new Set<string>();
  const throwFor = new Set<string>();
  const fake: GlobalShortcutLike = {
    register(accelerator, callback) {
      calls.push(`register:${accelerator}`);
      if (throwFor.has(accelerator)) throw new Error('boom');
      if (failFor.has(accelerator) || active.has(accelerator)) return false;
      active.set(accelerator, callback);
      return true;
    },
    unregister(accelerator) {
      calls.push(`unregister:${accelerator}`);
      active.delete(accelerator);
    },
    isRegistered(accelerator) {
      return active.has(accelerator);
    },
  };
  return { fake, active, calls, failFor, throwFor };
}

console.log('QPass — N21/N22 testovi (tray ponašanje i postavke aplikacije)\n');

// ---------- N21: čista odluka o prozoru ----------
await step('Zadane postavke: X zatvara aplikaciju, skrivanje u tray zaključava sef', () => {
  assert.deepEqual(DEFAULT_APP_SETTINGS, DEFAULTS);
  assert.equal(DEFAULT_APP_SETTINGS.closeToTray, false, 'closeToTray je ISKLJUČEN po defaultu');
  assert.equal(DEFAULT_APP_SETTINGS.lockOnHideToTray, true, 'lockOnHideToTray je UKLJUČEN po defaultu');
});

await step('Odluka: minimize i escape skrivaju u tray, lock zavisi od lockOnHideToTray', () => {
  for (const trigger of ['minimize', 'escape'] as const) {
    assert.deepEqual(
      decideWindowAction(trigger, { closeToTray: false, lockOnHideToTray: true }),
      { action: 'hide', lock: true },
      `${trigger}: skriva i zaključava`,
    );
    assert.deepEqual(
      decideWindowAction(trigger, { closeToTray: false, lockOnHideToTray: false }),
      { action: 'hide', lock: false },
      `${trigger}: skriva bez zaključavanja`,
    );
  }
});

await step('Odluka: X bez opcije zatvara aplikaciju (ne zaključava), s opcijom skriva u tray', () => {
  assert.deepEqual(
    decideWindowAction('close', { closeToTray: false, lockOnHideToTray: true }),
    { action: 'close', lock: false },
    'X zatvara aplikaciju',
  );
  assert.deepEqual(
    decideWindowAction('close', { closeToTray: true, lockOnHideToTray: true }),
    { action: 'hide', lock: true },
    'X skriva u tray i zaključava',
  );
  assert.deepEqual(
    decideWindowAction('close', { closeToTray: true, lockOnHideToTray: false }),
    { action: 'hide', lock: false },
    'X skriva u tray bez zaključavanja',
  );
});

await step('Odluka: već skriven prozor se ignorira (nema dvostrukog zaključavanja)', () => {
  for (const trigger of ['minimize', 'escape', 'close'] as const) {
    const decision = decideWindowAction(
      trigger,
      { closeToTray: true, lockOnHideToTray: true },
      { hidden: true },
    );
    assert.equal(decision.lock, false, `${trigger}: hidden nikad ne zaključava ponovno`);
    assert.equal(decision.action, 'ignore');
  }
});

await step('Odluka: Auto-Type resume skriva u tray, ali NIKAD ne zaključava sef', () => {
  for (const settings of [
    { closeToTray: false, lockOnHideToTray: true },
    { closeToTray: true, lockOnHideToTray: true },
    { closeToTray: false, lockOnHideToTray: false },
  ]) {
    assert.deepEqual(decideWindowAction('autotype-resume', settings), { action: 'hide', lock: false });
  }
});

// ---------- N21: Escape odluka ----------
await step('Escape skriva samo bez modala, forme zapisa i aktivnog unosa u polje', () => {
  const base = { key: 'Escape', hasModal: false, hasEntryForm: false, isEditable: false };
  assert.equal(decideEscapeAction(base), 'hide');
  assert.equal(decideEscapeAction({ ...base, hasModal: true }), 'ignore', 'otvoren modal blokira skrivanje');
  assert.equal(decideEscapeAction({ ...base, hasEntryForm: true }), 'ignore', 'forma zapisa blokira skrivanje');
  assert.equal(decideEscapeAction({ ...base, isEditable: true }), 'ignore', 'aktivno tekstualno polje blokira skrivanje');
  assert.equal(decideEscapeAction({ ...base, repeat: true }), 'ignore', 'držanje Escape ne ponavlja skrivanje');
  assert.equal(decideEscapeAction({ ...base, key: 'Enter' }), 'ignore');
  assert.equal(decideEscapeAction({ ...base, key: 'a' }), 'ignore');
});

await step('isEditableElement prepoznaje input/textarea/select i contenteditable', () => {
  assert.equal(isEditableElement({ tagName: 'INPUT' }), true);
  assert.equal(isEditableElement({ tagName: 'textarea' }), true);
  assert.equal(isEditableElement({ tagName: 'SELECT' }), true);
  assert.equal(isEditableElement({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableElement({ tagName: 'DIV', isContentEditable: false }), false);
  assert.equal(isEditableElement({ tagName: 'BUTTON' }), false);
  assert.equal(isEditableElement(null), false);
  assert.equal(isEditableElement(undefined), false);
});

// ---------- N22: postavke aplikacije izvan sefa ----------
await step('IPC sheme: app-settings i window:hide-to-tray su stroge', () => {
  assert.equal(IPC.appSettingsGet, 'app-settings:get');
  assert.equal(IPC.appSettingsUpdate, 'app-settings:update');
  assert.equal(IPC.windowHideToTray, 'window:hide-to-tray');

  assert.equal(AppSettingsSchema.safeParse(DEFAULTS).success, true);
  assert.equal(AppSettingsSchema.safeParse({ ...DEFAULTS, extra: 1 }).success, false);
  assert.equal(AppSettingsSchema.safeParse({ closeToTray: 'da', lockOnHideToTray: true }).success, false);
  assert.equal(AppSettingsSchema.safeParse({ closeToTray: false }).success, false, 'oba polja su obavezna u punoj shemi');

  assert.equal(AppSettingsGetArgs.safeParse({}).success, true);
  assert.equal(AppSettingsGetArgs.safeParse({ closeToTray: true }).success, false, 'get ne prima polja');
  assert.equal(AppSettingsUpdateArgs.safeParse({}).success, true);
  assert.equal(AppSettingsUpdateArgs.safeParse({ closeToTray: true }).success, true);
  assert.equal(AppSettingsUpdateArgs.safeParse({ lockOnHideToTray: false }).success, true);
  assert.equal(AppSettingsUpdateArgs.safeParse({ extra: true }).success, false);
  assert.equal(AppSettingsUpdateArgs.safeParse({ closeToTray: 1 }).success, false);

  assert.equal(WindowHideToTrayArgs.safeParse({}).success, true);
  assert.equal(WindowHideToTrayArgs.safeParse({ x: 1 }).success, false);
});

await step('Postavke se spremaju u userData/app-settings.json (izvan sefa) i čitaju bez sefa', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qpass-app-settings-'));
  try {
    assert.equal(appSettingsPath(dir), join(dir, 'app-settings.json'));
    assert.deepEqual(loadAppSettings(dir), DEFAULTS, 'bez datoteke -> zadane vrijednosti');

    saveAppSettings(dir, { closeToTray: true, lockOnHideToTray: false });
    const raw = await readFile(join(dir, 'app-settings.json'), 'utf8');
    assert.deepEqual(JSON.parse(raw), { closeToTray: true, lockOnHideToTray: false });
    assert.deepEqual(loadAppSettings(dir), { closeToTray: true, lockOnHideToTray: false });

    // Djelomična izmjena čuva drugo polje.
    assert.deepEqual(updateAppSettings(dir, { closeToTray: false }), {
      closeToTray: false,
      lockOnHideToTray: false,
    });
    assert.deepEqual(updateAppSettings(dir, { lockOnHideToTray: true }), {
      closeToTray: false,
      lockOnHideToTray: true,
    });

    // Neispravan patch ne mijenja spremljene postavke.
    assert.throws(() => updateAppSettings(dir, { extra: true }));
    assert.throws(() => updateAppSettings(dir, { closeToTray: 'ne' }));
    assert.deepEqual(loadAppSettings(dir), { closeToTray: false, lockOnHideToTray: true });

    // Neispravan JSON -> zadane vrijednosti.
    await writeFile(join(dir, 'app-settings.json'), '{ nije json', 'utf8');
    assert.deepEqual(loadAppSettings(dir), DEFAULTS);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

await step('Zaključan sef ne čita nijednu postavku iz sefa (modul i handleri bez vaulta)', async () => {
  const mod = await read('src/main/app-settings.ts');
  assert.equal(/vault|getSecuritySettings|VaultSession/i.test(mod), false, 'app-settings modul ne dira sef');
  assert.ok(mod.includes("'app-settings.json'"), 'odvojena datoteka u userData');

  const main = await read('src/main/index.ts');
  const getStart = main.indexOf('ipcMain.handle(IPC.appSettingsGet');
  const updateStart = main.indexOf('ipcMain.handle(IPC.appSettingsUpdate', getStart);
  const minimizeStart = main.indexOf('ipcMain.handle(IPC.windowMinimize', updateStart);
  assert.ok(getStart >= 0 && updateStart > getStart && minimizeStart > updateStart, 'handleri postoje u nizu');
  const handlers = main.slice(getStart, minimizeStart);
  assert.equal(/\bvault\b/.test(handlers), false, 'app-settings handleri ne čitaju sef');
  assert.equal(/settingsGet|settingsUpdate|getSecuritySettings/.test(handlers), false, 'ne koriste sigurnosne postavke sefa');
  assert.ok(handlers.includes('parse(AppSettingsGetArgs'), 'get validira args');
  assert.ok(handlers.includes('parse(AppSettingsUpdateArgs'), 'update validira args');
  assert.ok(main.includes("loadAppSettings(app.getPath('userData'))"), 'postavke se učitavaju iz userData pri startu');
  assert.ok(handlers.includes("updateAppSettings(app.getPath('userData'), a)"), 'spremanje ide u userData');

  const section = await read('src/renderer/components/AppSettingsSection.tsx');
  assert.equal(/settingsGet|settingsUpdate|getSecuritySettings/.test(section), false, 'lock screen ne čita postavke sefa');
  assert.ok(section.includes('window.qvault.appSettingsGet()'), 'učitava postavke aplikacije');
  assert.ok(section.includes('window.qvault.appSettingsUpdate('), 'sprema postavke aplikacije');
  assert.ok(section.includes('window.qvault.autotypeConfigure('), 'mijenja Auto-Type prečac');
  assert.ok(section.includes('validateAutoTypeShortcut('), 'validira prečac prije slanja');
  assert.ok(section.includes("t('appSettings.closeToTray')"), 'oznaka X-u-tray je lokalizirana');
  assert.ok(section.includes("t('appSettings.lockOnHideToTray')"), 'oznaka lock-on-hide je lokalizirana');
  assert.ok(section.includes('setLang('), 'jezik se mijenja s lock screena');

  const lock = await read('src/renderer/components/LockScreen.tsx');
  assert.ok(lock.includes('<AppSettingsSection />'), 'lock screen prikazuje odjeljak Postavke aplikacije');
  assert.equal(/settingsGet|settingsUpdate|getSecuritySettings/.test(lock), false, 'LockScreen ne čita postavke sefa');

  const preload = await read('src/preload/index.ts');
  assert.ok(preload.includes('appSettingsGet: () => invoke<{ settings: AppSettings }>(IPC.appSettingsGet)'));
  assert.ok(preload.includes('IPC.appSettingsUpdate, settings'));
  assert.ok(preload.includes('IPC.windowHideToTray'));
});

// ---------- N22: validacija i registracija prečaca ----------
await step('Validacija prečaca: barem jedan modifikator, bez Ctrl+Alt+Delete', () => {
  for (const valid of ['Ctrl+Alt+A', 'Ctrl+Shift+L', 'Ctrl+Alt+P', 'Alt+Shift+F1', 'CmdOrCtrl+Alt+K', 'Ctrl+1']) {
    assert.deepEqual(validateAutoTypeShortcut(valid), { ok: true, value: valid }, `${valid} je valjan`);
  }
  assert.deepEqual(validateAutoTypeShortcut('A'), { ok: false, code: 'modifier-required' });
  assert.deepEqual(validateAutoTypeShortcut('F5'), { ok: false, code: 'modifier-required' });
  assert.deepEqual(validateAutoTypeShortcut('Ctrl+Alt+Delete'), { ok: false, code: 'ctrl-alt-delete' });
  assert.deepEqual(validateAutoTypeShortcut('Ctrl+Alt+Del'), { ok: false, code: 'ctrl-alt-delete' });
  assert.deepEqual(validateAutoTypeShortcut('Control+Alt+Delete'), { ok: false, code: 'ctrl-alt-delete' });
  assert.deepEqual(validateAutoTypeShortcut('CmdOrCtrl+Alt+Delete'), { ok: false, code: 'ctrl-alt-delete' });
  assert.deepEqual(validateAutoTypeShortcut('Ctrl+Shift+Delete'), { ok: false, code: 'invalid' });
  assert.deepEqual(validateAutoTypeShortcut('Ctrl+Alt+F13'), { ok: false, code: 'invalid' });
  assert.deepEqual(validateAutoTypeShortcut('Ctrl+Alt+Space'), { ok: false, code: 'invalid' });
  assert.deepEqual(validateAutoTypeShortcut(''), { ok: false, code: 'invalid' });
  assert.deepEqual(validateAutoTypeShortcut('Ctrl+Alt+'), { ok: false, code: 'invalid' });

  for (const preset of AUTO_TYPE_PRESETS) {
    assert.equal(AutoTypeConfigSchema.safeParse({ shortcut: preset, autoEnter: false }).success, true, `preset ${preset}`);
  }
  assert.equal(AutoTypeConfigSchema.safeParse({ shortcut: 'A', autoEnter: false }).success, false);
  assert.equal(AutoTypeConfigSchema.safeParse({ shortcut: 'Ctrl+Alt+Delete', autoEnter: false }).success, false);
});

await step('Registrar (injektirani globalShortcut): promjena bez restarta, zauzet prečac čuva stari', () => {
  const { fake, active, calls, failFor, throwFor } = makeFakeShortcut();
  const registrar = createAutoTypeShortcutRegistrar(fake);
  let triggered = 0;
  const onTrigger = () => { triggered += 1; };

  const first = registrar.register('Ctrl+Alt+A', onTrigger);
  assert.deepEqual(first, { status: 'registered', taken: false });
  assert.equal(registrar.registeredShortcut, 'Ctrl+Alt+A');
  assert.equal(registrar.isRegistered('Ctrl+Alt+A'), true);
  assert.deepEqual(calls, ['register:Ctrl+Alt+A']);
  active.get('Ctrl+Alt+A')?.();
  assert.equal(triggered, 1, 'okidač radi');

  // Isti prečac: idempotentno, bez ponovne registracije.
  assert.deepEqual(registrar.register('Ctrl+Alt+A', onTrigger), { status: 'registered', taken: false });
  assert.deepEqual(calls, ['register:Ctrl+Alt+A'], 'isti prečac se ne registrira dvaput');

  // Zauzet novi prečac: stari ostaje aktivan i registriran.
  failFor.add('Ctrl+Shift+L');
  assert.deepEqual(registrar.register('Ctrl+Shift+L', onTrigger), { status: 'taken', taken: true });
  assert.equal(registrar.registeredShortcut, 'Ctrl+Alt+A', 'stari prečac ostaje spremljen');
  assert.equal(registrar.isRegistered('Ctrl+Alt+A'), true, 'stari prečac ostaje aktivan');
  assert.equal(active.has('Ctrl+Shift+L'), false);
  assert.deepEqual(calls.slice(-1), ['register:Ctrl+Shift+L']);

  // Greška registracije: stari ostaje aktivan.
  throwFor.add('Ctrl+Alt+P');
  const err = registrar.register('Ctrl+Alt+P', onTrigger);
  assert.equal(err.status, 'error');
  assert.equal(err.taken, false);
  assert.ok(err.error && err.error.length > 0);
  assert.equal(registrar.registeredShortcut, 'Ctrl+Alt+A');

  // Uspješna promjena: novi se registrira prije odjave starog.
  failFor.delete('Ctrl+Shift+L');
  calls.length = 0;
  assert.deepEqual(registrar.register('Ctrl+Shift+L', onTrigger), { status: 'registered', taken: false });
  assert.deepEqual(calls, ['register:Ctrl+Shift+L', 'unregister:Ctrl+Alt+A'], 'novi prije odjave starog');
  assert.equal(registrar.registeredShortcut, 'Ctrl+Shift+L');
  assert.equal(registrar.isRegistered('Ctrl+Shift+L'), true);
  assert.equal(registrar.isRegistered('Ctrl+Alt+A'), false);

  // dispose odjavljuje aktivni prečac.
  registrar.dispose();
  assert.equal(registrar.registeredShortcut, null);
  assert.equal(active.size, 0);
});

await step('i18n parnost 5 jezika: sve oznake postavki aplikacije i poruke o zauzetom prečacu', () => {
  const baseKeys = Object.keys(DICTS.hr).sort();
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(DICTS[lang]).sort(), baseKeys, `${lang}: skup ključeva`);
    for (const key of Object.keys(APP_SETTINGS_LABELS.hr) as (keyof typeof APP_SETTINGS_LABELS.hr)[]) {
      const text = translate(lang, key as I18nKey);
      assert.ok(text.trim().length > 0, `${lang}: ${key} ne smije biti prazan`);
      assert.equal(text, APP_SETTINGS_LABELS[lang][key], `${lang}: ${key} odgovara tablici`);
    }
  }
  for (const key of Object.keys(APP_SETTINGS_LABELS.hr) as (keyof typeof APP_SETTINGS_LABELS.hr)[]) {
    if (key === 'appSettings.notifyTitle') continue;
    const texts = new Set(LANGS.map((l) => APP_SETTINGS_LABELS[l][key]));
    assert.equal(texts.size, LANGS.length, `${key}: svaki jezik ima vlastiti prijevod`);
  }
  assert.equal(APP_SETTINGS_LABELS.hr['appSettings.title'], 'Postavke aplikacije');
  assert.equal(APP_SETTINGS_LABELS.hr['appSettings.closeToTray'], 'Zatvaranje (X) skriva u tray');
  assert.equal(APP_SETTINGS_LABELS.hr['appSettings.lockOnHideToTray'], 'Zaključaj sef pri skrivanju u tray');
  assert.equal(APP_SETTINGS_LABELS.hr['appSettings.shortcutTaken'], 'Prečac je zauzet drugom aplikacijom.');
  assert.equal(
    formatAppSettingsLabel('hr', 'appSettings.shortcutActive', { shortcut: 'Ctrl+Alt+A' }),
    'Prečac Ctrl+Alt+A je aktivan.',
  );
  const taken = formatAppSettingsLabel('hr', 'appSettings.shortcutTakenStatus', { shortcut: 'Ctrl+Shift+L' });
  assert.ok(taken.includes('Ctrl+Shift+L') && taken.includes('zauzet drugom aplikacijom'), 'jasna poruka za zauzet prečac');
});

// ---------- Statičke provjere povezivanja ----------
await step('Main: minimize/close/escape/resume kroz odluku; prečac kroz registrar + obavijest', async () => {
  const main = await read('src/main/index.ts');
  assert.ok(main.includes("from './window-behavior.js'"), 'uvozi čistu odluku');
  assert.ok(main.includes("from './app-settings.js'"), 'uvozi postavke izvan sefa');
  assert.ok(main.includes("from './autotype-shortcut.js'"), 'uvozi registrar prečaca');
  assert.ok(main.includes('createAutoTypeShortcutRegistrar(globalShortcut)'), 'injektira globalShortcut');
  assert.ok(main.includes("requestWindowAction('minimize')"), 'IPC minimize ide kroz odluku');
  assert.ok(main.includes("requestWindowAction('escape')"), 'IPC hide-to-tray ide kroz odluku');
  assert.ok(main.includes("decideWindowAction('close', appSettings, { hidden: hiddenToTray })"), 'X poštuje opciju');
  assert.ok(main.includes('win.setSkipTaskbar(true)'), 'skrivanje uklanja prozor iz taskbara');
  assert.ok(main.includes('win.setSkipTaskbar(false)'), 'vraćanje prozora ga vraća u taskbar');
  assert.ok(main.includes('registerAutoTypeShortcut({ notifyOnTaken: true })'), 'startup obavijest kad je prečac zauzet');
  assert.ok(main.includes('new Notification({'), 'obavijest koristi Electron Notification');
  assert.ok(main.includes("'appSettings.shortcutTaken'"), 'obavijest koristi lokaliziranu poruku');
  assert.ok(main.includes("if (isQuitting) return;"), 'izlazak ne blokira close handler');
  assert.ok(main.includes('isQuitting = true;'), 'before-quit postavlja zastavicu izlaska');
  assert.ok(main.includes('shortcutRegistrar?.dispose()'), 'prečac se odjavljuje pri izlasku');
  assert.match(main, /showMainWindow\(\);\s*\n\s*sendToRenderer\('autotype:request'\)/, 'prečac na zaključanom sefu vraća prozor u fokus');
  assert.ok(main.includes('function sendToRenderer('), 'postoji sigurno slanje rendereru');
  assert.match(main, /function sendToRenderer[\s\S]*?win\.isDestroyed\(\)[\s\S]*?contents\.isDestroyed\(\)/, 'guard za uništen prozor i webContents');
  assert.equal(/win\?\.webContents\.send/.test(main), false, 'nema sirovog win?.webContents.send');
  assert.ok(main.includes("vault.on('locked', (reason) => sendToRenderer('vault:locked', reason))"), 'vault:locked ide kroz sigurno slanje');
  assert.ok(main.includes('hiddenToTray = true;'), 'skrivanje bilježi stanje');

  const app = await read('src/renderer/App.tsx');
  assert.ok(app.includes('decideEscapeAction({'), 'App koristi čistu Escape odluku');
  assert.ok(app.includes("hasModal: document.querySelector('.totp-modal-backdrop') !== null"), 'modal blokira Escape');
  assert.ok(app.includes("hasEntryForm: document.querySelector('[data-entry-editor]') !== null"), 'forma zapisa blokira Escape');
  assert.ok(app.includes('isEditableElement(document.activeElement)'), 'aktivno polje blokira Escape');
  assert.ok(app.includes('window.qvault.windowHideToTray()'), 'Escape skriva prozor u tray');

  const editor = await read('src/renderer/components/EntryEditor.tsx');
  assert.equal((editor.match(/data-entry-editor="true"/g) ?? []).length, 2, 'oba prikaza editora su označena');
});

console.log('\nSvi N21/N22 testovi prošli. ✔');
