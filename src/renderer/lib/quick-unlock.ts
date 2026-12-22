/**
 * Pomoćne funkcije za "Brzo otključavanje" (N8/F2).
 *
 * Na Windowsu je to zaštita Windows računom (DPAPI preko Electron safeStorage)
 * BEZ Windows Hello ni biometrijske potvrde; na macOS-u je stvarna Touch ID
 * potvrda, a na ostalim platformama generički safeStorage bez potvrde.
 */
import type { I18nKey } from '../i18n.js';

export type QuickUnlockVariant = 'win' | 'mac' | 'other';

export function quickUnlockVariant(platform: string): QuickUnlockVariant {
  if (platform === 'win32') return 'win';
  if (platform === 'darwin') return 'mac';
  return 'other';
}

export const QUICK_UNLOCK_TITLE_KEY: Record<QuickUnlockVariant, I18nKey> = {
  win: 'quickUnlock.titleWin',
  mac: 'quickUnlock.titleMac',
  other: 'quickUnlock.titleOther',
};

export const QUICK_UNLOCK_DESC_KEY: Record<QuickUnlockVariant, I18nKey> = {
  win: 'quickUnlock.descWin',
  mac: 'quickUnlock.descMac',
  other: 'quickUnlock.descOther',
};

export function quickUnlockButtonKey(platform: string): I18nKey {
  return platform === 'darwin' ? 'quickUnlock.buttonMac' : 'quickUnlock.button';
}

/** Gumb na ekranu za otključavanje prikazuje se samo kad je korisnik značajku izričito omogućio. */
export function shouldShowQuickUnlock(info: { available: boolean; enabled: boolean } | null | undefined): boolean {
  return !!info && info.available && info.enabled;
}
