/**
 * Fokusirani testovi Global Auto-Typea: detekcija aktivnog prozora,
 * redoslijed tipkanja i konfiguracija prečaca.
 * Pokretanje: npm run test:autotype
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  hostnameFromUrl,
  matchEntries,
  typeCredentials,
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

  await step('Tipkanje: korisničko ime -> Tab -> lozinka -> Enter', async () => {
    const ops: string[] = [];
    const typist: AutoTypeTypist = {
      async type(text) { ops.push(`type:${text}`); },
      async press(key) { ops.push(`press:${key}`); },
    };
    await typeCredentials(entry('x', ''), typist, true, 0, async () => {});
    assert.deepEqual(ops, ['type:korisnik', 'press:Tab', 'type:lozinka-123', 'press:Enter']);
  });

  await step('Bez automatskog Entera unos završava na polju lozinke', async () => {
    const ops: string[] = [];
    const typist: AutoTypeTypist = {
      async type(text) { ops.push(`type:${text}`); },
      async press(key) { ops.push(`press:${key}`); },
    };
    await typeCredentials(entry('x', ''), typist, false, 0, async () => {});
    assert.deepEqual(ops, ['type:korisnik', 'press:Tab', 'type:lozinka-123']);
  });

  console.log('\nSvi Auto-Type testovi prošli. ✔');
} finally {
  await rm(dir, { recursive: true, force: true });
}
