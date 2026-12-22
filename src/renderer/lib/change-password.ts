/**
 * Pomoćne funkcije za formu promjene master lozinke (N12).
 * Čiste funkcije bez DOM-a — testiraju se u Node testovima.
 */
import { evaluateMasterPassword } from '../../shared/password-policy.js';

export interface ChangePasswordFields {
  current: string;
  next: string;
  confirm: string;
}

export interface BackupDestinationsConfig {
  localFolder: string;
  githubOwner: string;
  githubRepo: string;
  webdavUrl: string;
}

/** Nova lozinka zadovoljava svih 5 obaveznih pravila (isti evaluator kao backend). */
export function isStrongNewPassword(password: string): boolean {
  const checks = evaluateMasterPassword(password);
  return checks.length && checks.lowercase && checks.uppercase && checks.digit && checks.special;
}

/** Potvrda je neprazna i identična novoj lozinci. */
export function confirmationMatches(next: string, confirm: string): boolean {
  return next.length > 0 && next === confirm;
}

/** Korisnik je počeo tipkati potvrdu koja se ne podudara s novom lozinkom. */
export function confirmationMismatch(fields: ChangePasswordFields): boolean {
  return fields.confirm.length > 0 && fields.next !== fields.confirm;
}

/** Gumb za promjenu je aktivan samo kad su sva pravila ispunjena, potvrda ista i trenutna neprazna. */
export function canSubmitChangePassword(fields: ChangePasswordFields): boolean {
  return (
    fields.current.length > 0 &&
    isStrongNewPassword(fields.next) &&
    confirmationMatches(fields.next, fields.confirm)
  );
}

/** Postoji li barem jedno konfigurirano backup odredište (lokalna mapa, GitHub, WebDAV). */
export function hasConfiguredBackupDestinations(config: BackupDestinationsConfig): boolean {
  return Boolean(
    config.localFolder.trim() ||
      (config.githubOwner.trim() && config.githubRepo.trim()) ||
      config.webdavUrl.trim(),
  );
}
