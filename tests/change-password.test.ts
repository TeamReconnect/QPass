/**
 * N12 testovi: promjena master lozinke (UI pomoćne funkcije, rekey, rollback,
 * spremnik brzog otključavanja nakon rekey-a, mapiranje grešaka, i18n parnost).
 * Pokretanje: npm run test:change-password
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DecryptionError } from '../src/main/crypto/aead.js';
import { passwordToBytes } from '../src/main/crypto/memory.js';
import { VaultLockedError, VaultSession } from '../src/main/vault/session.js';
import { addEntry } from '../src/main/vault/entries.js';
import { createVault, MasterPasswordPolicyError, rekeyVault, saveVault, unlockVault } from '../src/main/vault/manager.js';
import {
  changePasswordErrorCode,
} from '../src/main/change-password.js';
import {
  disableQuickUnlockIfPresent,
  resealQuickUnlockAfterRekey,
  type QuickUnlockStore,
} from '../src/main/quick-unlock.js';
import {
  canSubmitChangePassword,
  confirmationMatches,
  confirmationMismatch,
  hasConfiguredBackupDestinations,
  isStrongNewPassword,
} from '../src/renderer/lib/change-password.js';
import {
  DICTS,
  LANGS,
  translateChangePasswordError,
  type I18nKey,
} from '../src/renderer/i18n.js';
import {
  CHANGE_PASSWORD_ERRORS,
  VaultChangePasswordArgs,
} from '../src/shared/ipc.js';

const MASTER = 'Korektna-Konj-Baterija-Spajalica-42!';
const NEW_MASTER = 'Nova.Master-Lozinka#2026-Reconnect';
const SECRET = 'super-tajna-lozinka-XYZ';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

function fields(overrides: Partial<{ current: string; next: string; confirm: string }> = {}) {
  return { current: MASTER, next: NEW_MASTER, confirm: NEW_MASTER, ...overrides };
}

/** Lažni spremnik brzog otključavanja za testiranje orkestracije bez Electrona. */
function makeStore(opts: {
  present: boolean;
  enable?: (dek: Uint8Array) => boolean;
  read?: () => Uint8Array | null;
  hasContainer?: () => boolean;
}) {
  let present = opts.present;
  let stored: Uint8Array | null = null;
  const calls = { enable: 0, read: 0, disable: 0, hasContainer: 0 };
  const store: QuickUnlockStore = {
    hasContainer: () => {
      calls.hasContainer++;
      if (opts.hasContainer) return opts.hasContainer();
      return present;
    },
    enable: (dek) => {
      calls.enable++;
      const ok = opts.enable ? opts.enable(dek) : true;
      if (ok) {
        stored = Uint8Array.from(dek);
        present = true;
      }
      return ok;
    },
    read: () => {
      calls.read++;
      if (opts.read) return opts.read();
      return stored ? Uint8Array.from(stored) : null;
    },
    disable: () => {
      calls.disable++;
      present = false;
      stored = null;
    },
  };
  return { store, calls, isPresent: () => present, stored: () => stored };
}

const dir = await mkdtemp(join(tmpdir(), 'qpass-change-pw-'));
const file = join(dir, 'vault.qpass');
const session = new VaultSession();
console.log('QPass — promjena master lozinke testovi (N12)\n');

