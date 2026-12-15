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

export type EntryPayload = Omit<EntryFormValues, 'totpSecret'> & { totpSecret: string | null };

/**
 * Sastavlja payload za entryAdd / entryUpdate iz vrijednosti obrasca.
 * Pri uređivanju postojećeg zapisa prazno polje lozinke znači "zadrži postojeću",
 * pa se `password` tada ne šalje.
 */
export function buildEntryPayload(isEdit: boolean, values: EntryFormValues): Omit<EntryPayload, 'password'> & { password?: string } {
  const payload: EntryPayload = {
    title: values.title.trim(),
    url: values.url,
    username: values.username,
    password: values.password,
    notes: values.notes,
    totpSecret: values.totpSecret.trim() || null,
    category: values.category,
    favorite: values.favorite,
  };
  if (isEdit && values.password === '') {
    const { password: _password, ...withoutPassword } = payload;
    return withoutPassword;
  }
  return payload;
}
