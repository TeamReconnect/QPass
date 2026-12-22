/**
 * N5 testovi: read-only settings:get (strict zod, samo dok je sef otključan,
 * vraća samo sigurnosne postavke), djelomično spremanje bez pregazivanja
 * ostalih polja, SettingsView koristi autoritativne vraćene vrijednosti,
 * i18n parnost 5 jezika (uključujući točan opis mosta).
 * Pokretanje: npm run test:settings-sync
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { passwordToBytes } from '../src/main/crypto/memory.js';
import { VaultLockedError, VaultSession } from '../src/main/vault/session.js';
import { getSecuritySettings, toSecuritySettings, updateSecuritySettings } from '../src/main/settings.js';
import {
  DICTS,
  LANGS,
  translate,
  type I18nKey,
} from '../src/renderer/i18n.js';
import {
  IPC,
  SecuritySettingsSchema,
  SettingsGetArgs,
  SettingsUpdateArgs,
} from '../src/shared/ipc.js';

const MASTER = 'Korektna-Konj-Baterija-Spajalica-42!';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

const dir = await mkdtemp(join(tmpdir(), 'qpass-settings-sync-'));
const file = join(dir, 'vault.qpass');
const session = new VaultSession();
const read = (p: string) => readFile(p, 'utf8');

console.log('QPass — N5 testovi (settings:get / sinkronizacija postavki)\n');

try {
  await step('IPC kanal i strict zod sheme za settings:get / settings:update', () => {
    assert.equal(IPC.settingsGet, 'settings:get');
    assert.equal(IPC.settingsUpdate, 'settings:update');

    assert.equal(SettingsGetArgs.safeParse({}).success, true);
    assert.equal(SettingsGetArgs.safeParse({ extra: 1 }).success, false, 'nepoznata polja su zabranjena');
    assert.equal(SettingsGetArgs.safeParse({ lockOnSystemSleep: false }).success, false, 'get ne prima polja');

    assert.equal(SecuritySettingsSchema.safeParse({ autoLockMinutes: 5, clipboardClearSeconds: 20, lockOnSystemSleep: true }).success, true);
    assert.equal(SecuritySettingsSchema.safeParse({ autoLockMinutes: 5, clipboardClearSeconds: 20, lockOnSystemSleep: true, x: 1 }).success, false);
    assert.equal(SecuritySettingsSchema.safeParse({ autoLockMinutes: 0, clipboardClearSeconds: 20, lockOnSystemSleep: true }).success, false);
    assert.equal(SecuritySettingsSchema.safeParse({ autoLockMinutes: 241, clipboardClearSeconds: 20, lockOnSystemSleep: true }).success, false);
    assert.equal(SecuritySettingsSchema.safeParse({ autoLockMinutes: 5, clipboardClearSeconds: 9, lockOnSystemSleep: true }).success, false);
    assert.equal(SecuritySettingsSchema.safeParse({ autoLockMinutes: 5, clipboardClearSeconds: 121, lockOnSystemSleep: true }).success, false);
    assert.equal(SecuritySettingsSchema.safeParse({ autoLockMinutes: 5, clipboardClearSeconds: 20, lockOnSystemSleep: 'true' }).success, false);

    assert.equal(SettingsUpdateArgs.safeParse({}).success, true);
    assert.equal(SettingsUpdateArgs.safeParse({ lockOnSystemSleep: false }).success, true);
    assert.equal(SettingsUpdateArgs.safeParse({ autoLockMinutes: 10, clipboardClearSeconds: 30 }).success, true);
    assert.equal(SettingsUpdateArgs.safeParse({ unknown: true }).success, false, 'nepoznata polja su zabranjena');
    assert.equal(SettingsUpdateArgs.safeParse({ autoLockMinutes: 0 }).success, false);
  });

  await step('settings:get vraća samo sigurnosne postavke (bez zapisa/kategorija)', async () => {
    await session.create(file, passwordToBytes(MASTER));
    const settings = getSecuritySettings(session);
    assert.deepEqual(settings, { autoLockMinutes: 5, clipboardClearSeconds: 20, lockOnSystemSleep: true });
    assert.deepEqual(Object.keys(settings).sort(), ['autoLockMinutes', 'clipboardClearSeconds', 'lockOnSystemSleep']);

    const picked = toSecuritySettings({
      autoLockMinutes: 7,
      clipboardClearSeconds: 33,
      lockOnSystemSleep: false,
      entries: [{ secret: 'x' }],
      categories: ['tajna-kategorija'],
    } as never);
    assert.deepEqual(picked, { autoLockMinutes: 7, clipboardClearSeconds: 33, lockOnSystemSleep: false });
    assert.deepEqual(Object.keys(picked).sort(), ['autoLockMinutes', 'clipboardClearSeconds', 'lockOnSystemSleep']);
  });

  await step('settings:get je read-only: dok je sef zaključan baca VaultLockedError', () => {
    session.lock('manual');
    assert.throws(() => getSecuritySettings(session), VaultLockedError);
  });

  await step('Djelomično spremanje jednog polja ne pregazi ostala polja', async () => {
    await session.unlock(file, passwordToBytes(MASTER));

    const afterLock = await updateSecuritySettings(session, { autoLockMinutes: 15 });
    assert.deepEqual(afterLock, { autoLockMinutes: 15, clipboardClearSeconds: 20, lockOnSystemSleep: true });
    assert.deepEqual(session.read((d) => d.settings), { autoLockMinutes: 15, clipboardClearSeconds: 20, lockOnSystemSleep: true });

    const afterClipboard = await updateSecuritySettings(session, { clipboardClearSeconds: 45 });
    assert.deepEqual(afterClipboard, { autoLockMinutes: 15, clipboardClearSeconds: 45, lockOnSystemSleep: true });

    const afterSleep = await updateSecuritySettings(session, { lockOnSystemSleep: false });
    assert.deepEqual(afterSleep, { autoLockMinutes: 15, clipboardClearSeconds: 45, lockOnSystemSleep: false });
    assert.deepEqual(getSecuritySettings(session), afterSleep);
  });

  await step('Neispravan patch je odbijen i ne mijenja spremljene postavke', async () => {
    await assert.rejects(updateSecuritySettings(session, { autoLockMinutes: 999 }));
    await assert.rejects(updateSecuritySettings(session, { lockOnSystemSleep: 'ne' }));
    await assert.rejects(updateSecuritySettings(session, { extra: true }));
    assert.deepEqual(getSecuritySettings(session), {
      autoLockMinutes: 15,
      clipboardClearSeconds: 45,
      lockOnSystemSleep: false,
    });
  });

  await step('Postavke preživljavaju zaključavanje i ponovno otključavanje sefa', async () => {
    session.lock('manual');
    await assert.rejects(updateSecuritySettings(session, { autoLockMinutes: 20 }), VaultLockedError);
    await session.unlock(file, passwordToBytes(MASTER));
    assert.deepEqual(getSecuritySettings(session), {
      autoLockMinutes: 15,
      clipboardClearSeconds: 45,
      lockOnSystemSleep: false,
    });
  });

  await step('i18n parnost: svih 5 jezika ima iste ključeve i prijevode, uključujući točan opis mosta', () => {
    const baseKeys = Object.keys(DICTS.hr).sort();
    for (const lang of LANGS) {
      assert.deepEqual(Object.keys(DICTS[lang]).sort(), baseKeys, `ključevi za ${lang}`);
      for (const key of baseKeys) {
        assert.ok(DICTS[lang][key as I18nKey].trim().length > 0, `prazan prijevod ${lang}:${key}`);
      }
      const msg = translate(lang, 'bridge.notRunning');
      assert.ok(msg.includes('423'), `${lang}: poruka mora spominjati 423`);
      assert.ok(msg.includes('127.0.0.1'), `${lang}: poruka mora spominjati loopback adresu`);
      assert.notEqual(msg, 'bridge.notRunning');
    }
    const messages = new Set(LANGS.map((lang) => translate(lang, 'bridge.notRunning')));
    assert.equal(messages.size, LANGS.length, 'svaki jezik ima vlastiti prijevod poruke mosta');
  });

  await step('SettingsView učitava postavke i koristi vraćene autoritativne vrijednosti', async () => {
    const view = await read('src/renderer/components/SettingsView.tsx');
    assert.ok(view.includes('window.qvault.settingsGet()'), 'učitava spremljene postavke na mountu');
    assert.ok(view.includes('setS(r.data.settings)'), 'koristi vraćene vrijednosti');
    assert.ok(view.includes('const r = await window.qvault.settingsUpdate(patch);'), 'šalje samo patch');
    assert.equal(view.includes('const next = { ...s, ...patch }'), false, 'nema optimističnog pregazivanja cijelog stanja');
    assert.equal(view.includes('setS(next)'), false);
    assert.ok(view.includes("t('bridge.notRunning')"), 'poruka mosta je lokalizirana i točna');
    assert.equal(view.includes('Pokrenite QPass i otključajte sef.'), false, 'stara netočna poruka je uklonjena');
  });

  await step('Preload i main su povezani na settings:get / settings:update', async () => {
    const preload = await read('src/preload/index.ts');
    assert.ok(preload.includes('settingsGet: () => invoke<{ settings: SecuritySettings }>(IPC.settingsGet)'));
    assert.ok(preload.includes('IPC.settingsUpdate, settings'));
    const main = await read('src/main/index.ts');
    assert.ok(main.includes('ipcMain.handle(IPC.settingsGet'));
    assert.ok(main.includes('getSecuritySettings(vault)'));
    assert.ok(main.includes('updateSecuritySettings(vault, args)'));
    assert.ok(main.includes('parse(SettingsGetArgs, args ?? {})'), 'strict validacija argumenata');
  });

  console.log('\nSvi N5 testovi prošli. ✔');
} catch (err) {
  console.error('\nN5 testovi nisu prošli:', err);
  process.exitCode = 1;
} finally {
  session.lock('quit');
  await rm(dir, { recursive: true, force: true });
}