try {
  await session.create(file, passwordToBytes(MASTER));
  await session.mutate((d) =>
    addEntry(d, {
      title: 'GitHub',
      url: 'https://github.com/login',
      username: 'reconnect',
      password: SECRET,
      notes: 'test',
      totpSecret: null,
      category: 'Razvoj',
      favorite: true,
    }),
  );

  await step('UI pomoćnik: slabe nove lozinke ne dopuštaju predaju', () => {
    const weak = [
      'Kratko1!A', // < 12 znakova
      'korektna-lozinka-123!', // bez velikog slova
      'KOREKTNA-LOZINKA-123!', // bez malog slova
      'Korektna-Lozinka-BezBroja!', // bez broja
      'KorektnaLozinka12345', // bez specijalnog znaka
    ];
    for (const pw of weak) {
      assert.equal(isStrongNewPassword(pw), false, pw);
      assert.equal(canSubmitChangePassword(fields({ next: pw, confirm: pw })), false, pw);
    }
    assert.equal(isStrongNewPassword(NEW_MASTER), true);
    assert.equal(canSubmitChangePassword(fields()), true);
  });

  await step('UI pomoćnik: nepodudaranje potvrde i prazna trenutna lozinka blokiraju predaju', () => {
    assert.equal(confirmationMatches(NEW_MASTER, NEW_MASTER), true);
    assert.equal(confirmationMatches(NEW_MASTER, NEW_MASTER + 'x'), false);
    assert.equal(confirmationMatches('', ''), false);
    assert.equal(confirmationMismatch(fields({ confirm: NEW_MASTER + 'x' })), true);
    assert.equal(confirmationMismatch(fields({ confirm: '' })), false);
    assert.equal(canSubmitChangePassword(fields({ confirm: NEW_MASTER + 'x' })), false);
    assert.equal(canSubmitChangePassword(fields({ confirm: '' })), false);
    assert.equal(canSubmitChangePassword(fields({ current: '' })), false);
  });

  await step('UI pomoćnik: upozorenje o starim kopijama samo kad je odredište konfigurirano', () => {
    const empty = { localFolder: '', githubOwner: '', githubRepo: '', webdavUrl: '' };
    assert.equal(hasConfiguredBackupDestinations(empty), false);
    assert.equal(hasConfiguredBackupDestinations({ ...empty, localFolder: 'C:/Backup' }), true);
    assert.equal(hasConfiguredBackupDestinations({ ...empty, githubOwner: 'a', githubRepo: 'b' }), true);
    assert.equal(hasConfiguredBackupDestinations({ ...empty, githubOwner: 'a' }), false);
    assert.equal(hasConfiguredBackupDestinations({ ...empty, webdavUrl: 'https://dav.example.com/v.qpass' }), true);
  });

  await step('Kriva trenutna lozinka: odbijeno, sef i datoteka netaknuti, stara lozinka radi', async () => {
    const before = await readFile(file);
    await assert.rejects(
      session.changeMasterPassword(passwordToBytes('Pogresna-Trenutna-2026!'), passwordToBytes(NEW_MASTER)),
      (err: unknown) => {
        assert.ok(err instanceof DecryptionError);
        assert.equal(changePasswordErrorCode(err), CHANGE_PASSWORD_ERRORS.invalidCurrent);
        return true;
      },
    );
    assert.equal(session.isUnlocked, true);
    session.read((d) => assert.equal(d.entries[0]?.password, SECRET));
    const after = await readFile(file);
    assert.deepEqual(after, before, 'datoteka se ne smije promijeniti');
    session.lock();
    await session.unlock(file, passwordToBytes(MASTER));
    session.read((d) => assert.equal(d.entries[0]?.password, SECRET));
  });

  await step('Slabe nove lozinke: odbijene u vault sloju, datoteka nepromijenjena', async () => {
    const before = await readFile(file);
    for (const weak of ['Kratko1!A', 'bez-velikog-slova-123!', 'BezSpecijalnog12345']) {
      await assert.rejects(
        session.changeMasterPassword(passwordToBytes(MASTER), passwordToBytes(weak)),
        (err: unknown) => {
          assert.ok(err instanceof MasterPasswordPolicyError);
          assert.equal(changePasswordErrorCode(err), CHANGE_PASSWORD_ERRORS.weakNew);
          return true;
        },
      );
    }
    assert.deepEqual(await readFile(file), before);
    session.lock();
    await session.unlock(file, passwordToBytes(MASTER));
  });

  await step('Uspješan rekey: novi DEK i zaglavlje, stara lozinka više ne otključava', async () => {
    const oldDek = Uint8Array.from(session.peekDek()!);
    const oldVault = await unlockVault(file, passwordToBytes(MASTER));
    const oldHeader = structuredClone(oldVault.header);
    const before = await readFile(file);

    await session.changeMasterPassword(passwordToBytes(MASTER), passwordToBytes(NEW_MASTER));
    const newDek = session.peekDek()!;
    assert.notDeepEqual(Buffer.from(newDek), Buffer.from(oldDek), 'DEK mora biti rotiran');
    assert.notDeepEqual(await readFile(file), before, 'datoteka mora biti ponovno zapisana');

    await assert.rejects(unlockVault(file, passwordToBytes(MASTER)), DecryptionError);
    const reopened = await unlockVault(file, passwordToBytes(NEW_MASTER));
    assert.equal(reopened.header.createdAt, oldHeader.createdAt);
    assert.notDeepEqual(reopened.header.keys, oldHeader.keys, 'ML-KEM ključevi moraju biti rotirani');
    assert.notEqual(reopened.header.payload.nonce, oldHeader.payload.nonce);
    assert.equal(reopened.data.entries[0]?.password, SECRET);

    session.lock();
    await assert.rejects(session.unlock(file, passwordToBytes(MASTER)), DecryptionError);
    await session.unlock(file, passwordToBytes(NEW_MASTER));
    session.read((d) => assert.equal(d.entries[0]?.password, SECRET));
  });

  await step('Rollback na neuspjeli zapis: stari DEK/header vraćeni, stara lozinka otključava datoteku', async () => {
    const rbFile = join(dir, 'rollback.qpass');
    const created = await createVault(rbFile, passwordToBytes(MASTER));
    addEntry(created.data, {
      title: 'Rollback',
      url: '',
      username: 'u',
      password: SECRET,
      notes: '',
      totpSecret: null,
      category: 'Općenito',
      favorite: false,
    });
    await saveVault(created);

    const v = await unlockVault(rbFile, passwordToBytes(MASTER));
    const oldDekRef = v.dek;
    const oldDekCopy = Uint8Array.from(v.dek);
    const oldHeader = structuredClone(v.header);
    const fileBefore = await readFile(rbFile);

    // Cilj koji je direktorij tjera writeFileAtomic na grešku pri zapisu.
    const blockedDir = join(dir, 'blocked-target');
    await mkdir(blockedDir);
    v.filePath = blockedDir;
    await assert.rejects(rekeyVault(v, passwordToBytes(NEW_MASTER)));

    assert.equal(v.dek, oldDekRef, 'stari DEK mora biti vraćen');
    assert.deepEqual(Buffer.from(v.dek), Buffer.from(oldDekCopy));
    assert.ok(v.dek.some((b) => b !== 0), 'stari DEK ne smije biti nuliran nakon neuspjelog zapisa');
    assert.deepEqual(v.header, oldHeader, 'stari header mora biti vraćen');
    assert.deepEqual(await readFile(rbFile), fileBefore, 'izvorna datoteka ostaje netaknuta');

    await assert.rejects(unlockVault(rbFile, passwordToBytes(NEW_MASTER)), DecryptionError);
    const reopened = await unlockVault(rbFile, passwordToBytes(MASTER));
    assert.equal(reopened.data.entries[0]?.password, SECRET);
    assert.equal(reopened.data.entries[0]?.title, 'Rollback');
  });

  await step('Spremnik brzog otključavanja: nije uključen -> not-enabled bez diranja', () => {
    const fake = makeStore({ present: false });
    const result = resealQuickUnlockAfterRekey(fake.store, new Uint8Array(32).fill(7));
    assert.equal(result, 'not-enabled');
    assert.equal(fake.calls.enable, 0);
    assert.equal(fake.calls.disable, 0);
    assert.equal(fake.isPresent(), false);
  });

  await step('Spremnik brzog otključavanja: uspješno ponovno zapečaćen novi DEK', () => {
    const newDek = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
    const fake = makeStore({ present: true });
    const result = resealQuickUnlockAfterRekey(fake.store, newDek);
    assert.equal(result, 'resealed');
    assert.equal(fake.calls.enable, 1);
    assert.equal(fake.calls.read, 1);
    assert.equal(fake.calls.disable, 0);
    assert.equal(fake.isPresent(), true);
    assert.deepEqual(Buffer.from(fake.stored()!), Buffer.from(newDek));
  });

  await step('Spremnik brzog otključavanja: neuspjeh enable/readback -> onemogućen i uklonjen', () => {
    const newDek = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
    const cases: Array<{ name: string; opts: Parameters<typeof makeStore>[0] }> = [
      { name: 'enable vraća false', opts: { present: true, enable: () => false } },
      {
        name: 'enable baca',
        opts: {
          present: true,
          enable: () => {
            throw new Error('safeStorage nije dostupan');
          },
        },
      },
      { name: 'readback null', opts: { present: true, read: () => null } },
      { name: 'readback pogrešan DEK', opts: { present: true, read: () => new Uint8Array(32).fill(9) } },
      {
        name: 'readback baca',
        opts: {
          present: true,
          read: () => {
            throw new Error('decrypt failed');
          },
        },
      },
    ];
    for (const c of cases) {
      const fake = makeStore(c.opts);
      const result = resealQuickUnlockAfterRekey(fake.store, newDek);
      assert.equal(result, 'disabled', c.name);
      assert.equal(fake.calls.disable, 1, `${c.name}: spremnik mora biti uklonjen`);
      assert.equal(fake.isPresent(), false, `${c.name}: ne smije ostati nevažeći spremnik`);
    }
  });

  await step('Spremnik brzog otključavanja: sigurnosno uklanjanje bez novog DEK-a', () => {
    const withStore = makeStore({ present: true });
    assert.equal(disableQuickUnlockIfPresent(withStore.store), 'disabled');
    assert.equal(withStore.calls.disable, 1);
    assert.equal(withStore.isPresent(), false);

    const withoutStore = makeStore({ present: false });
    assert.equal(disableQuickUnlockIfPresent(withoutStore.store), 'not-enabled');
    assert.equal(withoutStore.calls.disable, 0);
  });

  await step('Mapiranje grešaka: stabilni kodovi bez sadržaja lozinke', () => {
    assert.equal(changePasswordErrorCode(new DecryptionError()), CHANGE_PASSWORD_ERRORS.invalidCurrent);
    assert.equal(changePasswordErrorCode(new MasterPasswordPolicyError('slabo')), CHANGE_PASSWORD_ERRORS.weakNew);
    assert.equal(changePasswordErrorCode(new VaultLockedError()), CHANGE_PASSWORD_ERRORS.locked);
    assert.equal(changePasswordErrorCode(new Error('neočekivano')), CHANGE_PASSWORD_ERRORS.failed);

    const weakParse = VaultChangePasswordArgs.safeParse({ current: MASTER, next: 'Slaba1!' });
    assert.equal(weakParse.success, false);
    if (!weakParse.success) {
      assert.equal(changePasswordErrorCode(weakParse.error), CHANGE_PASSWORD_ERRORS.weakNew);
    }
    const emptyCurrent = VaultChangePasswordArgs.safeParse({ current: '', next: NEW_MASTER });
    assert.equal(emptyCurrent.success, false);
    if (!emptyCurrent.success) {
      assert.equal(changePasswordErrorCode(emptyCurrent.error), CHANGE_PASSWORD_ERRORS.invalidCurrent);
    }
    const wrongShape = VaultChangePasswordArgs.safeParse({ current: MASTER });
    assert.equal(wrongShape.success, false);
    if (!wrongShape.success) {
      assert.equal(changePasswordErrorCode(wrongShape.error), CHANGE_PASSWORD_ERRORS.failed);
    }

    for (const code of Object.values(CHANGE_PASSWORD_ERRORS)) {
      for (const secret of [MASTER, NEW_MASTER, 'Pogresna-Trenutna-2026!', SECRET]) {
        assert.equal(code.includes(secret), false, `kod greške ne smije sadržavati lozinku: ${code}`);
      }
    }
  });

  await step('i18n parnost: svih 5 jezika ima iste ključeve i prijevode za promjenu lozinke', () => {
    const baseKeys = Object.keys(DICTS.hr).sort();
    for (const lang of LANGS) {
      assert.deepEqual(Object.keys(DICTS[lang]).sort(), baseKeys, `ključevi za ${lang}`);
      for (const key of baseKeys) {
        assert.ok(DICTS[lang][key as I18nKey].trim().length > 0, `prazan prijevod ${lang}:${key}`);
      }
      for (const code of Object.values(CHANGE_PASSWORD_ERRORS)) {
        const key = `changePassword.error.${code}` as I18nKey;
        assert.ok(key in DICTS[lang], `nedostaje ${lang}:${key}`);
        const msg = translateChangePasswordError(lang, code);
        assert.ok(msg.trim().length > 0, `prazna poruka ${lang}:${code}`);
        assert.notEqual(msg, code, `poruka mora biti prevedena, ne kod (${lang}:${code})`);
      }
      assert.equal(
        translateChangePasswordError(lang, 'NEPOZNAT_KOD'),
        DICTS[lang]['changePassword.error.CHANGE_PASSWORD_FAILED'],
      );
    }
  });

  console.log('\nSvi testovi promjene master lozinke prošli. ✔');
} catch (err) {
  console.error('\nTestovi promjene master lozinke nisu prošli:', err);
  process.exitCode = 1;
} finally {
  session.lock('quit');
  await rm(dir, { recursive: true, force: true });
}
