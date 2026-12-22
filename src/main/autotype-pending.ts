/**
 * N10 — odgođeni Auto-Type: prečac pritisnut dok je sef zaključan.
 *
 * Čista logika bez Electrona i native modula (lako testiranje). Drži samo
 * ciljni prozor uhvaćen prije fokusiranja QPassa i trenutak isteka.
 *
 * Pravila:
 *  - zahtjev vrijedi AUTO_TYPE_PENDING_TIMEOUT_MS (60 s) od pritiska prečaca;
 *  - single-use: take() uvijek čisti stanje, i kad je zahtjev istekao;
 *  - novi prečac zamjenjuje prethodni cilj i produžuje rok;
 *  - lock/quit/zatvaranje prozora zove cancel().
 */
import type { ActiveWindowInfo } from './autotype-core.js';

/** Rok u kojem se čeka otključavanje nakon pritiska prečaca (ms). */
export const AUTO_TYPE_PENDING_TIMEOUT_MS = 60_000;

export interface PendingAutoType {
  /** Spremi ciljni prozor; novi prečac zamjenjuje prethodni i produžuje rok. */
  arm(target: ActiveWindowInfo, now: number): void;
  /** Vraća ciljni prozor ako zahtjev nije istekao; uvijek čisti stanje (single-use). */
  take(now: number): ActiveWindowInfo | null;
  /** Otkaži zahtjev (lock, quit, zatvaranje prozora). */
  cancel(): void;
  /** Je li zahtjev još valjan u trenutku `now` (istekli zahtjev se čisti). */
  isPending(now: number): boolean;
}

interface PendingEntry {
  target: ActiveWindowInfo;
  expiresAt: number;
}

export function createPendingAutoType(timeoutMs: number = AUTO_TYPE_PENDING_TIMEOUT_MS): PendingAutoType {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error('Timeout odgođenog Auto-Typea mora biti pozitivan broj milisekundi.');
  }
  let entry: PendingEntry | null = null;

  // Valjan je samo dok je now < expiresAt; istekli zahtjev se odmah odbacuje.
  const validEntry = (now: number): PendingEntry | null => {
    if (!entry) return null;
    if (now >= entry.expiresAt) {
      entry = null;
      return null;
    }
    return entry;
  };

  return {
    arm(target, now) {
      entry = { target, expiresAt: now + timeoutMs };
    },
    take(now) {
      const current = validEntry(now);
      entry = null;
      return current ? current.target : null;
    },
    cancel() {
      entry = null;
    },
    isPending(now) {
      return validEntry(now) !== null;
    },
  };
}
