/**
 * N7 testovi: zaključavanje sefa na sleep / zaključavanje ekrana.
 * Slušatelji se registriraju jednom, a svaki handler u trenutku događaja čita
 * trenutnu postavku lockOnSystemSleep (promjena vrijedi bez restarta).
 * Pokretanje: npm run test:system-lock
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { passwordToBytes } from '../src/main/crypto/memory.js';
import { VaultSession, type LockReason } from '../src/main/vault/session.js';
import { createEmptyVaultData, type VaultData } from '../src/main/vault/types.js';
import {
  DEFAULT_LOCK_ON_SYSTEM_SLEEP,
  registerSystemLock,
  type SystemLockEvent,
  type SystemLockPowerMonitor,
  type SystemLockVault,
} from '../src/main/system-lock.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

type Listener = () => void;

function makePowerMonitor() {
  const listeners = new Map<SystemLockEvent, Set<Listener>>();
  const powerMonitor: SystemLockPowerMonitor = {
    on(event, listener) {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(listener);
      return powerMonitor;
    },
    removeListener(event, listener) {
      listeners.get(event)?.delete(listener);
      return powerMonitor;
    },
  };
  return {
    powerMonitor,
    emit(event: SystemLockEvent) {
      for (const listener of [...(listeners.get(event) ?? [])]) listener();
    },
    count(event: SystemLockEvent) {
      return listeners.get(event)?.size ?? 0;
    },
  };
}

function makeFakeVault(opts: { unlocked: boolean; setting?: boolean; throws?: boolean }) {
  const data: VaultData = createEmptyVaultData();
  data.settings.lockOnSystemSleep = opts.setting ?? true;
  const calls = { read: 0, lock: [] as LockReason[] };
  const vault: SystemLockVault = {
    get isUnlocked() {
      return opts.unlocked;
    },
    read(fn) {
      calls.read++;
      if (opts.throws) throw new Error('read failed');
      return fn(data);
    },
    lock(reason) {
      calls.lock.push(reason);
    },
  };
  return { vault, calls };
}

const dir = await mkdtemp(join(tmpdir(), 'qpass-system-lock-'));
const file = join(dir, 'vault.qpass');
const session = new VaultSession();
const MASTER = 'Korektna-Konj-Baterija-Spajalica-42!';
const reasons: LockReason[] = [];
let focusCalls = 0;
session.on('locked', (reason) => reasons.push(reason));

console.log('QPass — N7 testovi (zaključavanje na sleep/lock screen)\n');

let dispose: (() => void) | null = null;

try {
  await step('Zadana vrijednost lockOnSystemSleep je true', () => {
    assert.equal(DEFAULT_LOCK_ON_SYSTEM_SLEEP, true);
    assert.equal(createEmptyVaultData().settings.lockOnSystemSleep, true);
  });

  await step('Slušatelji se registriraju jednom (lock-screen, suspend, unlock-screen)', async () => {
    await session.create(file, passwordToBytes(MASTER));
    const pm = makePowerMonitor();
    const off = registerSystemLock({ powerMonitor: pm.powerMonitor, vault: session, focusWindow: () => focusCalls++ });
    assert.equal(pm.count('lock-screen'), 1);
    assert.equal(pm.count('suspend'), 1);
    assert.equal(pm.count('unlock-screen'), 1);
    off();
    assert.equal(pm.count('lock-screen'), 0, 'cleanup uklanja slušatelje');
  });

  // Registriraj trajni set za preostale korake (na stvarnom sefu).
  const pm = makePowerMonitor();
  dispose = registerSystemLock({
    powerMonitor: pm.powerMonitor,
    vault: session,
    focusWindow: () => focusCalls++,
  });

  await step('Zadano uključeno: lock-screen zaključava sef s razlogom system', () => {
    assert.equal(session.isUnlocked, true);
    assert.equal(session.read((d) => d.settings.lockOnSystemSleep), true);
    const before = reasons.length;
    pm.emit('lock-screen');
    assert.equal(session.isUnlocked, false);
    assert.deepEqual(reasons.slice(before), ['system']);
  });

  await step('Postavka false vrijedi odmah (bez ponovne registracije): lock-screen i suspend ne zaključavaju', async () => {
    await session.unlock(file, passwordToBytes(MASTER));
    await session.mutate((d) => {
      d.settings.lockOnSystemSleep = false;
    });
    const before = reasons.length;
    pm.emit('lock-screen');
    pm.emit('suspend');
    assert.equal(session.isUnlocked, true, 'sef mora ostati otključan kad je postavka isključena');
    assert.equal(reasons.length, before, 'ne smije biti novog locked događaja');
    assert.equal(pm.count('lock-screen'), 1, 'broj slušatelja se ne mijenja');
  });

  await step('Ponovno uključivanje postavke vrijedi odmah: suspend zaključava sef', async () => {
    await session.mutate((d) => {
      d.settings.lockOnSystemSleep = true;
    });
    const before = reasons.length;
    pm.emit('suspend');
    assert.equal(session.isUnlocked, false);
    assert.deepEqual(reasons.slice(before), ['system']);
  });

  await step('unlock-screen fokusira prozor (neovisno o postavci)', async () => {
    await session.unlock(file, passwordToBytes(MASTER));
    await session.mutate((d) => {
      d.settings.lockOnSystemSleep = false;
    });
    focusCalls = 0;
    pm.emit('unlock-screen');
    assert.equal(focusCalls, 1);
    session.lock('manual');
    pm.emit('unlock-screen');
    assert.equal(focusCalls, 2, 'fokusira i kad je sef zaključan');
  });

  await step('Zaključan sef: handler ne čita podatke i ne poziva lock', () => {
    const fake = makeFakeVault({ unlocked: false, setting: true });
    const local = makePowerMonitor();
    registerSystemLock({ powerMonitor: local.powerMonitor, vault: fake.vault, focusWindow: () => undefined });
    local.emit('lock-screen');
    local.emit('suspend');
    assert.equal(fake.calls.read, 0, 'zaključan sef se ne čita');
    assert.equal(fake.calls.lock.length, 0);
  });

  await step('Greška pri čitanju postavke ne ruši aplikaciju i ne zaključava sef', () => {
    const fake = makeFakeVault({ unlocked: true, setting: true, throws: true });
    const local = makePowerMonitor();
    registerSystemLock({ powerMonitor: local.powerMonitor, vault: fake.vault, focusWindow: () => undefined });
    local.emit('lock-screen');
    local.emit('suspend');
    assert.equal(fake.calls.lock.length, 0);
  });

  await step('dispose uklanja slušatelje i događaji više ne djeluju', async () => {
    const fake = makeFakeVault({ unlocked: true, setting: true });
    const local = makePowerMonitor();
    const off = registerSystemLock({
      powerMonitor: local.powerMonitor,
      vault: fake.vault,
      focusWindow: () => undefined,
    });
    assert.equal(local.count('lock-screen'), 1);
    off();
    assert.equal(local.count('lock-screen'), 0);
    assert.equal(local.count('suspend'), 0);
    assert.equal(local.count('unlock-screen'), 0);
    local.emit('lock-screen');
    assert.equal(fake.calls.lock.length, 0);
    assert.equal(fake.calls.read, 0);
  });

  await step('index.ts registrira system-lock jednom (nema starog armSystemLock)', async () => {
    const src = await readFile('src/main/index.ts', 'utf8');
    assert.ok(src.includes("from './system-lock.js'"), 'index.ts uvozi system-lock');
    assert.ok(src.includes('registerSystemLock({ powerMonitor, vault, focusWindow:'), 'injektirani powerMonitor/vault');
    assert.equal((src.match(/registerSystemLock\(/g) ?? []).length, 1, 'registracija je točno jednom');
    assert.equal(src.includes('armSystemLock'), false, 'stari armSystemLock je uklonjen');
    assert.equal(src.includes("powerMonitor.on('lock-screen'"), false, 'listeneri nisu izravno u index.ts');
  });

  console.log('\nSvi N7 testovi prošli. ✔');
} catch (err) {
  console.error('\nN7 testovi nisu prošli:', err);
  process.exitCode = 1;
} finally {
  dispose?.();
  session.lock('quit');
  await rm(dir, { recursive: true, force: true });
}
