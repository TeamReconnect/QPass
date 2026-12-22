/**
 * N7 — zaključavanje sefa pri mirovanju sustava / zaključavanju ekrana.
 *
 * Slušatelji se registriraju jednom pri pokretanju aplikacije, a svaki handler
 * u trenutku događaja čita trenutnu vrijednost postavke lockOnSystemSleep iz
 * otključanog sefa. Promjena postavke u Postavkama tako vrijedi odmah, bez
 * ponovne registracije i bez restarta aplikacije.
 *
 * Modul ne uvozi Electron — powerMonitor i sef se injektiraju (lakše testiranje).
 */
import type { VaultData } from './vault/types.js';

export type SystemLockReason = 'system';

export interface SystemLockVault {
  readonly isUnlocked: boolean;
  read<T>(fn: (data: Readonly<VaultData>) => T): T;
  lock(reason: SystemLockReason): void;
}

export type SystemLockEvent = 'lock-screen' | 'suspend' | 'unlock-screen';

export interface SystemLockPowerMonitor {
  on(event: SystemLockEvent, listener: () => void): unknown;
  removeListener(event: SystemLockEvent, listener: () => void): unknown;
}

export interface SystemLockDeps {
  powerMonitor: SystemLockPowerMonitor;
  vault: SystemLockVault;
  focusWindow: () => void;
}

/** Zadana vrijednost postavke lockOnSystemSleep u novom sefu. */
export const DEFAULT_LOCK_ON_SYSTEM_SLEEP = true;

/**
 * Registrira slušatelje jednom. Vraća funkciju koja uklanja iste slušatelje.
 *
 * - lock-screen / suspend → vault.lock('system') samo ako je sef otključan i
 *   trenutna postavka lockOnSystemSleep je true;
 * - unlock-screen → fokusira QPass prozor.
 */
export function registerSystemLock(deps: SystemLockDeps): () => void {
  const { powerMonitor, vault, focusWindow } = deps;

  const shouldLock = (): boolean => {
    if (!vault.isUnlocked) return false;
    try {
      return vault.read((d) => d.settings.lockOnSystemSleep) === true;
    } catch {
      return false;
    }
  };

  const onLockScreen = (): void => {
    if (shouldLock()) vault.lock('system');
  };
  const onSuspend = (): void => {
    if (shouldLock()) vault.lock('system');
  };
  const onUnlockScreen = (): void => {
    focusWindow();
  };

  powerMonitor.on('lock-screen', onLockScreen);
  powerMonitor.on('suspend', onSuspend);
  powerMonitor.on('unlock-screen', onUnlockScreen);

  return () => {
    powerMonitor.removeListener('lock-screen', onLockScreen);
    powerMonitor.removeListener('suspend', onSuspend);
    powerMonitor.removeListener('unlock-screen', onUnlockScreen);
  };
}
