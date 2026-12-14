/**
 * QPass — zajednički tipovi (shared/types.ts)
 *
 * Kanonsko mjesto za tipove koji se koriste i u main i u renderer procesu.
 * Izvorni izvori ostaju u `main/vault/types.ts` (zod sheme sefa) i
 * `renderer/types.ts` (UI-only tipovi) — ovdje se samo re-eksportiraju kako bi
 * renderer, preload i main imali jedinstvenu ulaznu točku za tipove.
 */
export {
  VaultEntrySchema,
  VaultSettingsSchema,
  VaultDataSchema,
  DEFAULT_CATEGORIES,
  createEmptyVaultData,
  // Zod-izvedeni tip zapisa iz aktivnog RECDAT sefa; zadržan je pod
  // aliased imenom jer je to kanonski tip pohranjenih zapisa.
  type VaultEntry as StoredVaultEntry,
  type VaultSettings,
  type VaultData,
} from '../main/vault/types.js';

export type { VaultEntryLite, View } from '../renderer/types.js';
