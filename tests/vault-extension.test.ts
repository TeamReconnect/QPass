/**
 * N19 testovi: .qpass je jedina podržana ekstenzija sefa.
 *
 *  - .qpass prolazi; .qvault i .recdat se odbijaju s jasnom porukom
 *  - stvarni sef: .qpass se otvara, .qvault/.recdat odbijeni, preimenovanje u .qpass radi
 *  - picker, drag & drop i About prikazuju/prihvaćaju samo .qpass
 *  - statička provjera: u src/ nema referenci na .qvault/.recdat (osim window.qvault varijable)
 *
 * Pokretanje: npm run test:vault-extension
 */
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readFile, readdir, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { passwordToBytes, wipe } from '../src/main/crypto/memory.js';
import { createVault, unlockVault, unlockVaultWithDek } from '../src/main/vault/index.js';
import {
  UNSUPPORTED_VAULT_FORMAT_MESSAGE,
  assertSupportedVaultExtension,
  hasSupportedVaultExtension,
} from '../src/shared/vault-file.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFile(join(ROOT, p), 'utf8');
const EXPECTED_MESSAGE = 'Format više nije podržan; preimenuj datoteku u .qpass ako je ovo QPass sef';

console.log('QPass — N19 testovi (.qpass kao jedina ekstenzija)\n');

await step('Pomoćnik: .qpass prihvaćen, .qvault i .recdat odbijeni s točnom porukom', () => {
  assert.equal(UNSUPPORTED_VAULT_FORMAT_MESSAGE, EXPECTED_MESSAGE);
  assert.equal(hasSupportedVaultExtension('moj-sef.qpass'), true);
  assert.equal(hasSupportedVaultExtension('MOJ-SEF.QPASS'), true);
  assert.equal(hasSupportedVaultExtension('C:\\sefs\\moj-sef.qpass'), true);
  for (const name of ['moj-sef.qvault', 'moj-sef.recdat', 'MOJ-SEF.QVAULT', 'moj-sef', 'moj-sef.qpass.bak']) {
    assert.equal(hasSupportedVaultExtension(name), false, `${name} mora biti odbijen`);
  }
  assert.doesNotThrow(() => assertSupportedVaultExtension('moj-sef.qpass'));
  for (const name of ['moj-sef.qvault', 'moj-sef.recdat']) {
    assert.throws(
      () => assertSupportedVaultExtension(name),
      (err: unknown) => err instanceof Error && err.message === EXPECTED_MESSAGE,
      `${name}: poruka`,
    );
  }
});

await step('Stvarni sef: .qpass se otvara; .qvault/.recdat odbijeni porukom; preimenovanje u .qpass radi', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qpass-ext-'));
  const password = passwordToBytes('TestLozinka#2026!');
  let dek: Uint8Array | null = null;
  try {
    const qpassPath = join(dir, 'vault.qpass');
    const created = await createVault(qpassPath, password);
    dek = created.dek;
    assert.equal((await unlockVault(qpassPath, password)).filePath, qpassPath, '.qpass se otvara');

    for (const ext of ['.qvault', '.recdat']) {
      const legacyPath = join(dir, `vault${ext}`);
      await copyFile(qpassPath, legacyPath);
      await assert.rejects(
        () => unlockVault(legacyPath, password),
        (err: unknown) => err instanceof Error && err.message === EXPECTED_MESSAGE,
        `${ext}: unlockVault poruka`,
      );
      await assert.rejects(
        () => unlockVaultWithDek(legacyPath, dek!),
        (err: unknown) => err instanceof Error && err.message === EXPECTED_MESSAGE,
        `${ext}: unlockVaultWithDek poruka`,
      );
    }

    // Preimenovanje datoteke u .qpass (upute iz poruke) čini je otvorivom.
    const renamedPath = join(dir, 'preimenovan.qpass');
    await rename(join(dir, 'vault.qvault'), renamedPath);
    assert.equal((await unlockVault(renamedPath, password)).filePath, renamedPath, 'preimenovani sef se otvara');
  } finally {
    if (dek) wipe(dek);
    wipe(password);
    await rm(dir, { recursive: true, force: true });
  }
});

await step('Picker, drag & drop i About prikazuju/prihvaćaju samo .qpass', async () => {
  const main = await read('src/main/index.ts');
  assert.match(main, /filters:\s*\[\{\s*name:\s*'QPass',\s*extensions:\s*\['qpass'\]\s*\}\]/, 'picker filter samo qpass');
  assert.ok(!/extensions:\s*\[[^\]]*(qvault|recdat)/.test(main), 'picker ne sadrži stare ekstenzije');

  const lock = await read('src/renderer/components/LockScreen.tsx');
  assert.match(lock, /const VAULT_EXTENSIONS = \/\\\.qpass\$\/i;/, 'drag & drop regex samo qpass');
  assert.ok(lock.includes('UNSUPPORTED_VAULT_FORMAT_MESSAGE'), 'koristi poruku za nepodržani format');
  assert.ok(lock.includes('setError(UNSUPPORTED_VAULT_FORMAT_MESSAGE)'), 'prikazuje poruku bez tihe greške');

  const about = await read('src/renderer/components/AboutView.tsx');
  assert.ok(about.includes("<code>.qpass</code>"), 'About prikazuje .qpass');
  assert.ok(!/qvault|recdat/i.test(about.replace(/window\.qvault/g, '')), 'About bez starih ekstenzija');

  const i18n = await read('src/renderer/i18n.ts');
  assert.ok(!/formatCompat|'about\.and'/.test(i18n), 'uklonjeni stari About format ključevi');
});

await step('Statička provjera: u src/ nema .qvault/.recdat referenci (osim window.qvault)', async () => {
  const hits: string[] = [];
  const SKIP_DIRS = new Set(['node_modules', 'dist', 'release', '.git']);
  const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.cjs', '.mjs', '.json', '.html', '.css']);
  async function walk(dir: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) await walk(join(dir, entry.name));
      } else if (entry.isFile() && TEXT_EXT.has(extname(entry.name))) {
        const full = join(dir, entry.name);
        const text = (await readFile(full, 'utf8')).replace(/window\.qvault/g, '');
        if (/\.(qvault|recdat)\b/i.test(text)) {
          hits.push(full.slice(ROOT.length + 1).replace(/\\/g, '/'));
        }
      }
    }
  }
  await walk(join(ROOT, 'src'));
  assert.deepEqual(hits, [], `preostale reference na stare ekstenzije u src/: ${hits.join(', ')}`);

  const manager = await read('src/main/vault/manager.ts');
  assert.ok(manager.includes('assertSupportedVaultExtension(filePath)'), 'manager provjerava ekstenziju');
  const count = (manager.match(/assertSupportedVaultExtension\(filePath\)/g) ?? []).length;
  assert.equal(count, 2, 'provjera u unlockVault i unlockVaultWithDek');
});

console.log(`\nSve provjere prošle (${n} koraka).`);
