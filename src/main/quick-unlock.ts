/**
 * Obrada spremnika za brzo otključavanje nakon promjene master lozinke (N12).
 *
 * Nakon rekey-a DEK se mijenja, pa stari spremnik (qpass-biometric.bin) više
 * nije valjan. Ako je brzo otključavanje uključeno, novi DEK se ponovno
 * zapečati; ako to ne uspije, spremnik se briše (nikad ne ostaje nevažeći).
 */
import { timingSafeEqual } from 'node:crypto';
import type { QuickUnlockRekeyResult } from '../shared/ipc.js';
import { wipe } from './crypto/memory.js';

export interface QuickUnlockStore {
  hasContainer(): boolean;
  enable(dek: Uint8Array): boolean;
  read(): Uint8Array | null;
  disable(): void;
}

function safeDisable(store: QuickUnlockStore): void {
  try {
    store.disable();
  } catch {
    /* Brisanje je najbolji napor; pozivatelj je već obaviješten ishodom 'disabled'. */
  }
}

export function resealQuickUnlockAfterRekey(
  store: QuickUnlockStore,
  newDek: Uint8Array,
): QuickUnlockRekeyResult {
  let present: boolean;
  try {
    present = store.hasContainer();
  } catch {
    safeDisable(store);
    return 'disabled';
  }
  if (!present) return 'not-enabled';

  let ok = false;
  try {
    ok = store.enable(newDek) === true;
  } catch {
    ok = false;
  }
  if (ok) {
    let readBack: Uint8Array | null = null;
    try {
      readBack = store.read();
      ok =
        readBack !== null &&
        readBack.byteLength === newDek.byteLength &&
        timingSafeEqual(readBack, newDek);
    } catch {
      ok = false;
    } finally {
      wipe(readBack);
    }
  }
  if (!ok) {
    safeDisable(store);
    return 'disabled';
  }
  return 'resealed';
}

/** Sigurnosna mreža: ako nema novog DEK-a, nevažeći spremnik se uklanja. */
export function disableQuickUnlockIfPresent(store: QuickUnlockStore): QuickUnlockRekeyResult {
  let present: boolean;
  try {
    present = store.hasContainer();
  } catch {
    present = true;
  }
  if (!present) return 'not-enabled';
  safeDisable(store);
  return 'disabled';
}
