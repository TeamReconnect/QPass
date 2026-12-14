/**
 * QPass — vault sloj: jedinstvena ulazna točka (vault/index.ts)
 *
 * Atomsko zapisivanje (`tmp → fsync → rename` + `.bak`), CRUD nad zapisima,
 * sesija i binarni RECDAT format.
 *
 * Moduli:
 *   - `manager.ts`   → kreiranje/otključavanje/spremanje/rekey + APP_SIGNATURE
 *   - `session.ts`   → VaultSession (vlasništvo nad DEK-om, auto-lock)
 *   - `entries.ts`   → CRUD zapisa i kategorija
 *   - `fs-atomic.ts` → atomsko zapisivanje na disk
 *   - `types.ts`     → zod sheme i tipovi podataka sefa
 *   - `format.ts`    → binarni RECDAT format
 */
export {
  APP_SIGNATURE,
  saveVault,
  vaultExists,
  createVault,
  unlockVault,
  unlockVaultWithDek,
  rekeyVault,
  MasterPasswordPolicyError,
  type UnlockedVault,
} from './manager.js';

export { VaultSession, VaultLockedError, type LockReason, type VaultSessionEvents } from './session.js';

export {
  EntryInputSchema,
  EntryNotFoundError,
  addEntry,
  updateEntry,
  deleteEntry,
  searchEntries,
  findByHostname,
  addCategory,
  removeCategory,
  type EntryInput,
} from './entries.js';

export { writeFileAtomic } from './fs-atomic.js';

export {
  VaultEntrySchema,
  VaultSettingsSchema,
  VaultDataSchema,
  DEFAULT_CATEGORIES,
  createEmptyVaultData,
  type VaultEntry,
  type VaultSettings,
  type VaultData,
} from './types.js';

export {
  buildPrefix,
  decodeFile,
  encodeFile,
  VaultFormatError,
  VaultHeaderSchema,
  type VaultHeader,
} from './format.js';
