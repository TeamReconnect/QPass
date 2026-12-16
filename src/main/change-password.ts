/**
 * Mapiranje grešaka promjene master lozinke na stabilne kodove za UI (N12).
 * Kodovi nikad ne sadrže lozinku ni njezin sadržaj.
 */
import { z } from 'zod';
import { DecryptionError } from './crypto/aead.js';
import { MasterPasswordPolicyError } from './vault/manager.js';
import { VaultLockedError } from './vault/session.js';
import { CHANGE_PASSWORD_ERRORS, type ChangePasswordErrorCode } from '../shared/ipc.js';

export function changePasswordErrorCode(err: unknown): ChangePasswordErrorCode {
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    const path = issue?.path ?? [];
    if (path.includes('next')) {
      // Politika jakosti (custom) ili preduga lozinka (too_big); izostavljeno polje je neispravan zahtjev.
      return issue?.code === 'custom' || issue?.code === 'too_big'
        ? CHANGE_PASSWORD_ERRORS.weakNew
        : CHANGE_PASSWORD_ERRORS.failed;
    }
    if (path.includes('current')) return CHANGE_PASSWORD_ERRORS.invalidCurrent;
    return CHANGE_PASSWORD_ERRORS.failed;
  }
  if (err instanceof MasterPasswordPolicyError) return CHANGE_PASSWORD_ERRORS.weakNew;
  if (err instanceof VaultLockedError) return CHANGE_PASSWORD_ERRORS.locked;
  if (err instanceof DecryptionError) return CHANGE_PASSWORD_ERRORS.invalidCurrent;
  if (err instanceof Error && err.message === 'Provjera trenutne lozinke nije uspjela.') {
    return CHANGE_PASSWORD_ERRORS.invalidCurrent;
  }
  return CHANGE_PASSWORD_ERRORS.failed;
}
