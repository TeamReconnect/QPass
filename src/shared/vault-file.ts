/**
 * QPass — pravila naziva datoteke sefa.
 * Jedina podržana ekstenzija sefa je .qpass.
 */
export const VAULT_FILE_EXTENSION = '.qpass';

/** Poruka za datoteke s nepodržanim/nepoznatim formatom (npr. stare ekstenzije). */
export const UNSUPPORTED_VAULT_FORMAT_MESSAGE =
  'Format više nije podržan; preimenuj datoteku u .qpass ako je ovo QPass sef';

export function hasSupportedVaultExtension(filePath: string): boolean {
  return /\.qpass$/i.test(filePath);
}

export function assertSupportedVaultExtension(filePath: string): void {
  if (!hasSupportedVaultExtension(filePath)) {
    throw new Error(UNSUPPORTED_VAULT_FORMAT_MESSAGE);
  }
}
