/**
 * Faza 1 — smoke test kriptografskog modula i baze.
 * Pokretanje: npm run test:phase1
 */
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { passwordToBytes } from '../src/main/crypto/memory.js';
import { DecryptionError } from '../src/main/crypto/aead.js';
import { VaultLockedError, VaultSession } from '../src/main/vault/session.js';
import { addEntry, findByHostname, searchEntries, updateEntry } from '../src/main/vault/entries.js';
import { DEFAULT_PASSWORD_OPTIONS, estimateEntropyBits, generatePassword } from '../src/main/generator/password.js';
import { MasterPasswordPolicyError, unlockVault } from '../src/main/vault/manager.js';
import { VaultChangePasswordArgs, VaultCreateArgs } from '../src/shared/ipc.js';
import { masterPasswordPolicyMessage } from '../src/shared/password-policy.js';

const MASTER = 'Korektna-Konj-Baterija-Spajalica-42!';
const NEW_MASTER = 'Nova.Master-Lozinka#2026-Reconnect';
const SECRET = 'super-tajna-lozinka-XYZ';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

const dir = await mkdtemp(join(tmpdir(), 'qpass-'));
const file = join(dir, 'vault.qpass');
const session = new VaultSession();
console.log('QPass — Faza 1 smoke test (Autor: Reconnect Dev)\n');

try {
  await step('Jaka Master lozinka: svih 5 uvjeta obavezno (IPC + vault sloj)', async () => {
    const weak = 'Slaba1!'; // ima slova, broj i simbol, ali samo 7 znakova
    const weakResult = VaultCreateArgs.safeParse({ filePath: file, password: weak });
    assert.equal(weakResult.success, false);
    if (!weakResult.success) {
      assert.match(weakResult.error.issues.map((i) => i.message).join(' '), /Najmanje 12 znakova/);
    }
    assert.equal(VaultCreateArgs.safeParse({ filePath: file, password: MASTER }).success, true);
    assert.equal(VaultChangePasswordArgs.safeParse({ current: MASTER, next: weak }).success, false);
    assert.equal(VaultChangePasswordArgs.safeParse({ current: MASTER, next: NEW_MASTER }).success, true);
    assert.match(masterPasswordPolicyMessage(weak) ?? '', /Najmanje 12 znakova/);
    assert.equal(masterPasswordPolicyMessage(MASTER), null);
    await assert.rejects(session.create(file, passwordToBytes(weak)), MasterPasswordPolicyError);
    assert.equal(session.isUnlocked, false);
  });

  await step('Kreiranje sefa (Argon2id + ML-KEM-768 + XChaCha20-Poly1305)', () =>
    session.create(file, passwordToBytes(MASTER)),
  );

  await step('Dodavanje i ažuriranje zapisa', async () => {
    const e = await session.mutate((d) =>
      addEntry(d, {
        title: 'GitHub', url: 'https://github.com/login', username: 'reconnect',
        password: SECRET, notes: 'test', totpSecret: 'jbsw y3dp ehpk 3pxp',
        category: 'Razvoj', favorite: true,
      }),
    );
    assert.equal(e.totpSecret, 'JBSWY3DPEHPK3PXP');
    await session.mutate((d) => updateEntry(d, e.id, { password: SECRET + '-v2' }));
    await session.mutate((d) => updateEntry(d, e.id, { password: SECRET }));
    session.read((d) => assert.equal(d.entries[0]?.passwordHistory.length, 2));
  });

  await step('Datoteka ne sadrži otvoreni tekst', async () => {
    const raw = await readFile(file);
    for (const needle of [SECRET, 'GitHub', 'reconnect', MASTER]) assert.equal(raw.includes(needle), false, needle);
  });

  await step('Zaključavanje nulira pristup', () => {
    session.lock();
    assert.equal(session.isUnlocked, false);
    assert.throws(() => session.read((d) => d), VaultLockedError);
  });

  await step('Kriva lozinka -> DecryptionError', () =>
    assert.rejects(session.unlock(file, passwordToBytes('kriva-lozinka-123')), DecryptionError),
  );

  await step('Ispravna lozinka otključava; pretraga i domena rade', async () => {
    await session.unlock(file, passwordToBytes(MASTER));
    session.read((d) => {
      assert.equal(searchEntries(d, 'git').length, 1);
      assert.equal(findByHostname(d, 'github.com').length, 1);
      assert.equal(findByHostname(d, 'gist.github.com').length, 1);
      assert.equal(findByHostname(d, 'evilgithub.com').length, 0);
    });
  });

  await step('Izmjena zaglavlja ili sadržaja otkrivena (AAD/Poly1305)', async () => {
    const tampered = join(dir, 'tampered.qpass');
    const raw = await readFile(file);
    const hdr = Buffer.from(raw.toString('latin1').replace('QPass', 'QPasx'), 'latin1');
    await writeFile(tampered, hdr);
    await assert.rejects(unlockVault(tampered, passwordToBytes(MASTER)), DecryptionError);
    const body = Buffer.from(raw);
    body[body.length - 1]! ^= 0x01;
    await writeFile(tampered, body);
    await assert.rejects(unlockVault(tampered, passwordToBytes(MASTER)), DecryptionError);
  });

  await step('Promjena master lozinke (rotacija DEK-a i ML-KEM ključeva)', async () => {
    await copyFile(file, join(dir, 'old.qpass'));
    await assert.rejects(
      session.changeMasterPassword(passwordToBytes(MASTER), passwordToBytes('Slaba1!')),
      MasterPasswordPolicyError,
    );
    await session.changeMasterPassword(passwordToBytes(MASTER), passwordToBytes(NEW_MASTER));
    session.lock();
    await assert.rejects(session.unlock(file, passwordToBytes(MASTER)), DecryptionError);
    await session.unlock(file, passwordToBytes(NEW_MASTER));
    session.read((d) => assert.equal(d.entries[0]?.password, SECRET));
  });

  await step('CSPRNG generator: 2000 lozinki, svaki skup zastupljen, bez duplikata', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const p = generatePassword();
      assert.equal(p.length, 24);
      assert.match(p, /[a-z]/); assert.match(p, /[A-Z]/); assert.match(p, /\d/); assert.match(p, /[^A-Za-z0-9]/);
      assert.doesNotMatch(p, /[Il1O0o]/);
      seen.add(p);
    }
    assert.equal(seen.size, 2000);
    console.log(`     primjer: ${generatePassword()}  (~${estimateEntropyBits(DEFAULT_PASSWORD_OPTIONS)} bita)`);
  });

  console.log('\nSvi testovi Faze 1 prošli. ✔');
} finally {
  session.lock('quit');
  await rm(dir, { recursive: true, force: true });
}
