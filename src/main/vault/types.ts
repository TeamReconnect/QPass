import { z } from 'zod';

const iso = z.string().max(64);
const base32Secret = z
  .string()
  .max(256)
  .regex(/^[A-Z2-7]+=*$/, 'TOTP tajna mora biti Base32 (A–Z, 2–7).');

export const VaultEntrySchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().min(1).max(256),
    url: z.string().max(2048),
    username: z.string().max(512),
    password: z.string().max(4096),
    notes: z.string().max(65_536),
    totpSecret: base32Secret.nullable(),
    category: z.string().min(1).max(64),
    favorite: z.boolean(),
    createdAt: iso,
    updatedAt: iso,
    passwordHistory: z.array(z.object({ password: z.string().max(4096), changedAt: iso }).strict()).max(20),
  })
  .strict();

export const VaultSettingsSchema = z
  .object({
    autoLockMinutes: z.number().int().min(1).max(240),
    clipboardClearSeconds: z.number().int().min(10).max(120),
    lockOnSystemSleep: z.boolean(),
  })
  .strict();

export const VaultDataSchema = z
  .object({
    schema: z.literal(1),
    entries: z.array(VaultEntrySchema).max(100_000),
    categories: z.array(z.string().min(1).max(64)).max(256),
    settings: VaultSettingsSchema,
  })
  .strict();

export type VaultEntry = z.infer<typeof VaultEntrySchema>;
export type VaultSettings = z.infer<typeof VaultSettingsSchema>;
export type VaultData = z.infer<typeof VaultDataSchema>;

export const DEFAULT_CATEGORIES = ['Općenito', 'Posao', 'Financije', 'Društvene mreže', 'E-pošta', 'Razvoj'];

export function createEmptyVaultData(): VaultData {
  return {
    schema: 1,
    entries: [],
    categories: [...DEFAULT_CATEGORIES],
    settings: { autoLockMinutes: 5, clipboardClearSeconds: 20, lockOnSystemSleep: true },
  };
}
