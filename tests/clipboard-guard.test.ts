/**
 * N6 testovi: sadržajno svjesno brisanje međuspremnika (hash, timer, otkazivanje,
 * fallback na writeText, Windows exclusion formati, nuliranje hasha) te dokaz da
 * timer ne dira sef i ne resetira idle auto-lock.
 * Pokretanje: npm run test:clipboard
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  ClipboardGuard,
  WINDOWS_EXCLUSION_FORMATS,
  buildSensitiveClipboardItems,
  rawOsClipboardFormat,
  type ClipboardBackend,
  type ClipboardTimer,
} from '../src/main/clipboard-guard.js';
import { passwordToBytes } from '../src/main/crypto/memory.js';
import { VaultSession } from '../src/main/vault/session.js';
import type { VaultData } from '../src/main/vault/types.js';
import { DICTS, LANGS, type I18nKey } from '../src/renderer/i18n.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

function makeBackend(opts: { writeSensitive?: boolean; failSensitive?: boolean; failText?: boolean } = {}) {
  const state = { text: '', clearCalls: 0, writeTextCalls: [] as string[], sensitiveCalls: [] as string[] };
  const backend: ClipboardBackend = {
    writeText(text) {
      if (opts.failText) throw new Error('writeText failed');
      state.writeTextCalls.push(text);
      state.text = text;
    },
    readText() {
      return state.text;
    },
    clear() {
      state.clearCalls++;
      state.text = '';
    },
  };
  if (opts.writeSensitive) {
    backend.writeSensitive = (text) => {
      if (opts.failSensitive) throw new Error('raw format write failed');
      state.sensitiveCalls.push(text);
      state.text = text;
    };
  }
  return { backend, state };
}

interface FakeTimer extends ClipboardTimer {
  fn: () => void;
  ms: number;
  cleared: boolean;
}

function makeTimers() {
  const timers: FakeTimer[] = [];
  return {
    timers,
    setTimer(fn: () => void, ms: number): ClipboardTimer {
      const t: FakeTimer = {
        fn,
        ms,
        cleared: false,
        unref() {
          return t;
        },
      };
      timers.push(t);
      return t;
    },
    clearTimer(handle: ClipboardTimer) {
      (handle as FakeTimer).cleared = true;
    },
  };
}

function makeHashTracker() {
  const buffers: Buffer[] = [];
  return {
    buffers,
    hash(text: string) {
      const b = createHash('sha256').update(text, 'utf8').digest();
      buffers.push(b);
      return b;
    },
    allWiped() {
      return buffers.length > 0 && buffers.every((b) => b.every((x) => x === 0));
    },
  };
}

async function flush(): Promise<void> {
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
}

async function main() {
  console.log('N6 — sadržajno svjesno brisanje međuspremnika');

  await step('Windows exclusion formati: text/plain + 3 sirova OS formata s DWORD 0', async () => {
    const items = buildSensitiveClipboardItems('Tajna123');
    assert.equal(items['text/plain'], 'Tajna123');
    for (const fmt of Object.values(WINDOWS_EXCLUSION_FORMATS)) {
      const key = rawOsClipboardFormat(fmt);
      assert.equal(key, `electron application/osclipboard;format="${fmt}"`);
      const blob = items[key];
      assert.ok(blob instanceof Blob, `nedostaje format ${fmt}`);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      assert.deepEqual([...bytes], [0, 0, 0, 0], `${fmt} mora biti DWORD 0`);
    }
    assert.equal(
      rawOsClipboardFormat(WINDOWS_EXCLUSION_FORMATS.includeInHistory),
      'electron application/osclipboard;format="CanIncludeInClipboardHistory"',
    );
  });

  await step('win32 koristi writeSensitive (exclusion formati) i ne zove writeText', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const hashes = makeHashTracker();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer, hash: hashes.hash });

    const res = await guard.copy('Lozinka-1', 20);
    assert.deepEqual(res, { clearedIn: 20 });
    assert.deepEqual(state.sensitiveCalls, ['Lozinka-1']);
    assert.deepEqual(state.writeTextCalls, []);
    assert.equal(state.text, 'Lozinka-1');
    assert.equal(timers.timers.length, 1);
    assert.equal(timers.timers[0].ms, 20_000);
    assert.equal(guard.hasRetainedHash, true);
  });

  await step('fallback: ako pisanje raw formata ne uspije, kopija ide preko writeText', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true, failSensitive: true });
    const timers = makeTimers();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer });

    const res = await guard.copy('Lozinka-fallback', 15);
    assert.deepEqual(res, { clearedIn: 15 });
    assert.deepEqual(state.sensitiveCalls, []);
    assert.deepEqual(state.writeTextCalls, ['Lozinka-fallback']);
    assert.equal(state.text, 'Lozinka-fallback');
    assert.equal(guard.hasRetainedHash, true);
    assert.equal(timers.timers[0].ms, 15_000);
  });

  await step('ako i fallback writeText ne uspije: greška se propagira, hash se ne zadržava', async () => {
    const { backend } = makeBackend({ writeSensitive: true, failSensitive: true, failText: true });
    const timers = makeTimers();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer });

    await assert.rejects(() => guard.copy('Lozinka', 20), /writeText failed/);
    assert.equal(guard.hasRetainedHash, false);
    assert.equal(timers.timers.length, 0);
  });

  await step('izvan Windowsa ne zove writeSensitive (nema raw formata)', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const guard = new ClipboardGuard({ backend, platform: 'darwin', setTimer: timers.setTimer, clearTimer: timers.clearTimer });

    await guard.copy('Lozinka-mac', 20);
    assert.deepEqual(state.sensitiveCalls, []);
    assert.deepEqual(state.writeTextCalls, ['Lozinka-mac']);
  });

  await step('istek: briše kopirani sadržaj, nulira hash, timer ne ostavlja hash u memoriji', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const hashes = makeHashTracker();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer, hash: hashes.hash });

    await guard.copy('Tajna-istek', 20);
    assert.equal(guard.hasRetainedHash, true);
    assert.equal(hashes.allWiped(), false);

    timers.timers[0].fn();
    await flush();
    assert.equal(state.clearCalls, 1);
    assert.equal(state.text, '');
    assert.equal(guard.hasRetainedHash, false);
    assert.equal(hashes.allWiped(), true, 'hash mora biti nuliran nakon isteka');
  });

  await step('istek: tuđi sadržaj u međuspremniku ostaje netaknut, hash se nulira', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const hashes = makeHashTracker();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer, hash: hashes.hash });

    await guard.copy('Tajna-1', 20);
    state.text = 'tudji-sadrzaj';
    timers.timers[0].fn();
    await flush();
    assert.equal(state.clearCalls, 0);
    assert.equal(state.text, 'tudji-sadrzaj');
    assert.equal(guard.hasRetainedHash, false);
    assert.equal(hashes.allWiped(), true);
  });

  await step('ručno brisanje: otkazuje timer, nulira hash i briše međuspremnik', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const hashes = makeHashTracker();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer, hash: hashes.hash });

    await guard.copy('Tajna-rucno', 20);
    const timer = timers.timers[0];
    guard.clearManual();
    assert.equal(timer.cleared, true);
    assert.equal(state.clearCalls, 1);
    assert.equal(state.text, '');
    assert.equal(guard.hasRetainedHash, false);
    assert.equal(hashes.allWiped(), true);

    // Novi tuđi sadržaj nakon ručnog brisanja ostaje (otkazani timer ne djeluje).
    state.text = 'novi-tudji';
    assert.equal(timer.cleared, true);
    assert.equal(state.text, 'novi-tudji');
  });

  await step('zaključavanje: briše kopiranu lozinku, otkazuje timer, nulira hash', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const hashes = makeHashTracker();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer, hash: hashes.hash });

    await guard.copy('Tajna-lock', 20);
    await guard.onVaultLock();
    assert.equal(timers.timers[0].cleared, true);
    assert.equal(state.clearCalls, 1);
    assert.equal(state.text, '');
    assert.equal(guard.hasRetainedHash, false);
    assert.equal(hashes.allWiped(), true);
  });

  await step('zaključavanje: tuđi sadržaj se ne briše; bez kopije se međuspremnik ne dira', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer });

    await guard.copy('Tajna-lock', 20);
    state.text = 'tudji-sadrzaj';
    await guard.onVaultLock();
    assert.equal(state.clearCalls, 0);
    assert.equal(state.text, 'tudji-sadrzaj');
    assert.equal(guard.hasRetainedHash, false);

    state.text = 'jos-tudji';
    await guard.onVaultLock();
    assert.equal(state.clearCalls, 0);
    assert.equal(state.text, 'jos-tudji');
  });

  await step('novi copy otkazuje stari timer i nulira stari hash', async () => {
    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const hashes = makeHashTracker();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer, hash: hashes.hash });

    await guard.copy('prva', 20);
    const firstHash = hashes.buffers[0];
    await guard.copy('druga', 20);
    assert.equal(timers.timers[0].cleared, true);
    assert.equal(firstHash.every((x) => x === 0), true, 'stari hash mora biti nuliran');
    assert.equal(guard.hasRetainedHash, true);

    timers.timers[1].fn();
    await flush();
    assert.equal(state.clearCalls, 1);
    assert.equal(state.text, '');
    assert.equal(guard.hasRetainedHash, false);
    assert.equal(hashes.allWiped(), true);
  });

  await step('timer ne zove vault.read i ne resetira idle auto-lock (stvarni VaultSession)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'qpass-clipboard-'));
    const file = join(dir, 'vault.qpass');
    const session = new VaultSession();
    const MASTER = 'Korektna-Konj-Baterija-Spajalica-42!';
    await session.create(file, passwordToBytes(MASTER));

    const { backend, state } = makeBackend({ writeSensitive: true });
    const timers = makeTimers();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer });

    const realSetTimeout = globalThis.setTimeout;
    const realClearTimeout = globalThis.clearTimeout;
    const idleTimers: FakeTimer[] = [];
    const patchedSetTimeout = ((fn: () => void, ms?: number) => {
      const t: FakeTimer = {
        fn,
        ms: ms ?? 0,
        cleared: false,
        unref() {
          return t;
        },
      };
      idleTimers.push(t);
      return t;
    }) as unknown as typeof setTimeout;
    const patchedClearTimeout = ((handle: unknown) => {
      if (handle && typeof handle === 'object' && 'cleared' in handle) {
        (handle as FakeTimer).cleared = true;
      }
    }) as unknown as typeof clearTimeout;

    try {
      (globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = patchedSetTimeout;
      (globalThis as unknown as { clearTimeout: typeof clearTimeout }).clearTimeout = patchedClearTimeout;

      let reads = 0;
      let touches = 0;
      const originalRead = session.read.bind(session);
      const originalTouch = session.touch.bind(session);
      session.read = ((fn: (d: Readonly<VaultData>) => unknown) => {
        reads++;
        return originalRead(fn as never);
      }) as VaultSession['read'];
      session.touch = () => {
        touches++;
        originalTouch();
      };

      // Korisnička akcija (IPC clipboardCopy): jedan read za vrijednost + postavku.
      const seconds = session.read((d) => d.settings.clipboardClearSeconds);
      assert.equal(seconds, 20);
      assert.equal(reads, 1);
      assert.equal(touches, 1);
      assert.equal(idleTimers.length, 1);
      const idleTimer = idleTimers[0];
      assert.equal(idleTimer.ms, 5 * 60_000);

      const readsBefore = reads;
      const touchesBefore = touches;
      const idleCountBefore = idleTimers.length;

      await guard.copy('Tajna-bez-toucha', seconds);
      // Sam copy (kao ni timer) ne dira sef.
      assert.equal(reads, readsBefore);
      assert.equal(touches, touchesBefore);
      assert.equal(idleTimers.length, idleCountBefore);
      assert.equal(idleTimer.cleared, false);
      assert.equal(timers.timers.length, 1);
      assert.equal(timers.timers[0].ms, 20_000);

      timers.timers[0].fn();
      await flush();

      assert.equal(state.clearCalls, 1);
      assert.equal(state.text, '');
      assert.equal(guard.hasRetainedHash, false);
      assert.equal(reads, readsBefore, 'timer ne smije zvati vault.read');
      assert.equal(touches, touchesBefore, 'timer ne smije zvati vault.touch');
      assert.equal(idleTimers.length, idleCountBefore, 'timer ne smije ponovno naoružati idle timer');
      assert.equal(idleTimer.cleared, false, 'idle timer mora ostati netaknut');

      // Kontrola: da je timer ipak zvao vault.read, idle auto-lock bi se resetirao.
      session.read(() => 1);
      assert.equal(reads, readsBefore + 1);
      assert.equal(touches, touchesBefore + 1);
      assert.equal(idleTimers.length, idleCountBefore + 1);
      assert.equal(idleTimer.cleared, true);

      session.lock('manual');
    } finally {
      (globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = realSetTimeout;
      (globalThis as unknown as { clearTimeout: typeof clearTimeout }).clearTimeout = realClearTimeout;
      await rm(dir, { recursive: true, force: true });
    }
  });

  await step('zaključavanje tijekom upisa: tajna se briše, timer/hash se ne ostavljaju', async () => {
    let text = '';
    let clearCalls = 0;
    let releaseWrite: (() => void) | null = null;
    const backend: ClipboardBackend = {
      writeText: () => {
        throw new Error('ne očekuje se writeText');
      },
      writeSensitive: (value) => {
        return new Promise<void>((resolve) => {
          releaseWrite = () => {
            text = value;
            resolve();
          };
        });
      },
      readText: () => text,
      clear: () => {
        clearCalls++;
        text = '';
      },
    };
    const timers = makeTimers();
    const guard = new ClipboardGuard({ backend, platform: 'win32', setTimer: timers.setTimer, clearTimer: timers.clearTimer });

    const pending = guard.copy('Tajna-tijekom-locka', 20);
    await guard.onVaultLock();
    releaseWrite!();
    await pending;

    assert.equal(clearCalls, 1);
    assert.equal(text, '');
    assert.equal(guard.hasRetainedHash, false);
    assert.equal(timers.timers.length, 0);
  });

  await step('i18n: gumb ručnog brisanja i potvrda postoje u svih 5 jezika', () => {
    const keys: I18nKey[] = ['clipboard.clearManual', 'clipboard.cleared'];
    for (const lang of LANGS) {
      for (const key of keys) {
        assert.ok(key in DICTS[lang], `nedostaje ${lang}:${key}`);
        assert.ok(DICTS[lang][key].trim().length > 0, `prazan prijevod ${lang}:${key}`);
      }
    }
  });

  console.log(`\nSve provjere prošle (${n}).`);
}

await main();
