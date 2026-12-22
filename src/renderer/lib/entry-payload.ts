export interface EntryFormValues {
  title: string;
  url: string;
  username: string;
  password: string;
  notes: string;
  totpSecret: string;
  category: string;
  favorite: boolean;
}

export type EntryAddPayload = Omit<EntryFormValues, 'totpSecret'> & { totpSecret: string | null };
export type EntryUpdatePayload = Omit<EntryFormValues, 'password' | 'totpSecret'> & {
  password?: string;
  totpSecret?: string | null;
};

export interface EntryPayloadOptions {
  /**
   * True samo ako je korisnik stvarno promijenio TOTP polje (unos, QR uvoz ili brisanje).
   * Ako nije, `totpSecret` se pri uređivanju ne šalje i pohranjena tajna ostaje nepromijenjena.
   */
  totpTouched?: boolean;
}

/**
 * Sastavlja payload za entryAdd / entryUpdate iz vrijednosti obrasca.
 * Pri uređivanju postojećeg zapisa:
 *  - prazno polje lozinke znači "zadrži postojeću", pa se `password` ne šalje;
 *  - `totpSecret` se šalje samo ako je polje dirnuto (`totpTouched`), inače se ne šalje
 *    (štiti spremljenu tajnu i kad učitavanje zapisa ne uspije).
 */
export function buildEntryPayload(isEdit: false, values: EntryFormValues): EntryAddPayload;
export function buildEntryPayload(
  isEdit: true,
  values: EntryFormValues,
  opts?: EntryPayloadOptions,
): EntryUpdatePayload;
export function buildEntryPayload(
  isEdit: boolean,
  values: EntryFormValues,
  opts: EntryPayloadOptions = {},
): EntryAddPayload | EntryUpdatePayload {
  const payload: EntryAddPayload = {
    title: values.title.trim(),
    url: values.url,
    username: values.username,
    password: values.password,
    notes: values.notes,
    totpSecret: values.totpSecret.trim() || null,
    category: values.category,
    favorite: values.favorite,
  };
  if (!isEdit) return payload;
  const update: EntryUpdatePayload = { ...payload };
  if (values.password === '') delete update.password;
  if (opts.totpTouched !== true) delete update.totpSecret;
  return update;
}
