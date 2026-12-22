/**
 * N1 testovi: TOTP tajna ne izlazi kroz entry:list, bridge ni logove;
 * čita se samo izričitim entry:get-om (editor); uređivanje bez diranja TOTP polja
 * (ili neuspjeli entry:get) ne prepisuje spremljenu tajnu.
 * Pokretanje: npm run test:totp-exposure
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { passwordToBytes } from '../src/main/crypto/memory.js';
import { VaultSession, VaultLockedError } from '../src/main/vault/session.js';
import {
  addEntry,
  EntryNotFoundError,
  getEntryForEditor,
  searchEntries,
  toEntryListItem,
  updateEntry,
} from '../src/main/vault/entries.js';
import { ClipboardCopyArgs, EntryGetArgs } from '../src/shared/ipc.js';
import { buildEntryPayload, type EntryFormValues } from '../src/renderer/lib/entry-payload.js';

const MASTER = 'Korektna-Konj-Baterija-Spajalica-42!';
const SECRET = 'super-tajna-lozinka-XYZ';
const TOTP = 'JBSWY3DPEHPK3PXP';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

function form(overrides: Partial<EntryFormValues> = {}): EntryFormValues {
  return {
    title: 'GitHub',
    url: 'https://github.com/login',
    username: 'reconnect',
    password: '',
    notes: 'test',
    totpSecret: TOTP,
    category: 'Razvoj',
    favorite: true,
    ...overrides,
  };
}

const dir = await mkdtemp(join(tmpdir(), 'qpass-totp-exposure-'));
const file = join(dir, 'vault.qpass');
const session = new VaultSession();
console.log('QPass — N1 testovi (TOTP tajna: entry:list / entry:get / uređivanje)\n');

try {
  await session.create(file, passwordToBytes(MASTER));
  const withTotp = await session.mutate((d) =>
    addEntry(d, { ...form({ password: SECRET }), totpSecret: TOTP }),
  );
  const withoutTotp = await session.mutate((d) =>
    addEntry(d, { ...form({ title: 'Bez TOTP-a', password: SECRET }), totpSecret: null }),
  );

  await step('entry:list DTO nikad ne sadrži totpSecret, vraća hasTotp', () => {
    const items = session.read((d) => searchEntries(d, '').map(toEntryListItem));
    assert.equal(items.length, 2);
    const serialized = JSON.stringify(items);
    assert.equal(serialized.includes(TOTP), false, 'popis ne smije sadržavati TOTP tajnu');
    assert.equal(serialized.includes(SECRET), false, 'popis ne smije sadržavati lozinku');
    assert.equal(serialized.includes('totpSecret'), false, 'popis ne smije imati polje totpSecret');
    const a = items.find((i) => i.id === withTotp.id)!;
    const b = items.find((i) => i.id === withoutTotp.id)!;
    assert.equal(a.hasTotp, true);
    assert.equal(b.hasTotp, false);
    assert.deepEqual(Object.keys(a).sort(), [
      'category', 'createdAt', 'favorite', 'hasTotp', 'id', 'notes', 'title', 'updatedAt', 'url', 'username',
    ]);
  });

  await step('entry:get vraća tajnu i spremljenu lozinku samo za valjan id i dok je sef otključan', () => {
    const data = session.read((d) => getEntryForEditor(d, withTotp.id));
    assert.equal(data.totpSecret, TOTP);
    assert.equal(data.password, SECRET, 'editor dobiva spremljenu lozinku za prikaz u formi');
    assert.equal('passwordHistory' in (data as unknown as Record<string, unknown>), false);
    assert.throws(() => session.read((d) => getEntryForEditor(d, '00000000-0000-4000-8000-000000000000')), EntryNotFoundError);

    const ok = EntryGetArgs.safeParse({ id: withTotp.id });
    assert.equal(ok.success, true);
    assert.equal(EntryGetArgs.safeParse({ id: withTotp.id, extra: 1 }).success, false, 'strict schema');
    assert.equal(EntryGetArgs.safeParse({ id: 'nije-uuid' }).success, false);
    assert.equal(EntryGetArgs.safeParse({}).success, false);

    session.lock('manual');
    assert.throws(() => session.read((d) => getEntryForEditor(d, withTotp.id)), VaultLockedError);
  });

  await session.unlock(file, passwordToBytes(MASTER));

  await step('clipboardCopy više ne dopušta polje totp', () => {
    const id = withTotp.id;
    assert.equal(ClipboardCopyArgs.safeParse({ id, field: 'password' }).success, true);
    assert.equal(ClipboardCopyArgs.safeParse({ id, field: 'username' }).success, true);
    assert.equal(ClipboardCopyArgs.safeParse({ id, field: 'totp' }).success, false);
  });

  await step('main/preload/renderer ne sadrže totp u clipboard putu ni gumb TOTP', async () => {
    for (const rel of [
      'src/main/index.ts',
      'src/preload/index.ts',
      'src/renderer/components/EntryCard.tsx',
      'src/renderer/components/VaultView.tsx',
    ]) {
      const src = await readFile(rel, 'utf8');
      assert.equal(src.includes("'totp'"), false, `${rel} ne smije sadržavati 'totp'`);
    }
  });

  await step('Uređivanje bez diranja TOTP polja čuva spremljenu tajnu (i kad je polje prazno)', async () => {
    // Simulira i uspješan dohvat bez diranja polja i neuspjeli entry:get (polje ostaje prazno).
    const payload = buildEntryPayload(true, form({ title: 'GitHub novi', totpSecret: '' }), { totpTouched: false });
    assert.equal('totpSecret' in payload, false, 'nedirnuto TOTP polje ne smije poslati totpSecret');
    await session.mutate((d) => updateEntry(d, withTotp.id, payload));
    session.read((d) => {
      const saved = d.entries.find((e) => e.id === withTotp.id);
      assert.equal(saved?.title, 'GitHub novi');
      assert.equal(saved?.totpSecret, TOTP, 'spremljena tajna mora ostati nepromijenjena');
    });
  });

  await step('Uređivanje s dirnutim TOTP poljem mijenja ili briše tajnu', async () => {
    const changed = buildEntryPayload(true, form({ title: 'GitHub novi', totpSecret: 'GEZDGNBVGY3TQOJQ' }), { totpTouched: true });
    assert.equal(changed.totpSecret, 'GEZDGNBVGY3TQOJQ');
    await session.mutate((d) => updateEntry(d, withTotp.id, changed));
    session.read((d) => assert.equal(d.entries.find((e) => e.id === withTotp.id)?.totpSecret, 'GEZDGNBVGY3TQOJQ'));

    const cleared = buildEntryPayload(true, form({ title: 'GitHub novi', totpSecret: '' }), { totpTouched: true });
    assert.equal(cleared.totpSecret, null, 'svjesno brisanje tajne šalje null');
    await session.mutate((d) => updateEntry(d, withTotp.id, cleared));
    session.read((d) => {
      const saved = d.entries.find((e) => e.id === withTotp.id);
      assert.equal(saved?.totpSecret, null);
      assert.equal(saved?.password, SECRET, 'lozinka ostaje nepromijenjena');
    });
  });

  await step('Novi zapis uvijek šalje totpSecret (uključujući null)', () => {
    const p1 = buildEntryPayload(false, form({ totpSecret: '' }));
    assert.equal('totpSecret' in p1, true);
    assert.equal(p1.totpSecret, null);
    const p2 = buildEntryPayload(false, form({ totpSecret: TOTP }));
    assert.equal(p2.totpSecret, TOTP);
  });

  console.log('\nSvi N1 testovi prošli. ✔');
} finally {
  session.lock('quit');
  await rm(dir, { recursive: true, force: true });
}
