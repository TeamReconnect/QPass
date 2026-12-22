/**
 * N5 — sigurnosne postavke sefa: read-only dohvat i djelomično spremanje.
 *
 * Format sefa, shema i kriptografija se ne mijenjaju; polja su ista kao u
 * VaultSettingsSchema, ali se ovdje izričito vraćaju samo sigurnosne postavke
 * (bez zapisa, kategorija i ostalih podataka sefa).
 */
import type { VaultSession } from './vault/session.js';
import type { VaultSettings } from './vault/types.js';
import { SecuritySettingsSchema, SettingsUpdateArgs, type SecuritySettings } from '../shared/ipc.js';

/** Vraća isključivo sigurnosne postavke (auto-lock, clipboard, lock na sleep). */
export function toSecuritySettings(settings: Readonly<VaultSettings>): SecuritySettings {
  return SecuritySettingsSchema.parse({
    autoLockMinutes: settings.autoLockMinutes,
    clipboardClearSeconds: settings.clipboardClearSeconds,
    lockOnSystemSleep: settings.lockOnSystemSleep,
  });
}

/** Read-only dohvat — dok je sef zaključan baca VaultLockedError. */
export function getSecuritySettings(vault: VaultSession): SecuritySettings {
  return vault.read((d) => toSecuritySettings(d.settings));
}

/**
 * Djelomično spremanje: mijenja samo polja prisutna u patch-u, ostala ostaju
 * netaknuta. Vraća autoritativno stanje spremljeno u sef.
 */
export async function updateSecuritySettings(vault: VaultSession, patch: unknown): Promise<SecuritySettings> {
  const parsed = SettingsUpdateArgs.parse(patch);
  return vault.mutate((d) => {
    Object.assign(d.settings, parsed);
    return toSecuritySettings(d.settings);
  });
}
