/**
 * N10 testovi: odgođeni Auto-Type (prečac na zaključanom sefu → otključavanje →
 * nastavak u isti ciljni prozor).
 * Pokretanje: npm run test:autotype-resume
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  AUTO_TYPE_PENDING_TIMEOUT_MS,
  createPendingAutoType,
} from '../src/main/autotype-pending.js';
import {
  AUTO_TYPE_REFOCUS_DELAY_MS,
  sameWindowIdentity,
  type ActiveWindowInfo,
} from '../src/main/autotype-core.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

function windowInfo(id: number, processId: number, title = 'Notepad'): ActiveWindowInfo {
  return { id, processId, title, processName: 'notepad.exe' };
}

try {
  await step('Rok je 60 s, a pauza vraćanja fokusa je pozitivna', () => {
    assert.equal(AUTO_TYPE_PENDING_TIMEOUT_MS, 60_000);
    assert.ok(AUTO_TYPE_REFOCUS_DELAY_MS > 0 && AUTO_TYPE_REFOCUS_DELAY_MS <= 1000);
  });

  await step('arm + take unutar roka vraća isti ciljni prozor; take je single-use', () => {
    const pending = createPendingAutoType();
    const target = windowInfo(101, 2001);
    pending.arm(target, 1_000);
    assert.equal(pending.isPending(1_000), true);
    const taken = pending.take(2_000);
    assert.deepEqual(taken, target);
    assert.equal(pending.take(2_000), null, 'drugi take mora vratiti null');
    assert.equal(pending.isPending(2_000), false);
  });

  await step('Istek: na točno 60 s i nakon toga zahtjev se odbacuje', () => {
    const pending = createPendingAutoType();
    pending.arm(windowInfo(1, 10), 0);
    assert.equal(pending.isPending(AUTO_TYPE_PENDING_TIMEOUT_MS - 1), true);
    assert.equal(pending.isPending(AUTO_TYPE_PENDING_TIMEOUT_MS), false);
    assert.equal(pending.take(AUTO_TYPE_PENDING_TIMEOUT_MS), null);
    // Istekli zahtjev se čisti i više nije pending.
    assert.equal(pending.isPending(AUTO_TYPE_PENDING_TIMEOUT_MS + 1), false);

    pending.arm(windowInfo(2, 20), 5_000);
    assert.equal(pending.take(5_000 + AUTO_TYPE_PENDING_TIMEOUT_MS + 500), null);
  });

  await step('cancel (lock/quit) otkazuje zahtjev', () => {
    const pending = createPendingAutoType();
    pending.arm(windowInfo(1, 10), 100);
    pending.cancel();
    assert.equal(pending.isPending(100), false);
    assert.equal(pending.take(100), null);
  });

  await step('Novi prečac zamjenjuje stari cilj i produžuje rok', () => {
    const pending = createPendingAutoType();
    const first = windowInfo(1, 10, 'Prvi');
    const second = windowInfo(2, 20, 'Drugi');
    pending.arm(first, 0);
    pending.arm(second, 50_000);
    // U 100 000 je prvi već istekao (60 000), drugi vrijedi do 110 000.
    assert.deepEqual(pending.take(100_000), second);
  });

  await step('Neispravan timeout se odbija', () => {
    assert.throws(() => createPendingAutoType(0));
    assert.throws(() => createPendingAutoType(-5));
    assert.throws(() => createPendingAutoType(Number.NaN));
  });

  await step('Guard identiteta: QPass ili drugi prozor nikad nije ciljni', () => {
    const target = windowInfo(101, 2001);
    assert.equal(sameWindowIdentity(target, windowInfo(101, 2001, 'Notepad *')), true, 'isti id + PID uz promijenjen naslov');
    assert.equal(sameWindowIdentity(target, windowInfo(101, 9999)), false, 'drugi proces');
    assert.equal(sameWindowIdentity(target, windowInfo(202, 2001)), false, 'drugi prozor');
    assert.equal(sameWindowIdentity(target, null), false, 'nema aktivnog prozora');
    assert.equal(sameWindowIdentity({ title: 'x', processName: 'x' }, target), false, 'cilj bez id/PID');
  });

  await step('index.ts: resume u mainu na vault.on(unlocked), bez mrtvog koda', async () => {
    const src = await readFile('src/main/index.ts', 'utf8');
    assert.ok(src.includes("from './autotype-pending.js'"), 'index.ts uvozi autotype-pending');
    assert.ok(src.includes('createPendingAutoType()'), 'index.ts stvara pending state');
    assert.ok(src.includes('AUTO_TYPE_PENDING_TIMEOUT_MS'), 'index.ts koristi rok od 60 s');

    // Registracija i okidači.
    assert.ok(src.includes('function registerAutoTypeResume(): void'), 'postoji registracija resumea');
    assert.ok(src.includes("vault.on('unlocked', () => {"), 'resume je vezan na unlocked');
    assert.ok(src.includes('void resumePendingAutoType();'), 'unlocked pokreće resume');
    assert.ok(src.includes('function clearPendingAutoType(): void'), 'postoji cancel pendinga');
    assert.equal((src.match(/clearPendingAutoType\(\)/g) ?? []).length >= 3, true, 'cancel se zove na lock, quit i u arm/resume');

    // Mrtvi kod je uklonjen.
    assert.equal(src.includes('armAutoTypeResume'), false, 'armAutoTypeResume je uklonjen');
    assert.equal(src.includes('autotype:resume'), false, "'autotype:resume' je uklonjen");
    assert.equal(src.includes('pendingAutoTypeWindow'), false, 'stari pendingAutoTypeWindow je uklonjen');
    assert.equal(/registerAutoType\(/.test(src), false, 'nema poziva mrtvog registerAutoType');

    // Zaključan sef: arm + fokus, bez tipkanja.
    assert.ok(src.includes('if (target) armPendingAutoType(target);'), 'prečac na zaključanom sefu sprema cilj');
    assert.ok(src.includes('win?.webContents.send(\'autotype:request\');'), 'renderer i dalje dobiva obavijest');

    // N21: resume skriva QPass u tray (hide, ne minimize), bez zaključavanja sefa.
    const resumeStart = src.indexOf('async function resumePendingAutoType');
    const resumeEnd = src.indexOf('function registerAutoTypeResume', resumeStart);
    assert.ok(resumeStart >= 0 && resumeEnd > resumeStart, 'postoji resumePendingAutoType');
    const resume = src.slice(resumeStart, resumeEnd);
    assert.ok(resume.includes('pendingAutoType.take(Date.now())'), 'take je single-use i provjerava rok');
    assert.ok(resume.includes("decideWindowAction('autotype-resume'"), 'resume skriva u tray bez zaključavanja');
    assert.ok(resume.includes('hideMainWindowToTray('), 'skrivanje ide kroz zajedničku funkciju');
    assert.equal(resume.includes('win?.minimize()'), false, 'nema win.minimize() u resumeu');
    assert.equal(resume.includes('vault.lock'), false, 'resume ne zaključava sef');
    assert.ok(resume.includes('await sleep(AUTO_TYPE_REFOCUS_DELAY_MS)'), 'pauza prije provjere fokusa');
    assert.ok(resume.includes('if (!sameWindowIdentity(target, current))'), 'guard prije tipkanja');
    assert.ok(resume.includes("notifyAutoTypeAborted(current?.processId === process.pid ? 'qpass-active' : 'focus-changed')"),
      'aktivni QPass prekida unos i javlja notifikacijom');
    assert.ok(resume.includes('showMainWindow()'), 'QPass se vraća u prednji plan ako fokus nije na ciljnom prozoru');
    assert.ok(resume.includes('await runAutoType(autoTypeContext(), target)'), 'tipkanje ide u uhvaćeni ciljni prozor');
    const hideAt = resume.indexOf("decideWindowAction('autotype-resume'");
    const guardAt = resume.indexOf('if (!sameWindowIdentity(target, current))');
    const typeAt = resume.indexOf('await runAutoType(autoTypeContext(), target)');
    assert.ok(hideAt < guardAt && guardAt < typeAt, 'redoslijed: skrij u tray → provjeri → tipkaj');
    assert.equal((resume.match(/runAutoType\(/g) ?? []).length, 1, 'točno jedan poziv tipkanja u resumeu');
  });

  await step('autotype.ts: mrtvi kod uklonjen, notifikacije za no-match i QPass', async () => {
    const src = await readFile('src/main/autotype.ts', 'utf8');
    assert.equal(/export async function registerAutoType\b/.test(src), false, 'registerAutoType je uklonjen');
    assert.equal(/registerAutoType\s*\(/.test(src), false, 'nema poziva registerAutoType');

    const ctxStart = src.indexOf('export interface AutoTypeContext');
    const ctxEnd = src.indexOf('}', ctxStart);
    const ctx = src.slice(ctxStart, ctxEnd);
    assert.ok(ctx.includes('readEntries'), 'readEntries ostaje');
    assert.ok(ctx.includes('autoEnter'), 'autoEnter ostaje');
    for (const dead of ['isUnlocked', 'focusWindow', 'unlock:', 'findByHostname', 'getVaultFilePath']) {
      assert.equal(ctx.includes(dead), false, `nekorišteno polje ${dead} je uklonjeno iz AutoTypeContext`);
    }

    assert.ok(src.includes('export async function notifyAutoTypeAborted'), 'notifikacija je izvezena za main');
    assert.ok(src.includes("notifyAutoTypeAborted('no-match')"), 'nijedno podudaranje → notifikacija bez tipkanja');
    assert.ok(src.includes("notifyAutoTypeAborted('focus-changed')"), 'prekid fokusa → notifikacija');
    assert.ok(src.includes("'qpass-active'"), 'postoji razlog qpass-active');
    assert.ok(src.includes("'Nijedan zapis ne odgovara aktivnom prozoru. Unos nije pokrenut.'"), 'poruka za no-match');
    assert.ok(src.includes("'Aktivan je QPass prozor umjesto ciljnog. Unos je zaustavljen bez pritiska na Enter.'"), 'poruka za qpass-active');
  });

  await step('Nema ostataka autotype:resume u preloadu, rendereru ni shared IPC-u', async () => {
    for (const file of ['src/preload/index.ts', 'src/renderer/App.tsx', 'src/shared/ipc.ts']) {
      const src = await readFile(file, 'utf8');
      assert.equal(src.includes('autotype:resume'), false, `${file} ne sadrži autotype:resume`);
    }
  });

  console.log('\nSvi N10 testovi prošli. ✔');
} catch (err) {
  console.error('\nN10 testovi nisu prošli:', err);
  process.exitCode = 1;
}
