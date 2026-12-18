/**
 * N16 testovi: forma Novi zapis / Uredi zapis — širina polja lozinke i
 * kontekstni izbornik + clipboard zaštita.
 *
 *  - čista odluka "smije li se kopirati iz polja" (maskirano → ne, prikazano → kroz guard,
 *    ostala polja → nativno)
 *  - čista logika kontekstnog izbornika (samo input/textarea, cut/copy/paste/selectAll)
 *  - i18n parnost novih stringova u 5 jezika
 *  - statička provjera da nijedan handler ne blokira contextmenu/copy/paste/cut
 *    (osim svjesnog, scoped presretanja copy/cut na polju lozinke radi clipboardGuarda)
 *
 * Pokretanje: npm run test:context-menu
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  CONTEXT_MENU_LABELS,
  UI_LANGS,
  buildContextMenuTemplate,
  isEditableTextField,
  langFromLocale,
  type ContextMenuInfo,
  type UiLang,
} from '../src/shared/context-menu.js';
import {
  ClipboardCopyTextArgs,
  IPC,
  SetLanguageArgs,
} from '../src/shared/ipc.js';
import {
  cutSelection,
  decideClipboardAction,
  selectedText,
} from '../src/renderer/lib/clipboard-field.js';
import { DICTS, LANGS, translate, type I18nKey } from '../src/renderer/i18n.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

const read = (p: string) => readFile(p, 'utf8');
const ALL_FLAGS = { canCut: true, canCopy: true, canPaste: true, canSelectAll: true };

function params(overrides: Partial<ContextMenuInfo> = {}): ContextMenuInfo {
  return {
    isEditable: true,
    formControlType: 'input-text',
    editFlags: ALL_FLAGS,
    ...overrides,
  };
}

console.log('QPass — N16 testovi (širina polja lozinke, kontekstni izbornik, clipboard)\n');

await step('Odluka o kopiranju: maskirana lozinka → ne, prikazana → kroz guard, ostala polja → nativno', () => {
  assert.equal(decideClipboardAction('password', false), 'disabled');
  assert.equal(decideClipboardAction('password', true), 'guard');
  assert.equal(decideClipboardAction('other', false), 'native');
  assert.equal(decideClipboardAction('other', true), 'native');
});

await step('Pomoćnici za odabir: selectedText i cutSelection', () => {
  assert.equal(selectedText('abcdef', 1, 4), 'bcd');
  assert.equal(selectedText('abcdef', 3, 3), '');
  assert.equal(selectedText('abcdef', null, null), '');
  assert.equal(selectedText('abcdef', 4, 2), '');
  assert.equal(cutSelection('abcdef', 1, 4), 'aef');
  assert.equal(cutSelection('abcdef', 2, 2), 'abcdef');
  assert.equal(cutSelection('abcdef', null, null), 'abcdef');
});

await step('IPC: stroge sheme za clipboard:copy-text i ui:set-language', () => {
  assert.equal(IPC.clipboardCopyText, 'clipboard:copy-text');
  assert.equal(IPC.uiSetLanguage, 'ui:set-language');

  assert.equal(ClipboardCopyTextArgs.safeParse({ text: 'lozinka-123' }).success, true);
  assert.equal(ClipboardCopyTextArgs.safeParse({ text: '' }).success, false, 'prazan tekst se odbija');
  assert.equal(ClipboardCopyTextArgs.safeParse({ text: 'x'.repeat(4097) }).success, false, 'predugačak tekst se odbija');
  assert.equal(ClipboardCopyTextArgs.safeParse({ text: 'x', extra: 1 }).success, false, 'nepoznata polja su zabranjena');

  for (const lang of UI_LANGS) {
    assert.equal(SetLanguageArgs.safeParse({ lang }).success, true, `jezik ${lang}`);
  }
  assert.equal(SetLanguageArgs.safeParse({ lang: 'es' }).success, false);
  assert.equal(SetLanguageArgs.safeParse({ lang: 'hr', extra: 1 }).success, false);
  assert.equal(SetLanguageArgs.safeParse({}).success, false);
});

await step('Kontekstni izbornik: prikazuje se samo za tekstualna polja (input, textarea)', () => {
  for (const type of ['input-text', 'input-password', 'input-search', 'input-email', 'input-url', 'text-area']) {
    assert.equal(isEditableTextField({ isEditable: true, formControlType: type }), true, `${type} je polje za unos`);
  }
  for (const type of ['none', 'select-one', 'input-checkbox', 'input-radio', 'input-button', 'input-file', 'input-range']) {
    assert.equal(isEditableTextField({ isEditable: true, formControlType: type }), false, `${type} nije tekstualno polje`);
  }
  assert.equal(isEditableTextField({ isEditable: false, formControlType: 'input-text' }), false, 'ne-editabilno');
  assert.deepEqual(buildContextMenuTemplate(params({ isEditable: false }), 'hr'), [], 'ne-editabilno → prazan izbornik');
  assert.deepEqual(buildContextMenuTemplate(params({ formControlType: 'select-one' }), 'hr'), [], 'select → prazan izbornik');
});

await step('Kontekstni izbornik: cut, copy, paste, selectAll s ulogama i lokaliziranim oznakama', () => {
  for (const lang of LANGS) {
    const items = buildContextMenuTemplate(params(), lang);
    assert.deepEqual(items.map((i) => i.role), ['cut', 'copy', 'paste', 'selectAll']);
    for (const item of items) {
      assert.equal(item.enabled, true);
      assert.ok(item.label.length > 0, `${lang}: oznaka ne smije biti prazna`);
      assert.notEqual(item.label, `contextMenu.${item.role === 'selectAll' ? 'selectAll' : item.role}`);
    }
    assert.equal(items[0]?.label, translate(lang, 'contextMenu.cut'));
    assert.equal(items[1]?.label, translate(lang, 'contextMenu.copy'));
    assert.equal(items[2]?.label, translate(lang, 'contextMenu.paste'));
    assert.equal(items[3]?.label, translate(lang, 'contextMenu.selectAll'));
  }
});

await step('Maskirana lozinka: cut i copy su onemogućeni, paste i selectAll dopušteni', () => {
  const items = buildContextMenuTemplate(params({ formControlType: 'input-password' }), 'hr');
  assert.deepEqual(items.map((i) => i.role), ['cut', 'copy', 'paste', 'selectAll']);
  assert.equal(items[0]?.enabled, false, 'cut na maskiranoj lozinci je onemogućen');
  assert.equal(items[1]?.enabled, false, 'copy na maskiranoj lozinci je onemogućen');
  assert.equal(items[2]?.enabled, true, 'paste je dopušten');
  assert.equal(items[3]?.enabled, true, 'selectAll je dopušten');

  const noPaste = buildContextMenuTemplate(
    params({ editFlags: { ...ALL_FLAGS, canPaste: false, canCopy: false } }),
    'en',
  );
  assert.equal(noPaste[1]?.enabled, false);
  assert.equal(noPaste[2]?.enabled, false);
});

await step('Jezik izbornika iz locale-a i i18n parnost novih stringova (5 jezika)', () => {
  assert.equal(langFromLocale('hr-HR'), 'hr');
  assert.equal(langFromLocale('en-US'), 'en');
  assert.equal(langFromLocale('de'), 'de');
  assert.equal(langFromLocale('fr-FR'), 'fr');
  assert.equal(langFromLocale('it-IT'), 'it');
  assert.equal(langFromLocale('es-ES'), 'hr');
  assert.equal(langFromLocale(null), 'hr');

  const baseKeys = Object.keys(DICTS.hr).sort();
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(DICTS[lang]).sort(), baseKeys, `${lang}: skup ključeva mora biti jednak`);
    for (const key of Object.keys(CONTEXT_MENU_LABELS.hr) as (keyof typeof CONTEXT_MENU_LABELS.hr)[]) {
      const text = translate(lang, key as I18nKey);
      assert.ok(text.trim().length > 0, `${lang}: ${key} ne smije biti prazan`);
      assert.notEqual(text, key, `${lang}: ${key} mora biti preveden`);
      assert.equal(text, CONTEXT_MENU_LABELS[lang as UiLang][key], `${lang}: ${key} mora odgovarati main tablici`);
    }
  }
  for (const key of Object.keys(CONTEXT_MENU_LABELS.hr) as (keyof typeof CONTEXT_MENU_LABELS.hr)[]) {
    const labels = new Set(LANGS.map((l) => translate(l, key as I18nKey)));
    assert.equal(labels.size, LANGS.length, `${key}: svaki jezik ima svoj prijevod`);
  }
});

await step('Statička provjera: nijedan handler ne blokira contextmenu/copy/paste/cut', async () => {
  const files = [
    'src/main/index.ts',
    'src/main/autotype.ts',
    'src/renderer/App.tsx',
    'src/renderer/components/EntryEditor.tsx',
    'src/renderer/components/SettingsView.tsx',
    'src/renderer/components/LockScreen.tsx',
    'src/renderer/components/AboutView.tsx',
    'src/renderer/components/EntryCard.tsx',
    'src/renderer/components/VaultView.tsx',
    'src/renderer/components/TotpImportModal.tsx',
    'src/renderer/components/Markdown.tsx',
    'src/renderer/components/PasswordGenerator.tsx',
  ];
  const sources = new Map<string, string>();
  for (const f of files) sources.set(f, await read(f));

  for (const [f, src] of sources) {
    assert.equal(/addEventListener\(\s*['"](?:contextmenu|copy|cut)['"]/.test(src), false, `${f}: globalni copy/cut/contextmenu listener`);
    assert.equal(/onContextMenu=/.test(src), false, `${f}: vlastiti contextmenu handler`);
    assert.equal(src.includes("'contextmenu'"), false, `${f}: preventDefault na contextmenu`);
    assert.equal(/\b(?:ctrlKey|metaKey)\b/.test(src), false, `${f}: presretanje Ctrl+C/V/X`);
    if (f !== 'src/renderer/components/EntryEditor.tsx') {
      // VaultView prosljeđuje onCopy={copy} kao prop EntryCard komponenti (nije DOM copy događaj).
      const propOnly = f === 'src/renderer/components/VaultView.tsx' ? src.replace('onCopy={copy}', '') : src;
      assert.equal(/on(?:Copy|Cut)=/.test(propOnly), false, `${f}: copy/cut handler`);
    }
  }

  // Jedini copy/cut handler je scoped na polje lozinke u EntryEditoru i ide kroz odluku + guard.
  const editor = sources.get('src/renderer/components/EntryEditor.tsx')!;
  assert.equal((editor.match(/onCopy=/g) ?? []).length, 1, 'točno jedan onCopy (polje lozinke)');
  assert.equal((editor.match(/onCut=/g) ?? []).length, 1, 'točno jedan onCut (polje lozinke)');
  assert.ok(editor.includes('onCopy={handlePasswordCopy}'));
  assert.ok(editor.includes('onCut={handlePasswordCut}'));
  const copyStart = editor.indexOf('function handlePasswordCopy');
  const cutStart = editor.indexOf('function handlePasswordCut');
  const copyFn = editor.slice(copyStart, cutStart);
  const cutFn = editor.slice(cutStart, editor.indexOf('async function save'));
  for (const [name, fn] of [['copy', copyFn], ['cut', cutFn]] as const) {
    assert.ok(fn.includes("decideClipboardAction('password', showPassword)"), `${name}: koristi čistu odluku`);
    assert.ok(fn.includes('e.preventDefault()'), `${name}: nativni put je blokiran`);
    assert.ok(fn.includes("if (action !== 'guard') return;"), `${name}: maskirano ne kopira`);
    assert.ok(fn.includes('window.qvault.clipboardCopyText(text)'), `${name}: kopira kroz guard IPC`);
  }

  // Paste handleri postoje samo za QR sliku i ne blokiraju tekstualni paste.
  for (const f of ['src/renderer/components/EntryEditor.tsx', 'src/renderer/components/SettingsView.tsx']) {
    const src = sources.get(f)!;
    assert.ok(src.includes("window.addEventListener('paste', onPaste)"), `${f}: paste listener za QR`);
    const idx = src.indexOf('function onPaste');
    const seg = src.slice(idx, idx + 400);
    assert.ok(seg.includes('if (!blob) return;'), `${f}: tekstualni paste prolazi`);
    assert.ok(seg.indexOf('if (!blob) return;') < seg.indexOf('e.preventDefault()'), `${f}: preventDefault tek nakon provjere slike`);
  }
  assert.equal((editor.match(/e\.preventDefault\(\)/g) ?? []).length, 3, 'EntryEditor: paste (slika) + copy + cut');
});

await step('Main proces: context-menu handler, ui:set-language i clipboard:copy-text kroz guard', async () => {
  const main = await read('src/main/index.ts');
  assert.ok(main.includes("win.webContents.on('context-menu'"), 'webContents context-menu handler');
  assert.ok(main.includes('buildContextMenuTemplate(params, uiLang)'), 'gradi izbornik iz čiste funkcije');
  assert.ok(main.includes('Menu.buildFromTemplate(template).popup({ window: win })'), 'prikazuje native izbornik');
  assert.ok(main.includes('ipcMain.handle(IPC.uiSetLanguage'), 'IPC za jezik izbornika');
  assert.ok(main.includes('uiLang = a.lang'), 'pamti jezik izbornika');
  assert.ok(main.includes('ipcMain.handle(IPC.clipboardCopyText'), 'IPC za kopiranje teksta');
  assert.ok(main.includes('clipboardGuard.copy(a.text, seconds)'), 'kopiranje ide kroz clipboardGuard');
  assert.ok(main.includes("vault.read((d) => d.settings.clipboardClearSeconds)"), 'trajanje brisanja iz sefa');

  const preload = await read('src/preload/index.ts');
  assert.ok(preload.includes('clipboardCopyText: (text: string) => invoke(IPC.clipboardCopyText, { text })'));
  assert.ok(preload.includes('setLanguage: (lang: UiLang) => invoke(IPC.uiSetLanguage, { lang })'));

  const app = await read('src/renderer/App.tsx');
  assert.ok(app.includes('window.qvault.setLanguage(getLang())'), 'renderer javlja aktivni jezik');
  assert.ok(app.includes('subscribeLang(send)'), 'promjena jezika se šalje mainu');
});

await step('Širina: polje lozinke punom širinom modala, gumbi ispod, monospace bez ligatura', async () => {
  const editor = await read('src/renderer/components/EntryEditor.tsx');
  const css = await read('src/renderer/styles.css');

  assert.ok(editor.includes('className="form entry-editor"'), 'forma ima klasu entry-editor');
  assert.ok(editor.includes('className="password-input"'), 'polje lozinke ima klasu password-input');
  const inputIdx = editor.indexOf('className="password-input"');
  const actionsIdx = editor.indexOf('className="password-actions"');
  assert.ok(inputIdx > 0 && actionsIdx > inputIdx, 'gumbi su ispod polja lozinke');
  const actionsBlock = editor.slice(actionsIdx, editor.indexOf('</label>', actionsIdx));
  assert.ok(actionsBlock.includes('entry.showPassword') && actionsBlock.includes('Generiraj'), 'oba gumba su u bloku ispod polja');
  assert.ok(actionsBlock.indexOf('entry.showPassword') < actionsBlock.indexOf('Generiraj'), 'Prikaži lozinku pa Generiraj');

  assert.match(css, /\.form\.entry-editor\s*\{[^}]*width:\s*min\(560px,\s*100%\)/, 'forma zauzima punu širinu do 560px');
  assert.match(css, /\.form\s+\.password-input\s*\{[^}]*width:\s*100%/, 'polje lozinke je 100% širine');
  assert.match(css, /\.form\s+\.password-input\s*\{[^}]*font-family:\s*var\(--mono\)/, 'lozinka je u monospace fontu');
  assert.match(css, /\.form\s+\.password-input\s*\{[^}]*font-variant-ligatures:\s*none/, 'bez ligatura u prikazu lozinke');
  assert.match(css, /\.password-actions\s*\{[^}]*display:\s*flex/, 'gumbi ispod polja u flex retku');

  // 24 znaka mora stati u polje pri zadanoj i minimalnoj širini prozora (minWidth 860).
  // Konzervativna procjena: monospace znak 0.65em na 16px.
  const formWidth = 560;
  const innerWidth = formWidth - 2 * 24 - 2 * 12 - 2; // padding forme, padding inputa, border
  const charWidth = 16 * 0.65;
  assert.ok(24 * charWidth <= innerWidth, `24 znaka (${Math.ceil(24 * charWidth)}px) mora stati u polje (${innerWidth}px)`);
  assert.ok(560 <= 860 - 2 * 16, 'modal od 560px stane u prozor minimalne širine 860px');
});

console.log('\nSvi N16 testovi prošli. ✔');
