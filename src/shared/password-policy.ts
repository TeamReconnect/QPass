/**
 * QPass — zajednička politika jake Master lozinke.
 *
 * Jedan izvor istine za backend (zod + vault sloj) i renderer (kontrolna lista).
 * Svih 5 uvjeta je obavezno; @zxcvbn-ts/i entropy procjena je samo dodatna
 * informacija i nikad ne može zamijeniti ova pravila.
 */
import { z } from 'zod';

export const MASTER_PASSWORD_MIN_LENGTH = 12;
export const MASTER_PASSWORD_MAX_LENGTH = 512;
/** Dopušteni specijalni znakovi za Master lozinku. */
export const MASTER_SPECIAL_CHARS = '?=*!@#$%^&()-_+[]{}|;:,.<>/~';

const specialChars = new Set<string>(MASTER_SPECIAL_CHARS);

export interface MasterPasswordChecks {
  length: boolean;
  lowercase: boolean;
  uppercase: boolean;
  digit: boolean;
  special: boolean;
}

export const MASTER_PASSWORD_RULES: ReadonlyArray<{ key: keyof MasterPasswordChecks; label: string }> = [
  { key: 'length', label: `Najmanje ${MASTER_PASSWORD_MIN_LENGTH} znakova` },
  { key: 'lowercase', label: 'Malo slovo (a–z)' },
  { key: 'uppercase', label: 'Veliko slovo (A–Z)' },
  { key: 'digit', label: 'Broj (0–9)' },
  { key: 'special', label: 'Specijalni znak (npr. ? = * ! @ #)' },
];

/** Provjerava svih 5 obaveznih uvjeta bez otkrivanja sadržaja lozinke. */
export function evaluateMasterPassword(password: string): MasterPasswordChecks {
  let lowercase = false;
  let uppercase = false;
  let digit = false;
  let special = false;
  for (const ch of password) {
    if (ch >= 'a' && ch <= 'z') lowercase = true;
    else if (ch >= 'A' && ch <= 'Z') uppercase = true;
    else if (ch >= '0' && ch <= '9') digit = true;
    else if (specialChars.has(ch)) special = true;
  }
  return {
    length: password.length >= MASTER_PASSWORD_MIN_LENGTH,
    lowercase,
    uppercase,
    digit,
    special,
  };
}

export function allMasterPasswordRulesMet(password: string): boolean {
  return Object.values(evaluateMasterPassword(password)).every(Boolean);
}

/** Jasna poruka na hrvatskom ko navodi samo neispunjene uvjete; null = lozinka je jaka. */
export function masterPasswordPolicyMessage(password: string): string | null {
  const checks = evaluateMasterPassword(password);
  const failed = MASTER_PASSWORD_RULES.filter((rule) => !checks[rule.key]).map((rule) => rule.label);
  if (failed.length === 0) return null;
  return `Master lozinka mora ispunjavati sva pravila: ${failed.join(', ')}.`;
}

/** Zod shema za kreiranje/rotaciju Master lozinke — odbija svaku slabu lozinku. */
export const strongMasterPassword = z
  .string()
  .max(MASTER_PASSWORD_MAX_LENGTH, 'Master lozinka je preduga (najviše 512 znakova).')
  .superRefine((value, ctx) => {
    const message = masterPasswordPolicyMessage(value);
    if (message) ctx.addIssue({ code: 'custom', message });
  });
