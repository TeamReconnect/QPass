/**
 * Testovi uređivanja zapisa u EntryEditoru (N9):
 * prazno polje lozinke pri uređivanju ne smije prepisati spremljenu lozinku.
 * Pokretanje: npm run test:entry
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { passwordToBytes } from '../src/main/crypto/memory.js';
import { VaultSession } from '../src/main/vault/session.js';
import { addEntry, getEntryForEditor, searchEntries, toEntryListItem, updateEntry } from '../src/main/vault/entries.js';
import { buildEntryPayload, type EntryFormValues } from '../src/renderer/lib/entry-payload.js';

const MASTER = 'Korektna-Konj-Baterija-Spajalica-42!';
const SECRET = 'super-tajna-lozinka-XYZ';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

function form(overrides: Partial<EntryFormValues> = {}): EntryFormValues {
  return {
    title: ' GitHub ',
    url: 'https://github.com/login',
    username: 'reconnect',
    password: '',
    notes: 'test',
    totpSecret: ' jbsw y3dp ehpk 3pxp ',
    category: 'Razvoj',
    favorite: true,
    ...overrides,
  };
}

const dir = await mkdtemp(join(tmpdir(), 'qpass-entry-'));
const file = join(dir, 'vault.qpass');
const session = new VaultSession();
console.log('QPass — EntryEditor testovi (N9)\n');

try {
  await session.create(file, passwordToBytes(MASTER));
  const entry = await session.mutate((d) => addEntry(d, buildEntryPayload(false, form({ password: SECRET })) as EntryFormValues));

  await step('Uređivanje s praznim poljem lozinke čuva postojeću lozinku', async () => {
    const payload = buildEntryPayload(true, form({ title: 'GitHub novi', password: '' }));
    await session.mutate((d) => updateEntry(d, entry.id, payload));
    session.read((d) => {
      const saved = d.entries.find((e) => e.id === entry.id);
      assert.equal(saved?.title, 'GitHub novi');
      assert.equal(saved?.password, SECRET);
      assert.equal(saved?.passwordHistory.length, 0);
    });
    assert.equal('password' in payload, false, 'payload za uređivanje ne smije sadržavati password kad je polje prazno');
  });

  await step('Uređivanje s novom lozinkom mijenja lozinku i bilježi povijest', async () => {
    const payload = buildEntryPayload(true, form({ password: 'nova-lozinka-123' }));
    await session.mutate((d) => updateEntry(d, entry.id, payload));
    session.read((d) => {
      const saved = d.entries.find((e) => e.id === entry.id);
      assert.equal(saved?.password, 'nova-lozinka-123');
      assert.equal(saved?.passwordHistory[0]?.password, SECRET);
    });
  });

  await step('Dodavanje novog zapisa s praznom lozinkom šalje password', async () => {
    const payload = buildEntryPayload(false, form({ title: 'Bez lozinke', password: '' }));
    assert.equal('password' in payload, true);
    assert.equal(payload.password, '');
  });

  await step('entry:get vraća spremljenu lozinku za editor; entry:list je ne sadrži', () => {
    const editor = session.read((d) => getEntryForEditor(d, entry.id));
    assert.equal(editor.password, 'nova-lozinka-123');
    const list = session.read((d) => searchEntries(d, '').map(toEntryListItem));
    assert.equal(JSON.stringify(list).includes('nova-lozinka-123'), false, 'popis zapisa ne smije sadržavati lozinku');
    assert.equal('password' in (list[0] as unknown as Record<string, unknown>), false);
  });

  await step('Spremanje nepromijenjene učitane lozinke ne stvara novu povijest', async () => {
    const before = session.read((d) => d.entries.find((e) => e.id === entry.id)?.passwordHistory.length ?? 0);
    const payload = buildEntryPayload(true, form({ title: 'GitHub novi', password: 'nova-lozinka-123' }));
    await session.mutate((d) => updateEntry(d, entry.id, payload));
    session.read((d) => {
      const saved = d.entries.find((e) => e.id === entry.id);
      assert.equal(saved?.password, 'nova-lozinka-123');
      assert.equal(saved?.passwordHistory.length, before);
    });
  });

  await step('Editor učitava spremljenu lozinku i zadanu kategoriju iz aktivnog filtra', async () => {
    const editorSrc = await readFile('src/renderer/components/EntryEditor.tsx', 'utf8');
    const vaultSrc = await readFile('src/renderer/components/VaultView.tsx', 'utf8');
    assert.ok(editorSrc.includes('setPassword(e.password ?? \'\')'), 'editor učitava spremljenu lozinku iz entry:get');
    assert.ok(editorSrc.includes('entry?.category ?? defaultCategory ?? categories[0]'), 'novi zapis koristi zadanu kategoriju');
    assert.ok(vaultSrc.includes('defaultCategory={category}'), 'VaultView prosljeđuje aktivni filtar kategorije');
    assert.ok(vaultSrc.includes('savedCategory !== category'), 'spremljeni zapis u drugoj kategoriji čisti filtar');
  });

  await step('Zatvaranje editora briše tajne iz statea prije onClose', async () => {
    const src = await readFile('src/renderer/components/EntryEditor.tsx', 'utf8');
    const wipeStart = src.indexOf('function wipeSecrets(): void {');
    assert.notEqual(wipeStart, -1, 'postoji wipeSecrets');
    const wipeBody = src.slice(wipeStart, src.indexOf('\n  }', wipeStart));
    for (const call of [
      "setPassword('')",
      "setTotpSecret('')",
      'setTotpTouched(false)',
      'setImportAccounts(null)',
      'setImportSkipped(0)',
    ]) {
      assert.ok(wipeBody.includes(call), `wipeSecrets mora sadržavati ${call}`);
    }
    const closeStart = src.indexOf('function hideAndClose(): void {');
    assert.notEqual(closeStart, -1, 'postoji hideAndClose');
    const closeBody = src.slice(closeStart, src.indexOf('\n  }', closeStart));
    const wipeIdx = closeBody.indexOf('wipeSecrets()');
    const closeIdx = closeBody.indexOf('onClose()');
    assert.ok(wipeIdx !== -1 && closeIdx !== -1 && wipeIdx < closeIdx, 'hideAndClose zove wipeSecrets prije onClose');
  });

  await step('vault:locked briše tajne i ignorira zakasnjeli entry:get odgovor', async () => {
    const src = await readFile('src/renderer/components/EntryEditor.tsx', 'utf8');
    const lockStart = src.indexOf('window.qvault.onLocked(');
    assert.notEqual(lockStart, -1, 'postoji onLocked handler');
    const lockBody = src.slice(lockStart, src.indexOf('});', lockStart));
    const wipeIdx = lockBody.indexOf('wipeSecrets()');
    const hideIdx = lockBody.indexOf("reducePasswordVisibility(v, 'lock')");
    assert.ok(lockBody.includes('wipedRef.current = true'), 'onLocked postavlja wipedRef');
    assert.ok(wipeIdx !== -1 && hideIdx !== -1 && wipeIdx < hideIdx, 'onLocked zove wipeSecrets prije setShowPassword');
    assert.ok(src.includes('if (cancelled || wipedRef.current) return;'), 'entry:get odgovor se ignorira nakon wipe-a');
    assert.match(
      src,
      /useEffect\(\(\) => \{\s*wipedRef\.current = false;\s*if \(!entry\) return;/,
      'wipedRef se resetira na početku [entry] efekta',
    );
  });

  console.log('\nSvi EntryEditor testovi prošli. ✔');
} finally {
  session.lock('quit');
  await rm(dir, { recursive: true, force: true });
}
