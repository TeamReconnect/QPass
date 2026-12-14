/**
 * VaultSession — jedini vlasnik otključanog sefa u main procesu.
 *  - serijalizira sve izmjene (nema utrka pri spremanju)
 *  - automatsko zaključavanje nakon neaktivnosti
 *  - pri zaključavanju nulira DEK i otpušta reference na podatke
 *  - preuzima vlasništvo nad lozinkom (Uint8Array) i nulira je nakon upotrebe
 */
import { EventEmitter } from 'node:events';
import { timingSafeEqual } from 'node:crypto';
import { wipe } from '../crypto/memory.js';
import { unwrapDek } from '../crypto/keys.js';
import { createVault, rekeyVault, saveVault, unlockVault, unlockVaultWithDek, type UnlockedVault } from './manager.js';
import type { VaultData } from './types.js';

export type LockReason = 'manual' | 'idle' | 'system' | 'quit';

export class VaultLockedError extends Error {
  constructor() {
    super('Sef je zaključan.');
    this.name = 'VaultLockedError';
  }
}

export interface VaultSessionEvents {
  unlocked: [];
  locked: [reason: LockReason];
  saved: [];
}

export class VaultSession extends EventEmitter<VaultSessionEvents> {
  #vault: UnlockedVault | null = null;
  #idleTimer: NodeJS.Timeout | null = null;
  #queue: Promise<unknown> = Promise.resolve();

  get isUnlocked(): boolean {
    return this.#vault !== null;
  }

  get filePath(): string | null {
    return this.#vault?.filePath ?? null;
  }

  async create(filePath: string, password: Uint8Array): Promise<void> {
    try {
      this.lock('manual');
      this.#vault = await createVault(filePath, password);
      this.#armIdle();
      this.emit('unlocked');
    } finally {
      wipe(password);
    }
  }

  async unlock(filePath: string, password: Uint8Array): Promise<void> {
    try {
      this.lock('manual');
      this.#vault = await unlockVault(filePath, password);
      this.#armIdle();
      this.emit('unlocked');
    } finally {
      wipe(password);
    }
  }

  /**
   * Otključavanje s već izvedenim DEK-om (npr. biometrijski put).
   * DEK se NE nulira — vlasništvo prelazi na sesiju.
   */
  async unlockWithDek(filePath: string, dek: Uint8Array): Promise<void> {
    this.lock('manual');
    const v = await unlockVaultWithDek(filePath, dek);
    this.#vault = v;
    this.#armIdle();
    this.emit('unlocked');
  }

  /** Trenutni DEK (bez kopiranja) za biometrijsko spremanje; null ako je zaključano. */
  peekDek(): Uint8Array | null {
    return this.#vault?.dek ?? null;
  }

  lock(reason: LockReason = 'manual'): void {
    if (this.#idleTimer) clearTimeout(this.#idleTimer);
    this.#idleTimer = null;
    const v = this.#vault;
    if (!v) return;
    wipe(v.dek);
    v.data.entries.length = 0;
    v.data.categories.length = 0;
    this.#vault = null;
    this.emit('locked', reason);
  }

  /** Poziva se pri svakoj korisničkoj aktivnosti (UI/IPC) — resetira timer zaključavanja. */
  touch(): void {
    if (this.#vault) this.#armIdle();
  }

  read<T>(fn: (data: Readonly<VaultData>) => T): T {
    const v = this.#require();
    this.touch();
    return fn(v.data);
  }

  /** Atomična izmjena: radi na kopiji, sprema na disk, tek tada objavljuje novo stanje. */
  mutate<T>(fn: (draft: VaultData) => T): Promise<T> {
    return this.#enqueue(async () => {
      const v = this.#require();
      const prev = v.data;
      const draft = structuredClone(prev);
      const result = fn(draft);
      v.data = draft;
      try {
        await saveVault(v);
      } catch (err) {
        v.data = prev;
        throw err;
      }
      this.touch();
      this.emit('saved');
      return result;
    });
  }

  changeMasterPassword(current: Uint8Array, next: Uint8Array): Promise<void> {
    return this.#enqueue(async () => {
      try {
        const v = this.#require();
        const check = await unwrapDek(current, v.header.keys); // baca DecryptionError ako je kriva
        const same = check.byteLength === v.dek.byteLength && timingSafeEqual(check, v.dek);
        wipe(check);
        if (!same) throw new Error('Provjera trenutne lozinke nije uspjela.');
        await rekeyVault(v, next);
        this.emit('saved');
      } finally {
        wipe(current, next);
      }
    });
  }

  #enqueue<T>(job: () => Promise<T>): Promise<T> {
    const p = this.#queue.then(job);
    this.#queue = p.catch(() => undefined);
    return p;
  }

  #require(): UnlockedVault {
    if (!this.#vault) throw new VaultLockedError();
    return this.#vault;
  }

  #armIdle(): void {
    if (this.#idleTimer) clearTimeout(this.#idleTimer);
    const minutes = this.#vault?.data.settings.autoLockMinutes ?? 5;
    this.#idleTimer = setTimeout(() => this.lock('idle'), minutes * 60_000);
    this.#idleTimer.unref();
  }
}
