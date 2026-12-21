/**
 * Čiste funkcije nad podacima sefa (CRUD, pretraživanje, kategorije).
 * Ne rade I/O — perzistenciju obavlja VaultSession.mutate().
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { VaultEntrySchema, type VaultData, type VaultEntry } from './types.js';

const MAX_HISTORY = 10;

export const EntryInputSchema = VaultEntrySchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  passwordHistory: true,
}).extend({
  totpSecret: z
    .string()
    .max(256)
    .nullable()
    .transform((s) => (s ? s.replace(/[\s-]/g, '').toUpperCase() : null))
    .pipe(VaultEntrySchema.shape.totpSecret),
});
export type EntryInput = z.input<typeof EntryInputSchema>;

export class EntryNotFoundError extends Error {
  constructor(id: string) {
    super(`Zapis ${id} ne postoji.`);
    this.name = 'EntryNotFoundError';
  }
}

/** Sažetak zapisa za entry:list — nikad ne sadrži tajne (npr. totpSecret). */
export interface EntryListItem {
  id: string;
  title: string;
  url: string;
  username: string;
  notes: string;
  hasTotp: boolean;
  category: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Podaci za editor (entry:get) — uključuje TOTP tajnu i spremljenu lozinku radi prikaza u formi, ali nikad povijest lozinki. */
export interface EntryEditorData extends EntryListItem {
  totpSecret: string | null;
  password: string;
}

export function toEntryListItem(e: VaultEntry): EntryListItem {
  return {
    id: e.id,
    title: e.title,
    url: e.url,
    username: e.username,
    notes: e.notes,
    hasTotp: e.totpSecret !== null,
    category: e.category,
    favorite: e.favorite,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

export function toEntryEditorData(e: VaultEntry): EntryEditorData {
  return { ...toEntryListItem(e), totpSecret: e.totpSecret, password: e.password };
}

/** Traži zapis po id-u za entry:get; baca EntryNotFoundError ako ne postoji. */
export function getEntryForEditor(data: Readonly<VaultData>, id: string): EntryEditorData {
  const entry = data.entries.find((e) => e.id === id);
  if (!entry) throw new EntryNotFoundError(id);
  return toEntryEditorData(entry);
}

function ensureCategory(data: VaultData, category: string): void {
  if (!data.categories.includes(category)) data.categories.push(category);
}

export function addEntry(data: VaultData, input: EntryInput): VaultEntry {
  const parsed = EntryInputSchema.parse(input);
  const now = new Date().toISOString();
  const entry: VaultEntry = { ...parsed, id: randomUUID(), createdAt: now, updatedAt: now, passwordHistory: [] };
  ensureCategory(data, entry.category);
  data.entries.push(entry);
  return entry;
}

export function updateEntry(data: VaultData, id: string, patch: Partial<EntryInput>): VaultEntry {
  const idx = data.entries.findIndex((e) => e.id === id);
  const current = data.entries[idx];
  if (idx < 0 || !current) throw new EntryNotFoundError(id);

  const { id: _i, createdAt: _c, updatedAt: _u, passwordHistory: _h, ...base } = current;
  const merged = EntryInputSchema.parse({ ...base, ...patch });
  const now = new Date().toISOString();

  const history =
    merged.password !== current.password && current.password.length > 0
      ? [{ password: current.password, changedAt: now }, ...current.passwordHistory].slice(0, MAX_HISTORY)
      : current.passwordHistory;

  const updated: VaultEntry = { ...current, ...merged, updatedAt: now, passwordHistory: history };
  ensureCategory(data, updated.category);
  data.entries[idx] = updated;
  return updated;
}

export function deleteEntry(data: VaultData, id: string): void {
  const idx = data.entries.findIndex((e) => e.id === id);
  if (idx < 0) throw new EntryNotFoundError(id);
  data.entries.splice(idx, 1);
}

export function searchEntries(data: Readonly<VaultData>, query: string, category?: string): VaultEntry[] {
  const q = query.trim().toLocaleLowerCase('hr');
  return data.entries
    .filter((e) => !category || e.category === category)
    .filter(
      (e) =>
        q.length === 0 ||
        [e.title, e.url, e.username, e.notes, e.category].some((f) => f.toLocaleLowerCase('hr').includes(q)),
    )
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title, 'hr'));
}

/** Pronalazi zapise za danu domenu (koristi browser ekstenzija u Fazi 4). */
export function findByHostname(data: Readonly<VaultData>, hostname: string): VaultEntry[] {
  const target = hostname.toLowerCase().replace(/^www\./, '');
  return data.entries.filter((e) => {
    try {
      const h = new URL(e.url.includes('://') ? e.url : `https://${e.url}`).hostname.toLowerCase().replace(/^www\./, '');
      return h === target || target.endsWith(`.${h}`);
    } catch {
      return false;
    }
  });
}

export function addCategory(data: VaultData, name: string): void {
  const n = z.string().trim().min(1).max(64).parse(name);
  ensureCategory(data, n);
}

export function removeCategory(data: VaultData, name: string, fallback = 'Općenito'): void {
  data.categories = data.categories.filter((c) => c !== name);
  ensureCategory(data, fallback);
  for (const e of data.entries) if (e.category === name) e.category = fallback;
}
