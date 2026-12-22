/**
 * Fokusirani testovi Global Auto-Typea: detekcija aktivnog prozora,
 * redoslijed tipkanja i konfiguracija prečaca.
 * Pokretanje: npm run test:autotype
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  AUTO_TYPE_CHAR_DELAY_MS,
  hostnameFromUrl,
  matchEntries,
  sameWindowIdentity,
  typeCredentials,
  typeTextCharByChar,
  type ActiveWindowInfo,
  type AutoTypeTypist,
} from '../src/main/autotype-core.js';
import {
  AUTO_TYPE_PRESETS,
  AutoTypeConfigSchema,
  DEFAULT_AUTO_TYPE_CONFIG,
  loadAutoTypeConfig,
  saveAutoTypeConfig,
} from '../src/main/autotype-config.js';
import type { VaultEntry } from '../src/main/vault/types.js';

let n = 0;
async function step(name: string, fn: () => void | Promise<void>) {
  await fn();
  console.log(`  ✓ ${++n}. ${name}`);
}

function entry(title: string, url: string): VaultEntry {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    title, url, username: 'korisnik', password: 'lozinka-123',
    notes: '', totpSecret: null, category: 'Općenito', favorite: false,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    passwordHistory: [],
  };
}

console.log('QPass — Auto-Type testovi (Autor: Reconnect Dev)\n');
const dir = await mkdtemp(join(tmpdir(), 'qpass-autotype-'));

try {
  await step('Predloženi prečaci prolaze validaciju; neispravni odbijeni', () => {
    for (const shortcut of AUTO_TYPE_PRESETS) {
      assert.deepEqual(AutoTypeConfigSchema.parse({ shortcut, autoEnter: true }), { shortcut, autoEnter: true });
    }
    assert.throws(() => AutoTypeConfigSchema.parse({ shortcut: 'A', autoEnter: true }));
    assert.throws(() => AutoTypeConfigSchema.parse({ shortcut: 'Ctrl+Alt+A', autoEnter: 'da' }));
  });

  await step('Konfiguracija prečaca se sprema i čita iz userData', async () => {
    const cfg = { shortcut: 'Ctrl+Shift+L', autoEnter: false };
    saveAutoTypeConfig(dir, cfg);
    assert.deepEqual(loadAutoTypeConfig(dir), cfg);
    assert.deepEqual(loadAutoTypeConfig(join(dir, 'nema')), DEFAULT_AUTO_TYPE_CONFIG);
  });

  await step('Zadano autoEnter je false za nove instalacije', async () => {
    assert.equal(DEFAULT_AUTO_TYPE_CONFIG.autoEnter, false);
    const fresh = await mkdtemp(join(tmpdir(), 'qpass-autotype-fresh-'));
    try {
      assert.deepEqual(loadAutoTypeConfig(fresh), {
        shortcut: AUTO_TYPE_PRESETS[0],
        autoEnter: false,
      });
    } finally {
      await rm(fresh, { recursive: true, force: true });
    }
  });

  await step('Postojeći auto-type.json se ne mijenja (migracija ne dira spremljenu vrijednost)', async () => {
    const existing = await mkdtemp(join(tmpdir(), 'qpass-autotype-existing-'));
    try {
      const file = join(existing, 'auto-type.json');
      const rawTrue = JSON.stringify({ shortcut: 'Ctrl+Alt+P', autoEnter: true }, null, 2);
      await writeFile(file, rawTrue, 'utf8');
      assert.deepEqual(loadAutoTypeConfig(existing), { shortcut: 'Ctrl+Alt+P', autoEnter: true });
      assert.equal(await readFile(file, 'utf8'), rawTrue);

      const rawFalse = JSON.stringify({ shortcut: 'Ctrl+Alt+A', autoEnter: false }, null, 2);
      await writeFile(file, rawFalse, 'utf8');
      assert.deepEqual(loadAutoTypeConfig(existing), { shortcut: 'Ctrl+Alt+A', autoEnter: false });
      assert.equal(await readFile(file, 'utf8'), rawFalse);
    } finally {
      await rm(existing, { recursive: true, force: true });
    }
  });

  await step('Neispravan auto-type.json pada na zadane vrijednosti (autoEnter false)', async () => {
    const broken = await mkdtemp(join(tmpdir(), 'qpass-autotype-broken-'));
    try {
      await writeFile(join(broken, 'auto-type.json'), '{ nije json', 'utf8');
      assert.deepEqual(loadAutoTypeConfig(broken), { shortcut: AUTO_TYPE_PRESETS[0], autoEnter: false });
    } finally {
      await rm(broken, { recursive: true, force: true });
    }
  });

  await step('Hostname iz URL-a se normalizira', () => {
    assert.equal(hostnameFromUrl('https://www.GitHub.com/login'), 'github.com');
    assert.equal(hostnameFromUrl('gist.github.com'), 'gist.github.com');
    assert.equal(hostnameFromUrl('not a url'), null);
  });

  await step('active-win naslov prozora pronalazi zapis (bez URL-a)', () => {
    const win: ActiveWindowInfo = {
      title: 'Prijava — GitHub — Google Chrome',
      processName: 'chrome.exe',
    };
    const hits = matchEntries([entry('GitHub', 'https://github.com/login'), entry('Drugi', '')], win);
    assert.equal(hits.length, 1);
    assert.equal(hits[0]?.title, 'GitHub');
  });

  await step('URL aktivnog prozora ima prioritet i podržava poddomene', () => {
    const win: ActiveWindowInfo = {
      title: 'Nepoznati naslov',
      processName: 'chrome.exe',
      url: 'https://gist.github.com/user/repo',
    };
    const hits = matchEntries([entry('GitHub', 'https://github.com/login')], win);
    assert.equal(hits.length, 1);
    assert.equal(matchEntries([entry('Drugi', 'https://example.com')], win).length, 0);
  });

  await step('Guard identiteta prozora: id + processId, naslov se ignorira', () => {
    const target: ActiveWindowInfo = { title: 'Notepad', processName: 'notepad.exe', id: 67032, processId: 15424 };
    const renamed: ActiveWindowInfo = { title: 'Notepad *', processName: 'notepad.exe', id: 67032, processId: 15424 };
    const otherId: ActiveWindowInfo = { title: 'Notepad', processName: 'notepad.exe', id: 67033, processId: 15424 };
    const otherPid: ActiveWindowInfo = { title: 'Notepad', processName: 'notepad.exe', id: 67032, processId: 15425 };
    assert.equal(sameWindowIdentity(target, renamed), true);
    assert.equal(sameWindowIdentity(target, otherId), false);
    assert.equal(sameWindowIdentity(target, otherPid), false);
    assert.equal(sameWindowIdentity(target, null), false);
    assert.equal(sameWindowIdentity(target, undefined), false);
    assert.equal(sameWindowIdentity({ id: 67032 }, { id: 67032 }), false);
    assert.equal(sameWindowIdentity(null, target), false);
  });

  await step('Tipkanje: korisničko ime -> Tab -> lozinka -> Enter (znak po znak)', async () => {
    const ops: string[] = [];
    const typist: AutoTypeTypist = {
      async type(text) { ops.push(`type:${text}`); },
      async press(key) { ops.push(`press:${key}`); },
    };
    const ok = await typeCredentials(entry('x', ''), typist, true, 0, async () => {});
    assert.equal(ok, true);
    assert.deepEqual(ops, [
      ...Array.from('korisnik').map((c) => `type:${c}`),
      'press:Tab',
      ...Array.from('lozinka-123').map((c) => `type:${c}`),
      'press:Enter',
    ]);
  });

  await step('Bez automatskog Entera unos završava na polju lozinke', async () => {
    const ops: string[] = [];
    const typist: AutoTypeTypist = {
      async type(text) { ops.push(`type:${text}`); },
      async press(key) { ops.push(`press:${key}`); },
    };
    const ok = await typeCredentials(entry('x', ''), typist, false, 0, async () => {});
    assert.equal(ok, true);
    assert.deepEqual(ops, [
      ...Array.from('korisnik').map((c) => `type:${c}`),
      'press:Tab',
      ...Array.from('lozinka-123').map((c) => `type:${c}`),
    ]);
  });

  await step('Guard se poziva prije svakog znaka te prije Tab i Enter', async () => {
    const ops: string[] = [];
    const sleeps: number[] = [];
    let checks = 0;
    const typist: AutoTypeTypist = {
      async type(text) { ops.push(`type:${text}`); },
      async press(key) { ops.push(`press:${key}`); },
    };
    const short = { ...entry('x', ''), username: 'ab', password: 'cde' };
    const ok = await typeCredentials(
      short,
      typist,
      true,
      0,
      async (ms) => { sleeps.push(ms); },
      () => { checks += 1; return true; },
    );
    assert.equal(ok, true);
    assert.equal(checks, 7); // 2 znaka + Tab + 3 znaka + Enter
    assert.deepEqual(ops, ['type:a', 'type:b', 'press:Tab', 'type:c', 'type:d', 'type:e', 'press:Enter']);
    assert.equal(sleeps.filter((ms) => ms === AUTO_TYPE_CHAR_DELAY_MS).length, 5);
  });

  await step('Guard false prekida unos prije Tab/Enter i ne pritišće Enter', async () => {
    const ops: string[] = [];
    const typist: AutoTypeTypist = {
      async type(text) { ops.push(`type:${text}`); },
      async press(key) { ops.push(`press:${key}`); },
    };
    const short = { ...entry('x', ''), username: 'ab', password: 'cde' };
    // 3. provjera je prije Tab-a -> prekid nakon username-a.
    let n1 = 0;
    const ok1 = await typeCredentials(short, typist, true, 0, async () => {}, () => ++n1 < 3);
    assert.equal(ok1, false);
    assert.deepEqual(ops, ['type:a', 'type:b']);

    // 7. provjera je prije Entera -> prekid nakon lozinke, bez Entera.
    const ops2: string[] = [];
    const typist2: AutoTypeTypist = {
      async type(text) { ops2.push(`type:${text}`); },
      async press(key) { ops2.push(`press:${key}`); },
    };
    let n2 = 0;
    const ok2 = await typeCredentials(short, typist2, true, 0, async () => {}, () => ++n2 < 7);
    assert.equal(ok2, false);
    assert.deepEqual(ops2, ['type:a', 'type:b', 'press:Tab', 'type:c', 'type:d', 'type:e']);
  });

  await step('Tipkanje znak po znak: guard prekida odmah i vraća false', async () => {
    const typed: string[] = [];
    let n = 0;
    const ok = await typeTextCharByChar(
      'abcd',
      (char) => { typed.push(char); },
      0,
      async () => {},
      () => ++n <= 2,
    );
    assert.equal(ok, false);
    assert.deepEqual(typed, ['a', 'b']);
  });

  await step('Tipkanje znak po znak: Unicode znakovi i zadano kašnjenje po znaku (40 ms)', async () => {
    const typed: string[] = [];
    const sleeps: number[] = [];
    await typeTextCharByChar(
      'čćšđž€😀A',
      (char) => { typed.push(char); },
      undefined,
      async (ms) => { sleeps.push(ms); },
    );
    assert.equal(AUTO_TYPE_CHAR_DELAY_MS, 40);
    assert.deepEqual(typed, ['č', 'ć', 'š', 'đ', 'ž', '€', '😀', 'A']);
    assert.deepEqual(sleeps, new Array(8).fill(40));
  });

  await step('Tipkanje znak po znak: konfigurabilno kašnjenje', async () => {
    const typed: string[] = [];
    const sleeps: number[] = [];
    await typeTextCharByChar('ab', (char) => { typed.push(char); }, 50, async (ms) => { sleeps.push(ms); });
    assert.deepEqual(typed, ['a', 'b']);
    assert.deepEqual(sleeps, [50, 50]);
  });

  console.log('\nSvi Auto-Type testovi prošli. ✔');
} finally {
  await rm(dir, { recursive: true, force: true });
}
