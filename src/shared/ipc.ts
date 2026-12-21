/**
 * QPass — zajedničke IPC sheme (zod) i nazivi kanala.
 * Svaki IPC poziv renderer->main validira se ovdje; renderer nikad ne šalje
 * nepoznate polja (strict sheme).
 */
import { z } from 'zod';
import { strongMasterPassword } from './password-policy.js';
import { UI_LANGS } from './context-menu.js';

export const IPC = {
  vaultCreate: 'vault:create',
  vaultUnlock: 'vault:unlock',
  vaultLock: 'vault:lock',
  vaultState: 'vault:state',
  vaultExists: 'vault:exists',
  vaultPickFile: 'vault:pick-file',
  vaultPickSaveFile: 'vault:pick-save-file',
  vaultChangePassword: 'vault:change-password',
  entryList: 'entry:list',
  entryGet: 'entry:get',
  entryAdd: 'entry:add',
  entryUpdate: 'entry:update',
  entryDelete: 'entry:delete',
  categoryAdd: 'category:add',
  categoryRemove: 'category:remove',
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  clipboardCopy: 'clipboard:copy',
  clipboardCopyText: 'clipboard:copy-text',
  clipboardClear: 'clipboard:clear',
  generatePassword: 'generator:password',
  biometricAvailable: 'biometric:available',
  biometricEnable: 'biometric:enable',
  biometricDisable: 'biometric:disable',
  biometricUnlock: 'biometric:unlock',
  backupConfigure: 'backup:configure',
  backupPickFolder: 'backup:pick-folder',
  backupSaveSecret: 'backup:save-secret',
  backupStatus: 'backup:status',
  backupSend: 'backup:send',
  autoTypeConfig: 'autotype:config',
  autoTypeConfigure: 'autotype:configure',
  autoTypeStatus: 'autotype:status',
  appSettingsGet: 'app-settings:get',
  appSettingsUpdate: 'app-settings:update',
  windowMinimize: 'window:minimize',
  windowClose: 'window:close',
  windowHideToTray: 'window:hide-to-tray',
  uiSetLanguage: 'ui:set-language',
  appInfo: 'app:info',
  appDoc: 'app:doc',
  bridgeInfo: 'bridge:info',
  bridgeRotateToken: 'bridge:rotate-token',
  bridgeConfigure: 'bridge:configure',
  bridgeClearApprovals: 'bridge:clear-approvals',
  bridgeConfirmRequest: 'bridge:confirm-request',
  bridgeConfirmCancel: 'bridge:confirm-cancel',
  bridgeConfirmResponse: 'bridge:confirm-response',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];

/** Za otključavanje vrijedi samo duljina — povijesni sefovi mogu imati stariju lozinku. */
const password = z.string().min(1).max(512);

export const VaultCreateArgs = z
  .object({ filePath: z.string().min(1).max(4096), password: strongMasterPassword })
  .strict();
export const VaultUnlockArgs = z.object({ filePath: z.string().min(1).max(4096), password }).strict();
export const VaultChangePasswordArgs = z
  .object({ current: password, next: strongMasterPassword })
  .strict();

/** Most za browser ekstenziju: konfiguracija fiksnog porta (null = slučajan port). */
export const BridgeConfigureArgs = z
  .object({ port: z.number().int().min(1024).max(65535).nullable() })
  .strict();

export const BRIDGE_CONFIRM_DECISIONS = ['allow-once', 'allow-always', 'deny'] as const;
export type BridgeConfirmDecision = (typeof BRIDGE_CONFIRM_DECISIONS)[number];

export const BridgeConfirmResponseArgs = z
  .object({
    id: z.string().min(1).max(128),
    decision: z.enum(BRIDGE_CONFIRM_DECISIONS),
  })
  .strict();

export interface BridgeConfirmEntry {
  id: string;
  title: string;
  username: string;
}

export interface BridgeConfirmRequest {
  id: string;
  hostname: string;
  entries: BridgeConfirmEntry[];
}

/** Ishod obrade spremnika za brzo otključavanje nakon uspješnog rekey-a (N12). */
export type QuickUnlockRekeyResult = 'not-enabled' | 'resealed' | 'disabled';

export interface VaultChangePasswordResult {
  quickUnlock: QuickUnlockRekeyResult;
}

/** Stabilni kodovi grešaka za promjenu lozinke — nikad ne sadrže lozinku. */
export const CHANGE_PASSWORD_ERRORS = {
  invalidCurrent: 'CHANGE_PASSWORD_INVALID_CURRENT',
  weakNew: 'CHANGE_PASSWORD_WEAK_NEW',
  locked: 'CHANGE_PASSWORD_LOCKED',
  failed: 'CHANGE_PASSWORD_FAILED',
} as const;
export type ChangePasswordErrorCode =
  (typeof CHANGE_PASSWORD_ERRORS)[keyof typeof CHANGE_PASSWORD_ERRORS];

export const EntryInputArgs = z
  .object({
    title: z.string().min(1).max(256),
    url: z.string().max(2048),
    username: z.string().max(512),
    password: z.string().max(4096),
    notes: z.string().max(65_536),
    totpSecret: z.string().max(256).nullable(),
    category: z.string().min(1).max(64),
    favorite: z.boolean(),
  })
  .strict();

export const EntryAddArgs = z.object({ entry: EntryInputArgs }).strict();
export const EntryUpdateArgs = z.object({ id: z.string().uuid(), patch: EntryInputArgs.partial() }).strict();
export const EntryDeleteArgs = z.object({ id: z.string().uuid() }).strict();
export const EntryListArgs = z
  .object({ query: z.string().max(512).default(''), category: z.string().max(64).optional() })
  .strict();
export const EntryGetArgs = z.object({ id: z.string().uuid() }).strict();

export const CategoryAddArgs = z.object({ name: z.string().trim().min(1).max(64) }).strict();
export const CategoryRemoveArgs = z.object({ name: z.string().min(1).max(64), fallback: z.string().max(64).optional() }).strict();

/** Sigurnosne postavke sefa — jedina polja koja vraća settings:get i mijenja settings:update. */
export const SecuritySettingsSchema = z
  .object({
    autoLockMinutes: z.number().int().min(1).max(240),
    clipboardClearSeconds: z.number().int().min(10).max(120),
    lockOnSystemSleep: z.boolean(),
  })
  .strict();
export type SecuritySettings = z.infer<typeof SecuritySettingsSchema>;

/** N21/N22: postavke aplikacije izvan sefa (userData/app-settings.json). */
export const AppSettingsSchema = z
  .object({
    closeToTray: z.boolean(),
    lockOnHideToTray: z.boolean(),
  })
  .strict();
export type AppSettings = z.infer<typeof AppSettingsSchema>;
export const AppSettingsGetArgs = z.object({}).strict();
export const AppSettingsUpdateArgs = AppSettingsSchema.partial().strict();
export const WindowHideToTrayArgs = z.object({}).strict();

/** settings:get ne prima polja (strict: nepoznata polja su greška). */
export const SettingsGetArgs = z.object({}).strict();
export const SettingsUpdateArgs = SecuritySettingsSchema.partial().strict();

export const ClipboardCopyArgs = z.object({ id: z.string().uuid(), field: z.enum(['password', 'username']) }).strict();
/** N16: kopiranje proizvoljnog teksta iz forme (prikazana lozinka) kroz clipboardGuard. */
export const ClipboardCopyTextArgs = z.object({ text: z.string().min(1).max(4096) }).strict();
/** N16: jezik kontekstnog izbornika u main procesu (5 jezika aplikacije). */
export const SetLanguageArgs = z.object({ lang: z.enum(UI_LANGS) }).strict();

export const GeneratePasswordArgs = z
  .object({
    length: z.number().int().min(8).max(256).default(24),
    lowercase: z.boolean().default(true),
    uppercase: z.boolean().default(true),
    digits: z.boolean().default(true),
    symbols: z.boolean().default(true),
    excludeAmbiguous: z.boolean().default(true),
  })
  .strict();

/** Ručni cloud backup — stroge zod sheme; tajne se nikad ne vraćaju rendereru. */
const githubName = z.string().trim().regex(/^[A-Za-z0-9._-]{1,100}$/, 'Neispravan GitHub identifikator.');
const repoFilePath = z
  .string()
  .trim()
  .min(1)
  .max(1024)
  .refine((p) => !p.startsWith('/') && !p.split('/').includes('..') && !p.includes('\\'), {
    message: 'Putanja datoteke mora biti relativna unutar repozitorija.',
  });
/** WebDAV URL mora koristiti https://; poruka je zajednička za IPC validaciju i slanje. */
export const WEBDAV_URL_ERROR = 'WebDAV URL mora koristiti https:// (http:// nije dopušten).';
export function isHttpsWebdavUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}
const httpsUrl = z
  .string()
  .trim()
  .url()
  .max(4096)
  .refine(isHttpsWebdavUrl, { message: WEBDAV_URL_ERROR });

export const BackupConfigureArgs = z
  .object({
    localFolder: z.string().trim().max(4096).optional(),
    githubOwner: githubName.optional(),
    githubRepo: githubName.optional(),
    githubPath: repoFilePath.optional(),
    webdavUrl: httpsUrl.optional(),
    webdavUser: z.string().trim().max(512).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.githubOwner && !v.githubRepo) {
      ctx.addIssue({ code: 'custom', path: ['githubRepo'], message: 'Navedite repozitorij.' });
    }
    if ((v.githubOwner || v.githubRepo || v.githubPath) && !(v.githubOwner && v.githubRepo && v.githubPath)) {
      ctx.addIssue({ code: 'custom', path: ['githubOwner'], message: 'Za GitHub je potrebno Owner, Repo i putanja datoteke.' });
    }
    if (v.webdavUser && !v.webdavUrl) {
      ctx.addIssue({ code: 'custom', path: ['webdavUrl'], message: 'Navedite WebDAV URL.' });
    }
  });

export const BackupSaveSecretArgs = z
  .object({
    kind: z.enum(['github', 'webdav']),
    value: z.string().min(1).max(4096),
  })
  .strict();

export const BackupSendArgs = z.object({ destination: z.enum(['local', 'github', 'webdav']) }).strict();

export type BackupDestination = z.output<typeof BackupSendArgs>['destination'];

export interface BackupSendRecord {
  destination: BackupDestination;
  at: string;
  ok: boolean;
  message: string;
  target: string | null;
}

export interface BackupStatus {
  portable: boolean;
  secretsEncryptionAvailable: boolean;
  /** Tajne se nikad ne šalju rendereru — samo oznaka jesu li spremljene. */
  secrets: Record<'github' | 'webdav', boolean>;
  config: {
    localFolder: string;
    githubOwner: string;
    githubRepo: string;
    githubPath: string;
    webdavUrl: string;
    webdavUser: string;
  };
  lastSend: BackupSendRecord | null;
  lastSends: Partial<Record<BackupDestination, BackupSendRecord>>;
}

/** Global Auto-Type — samo ne tajne korisničke postavke. */
export const AutoTypeConfigureArgs = z
  .object({
    shortcut: z.string().min(3).max(64).optional(),
    autoEnter: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.shortcut !== undefined || v.autoEnter !== undefined, {
    message: 'Nema postavki za promjenu.',
  });

export type AutoTypeShortcutStatus = 'registered' | 'taken' | 'error';

export interface AutoTypeShortcutInfo {
  shortcut: string;
  autoEnter: boolean;
  status: AutoTypeShortcutStatus;
  message: string;
  presets: string[];
}

export interface AppInfo {
  name: string;
  version: string;
  author: string;
  platform: string;
  portable: boolean;
  biometricsAvailable: boolean;
  biometricsEnabled: boolean;
}

/** Dokumentacija (HELP / EULA) koju renderer učitava na aktivnom jeziku. */
export const APP_DOC_LANGS = ['en', 'hr', 'de', 'fr', 'it'] as const;
export type AppDocLang = (typeof APP_DOC_LANGS)[number];
export type AppDocKind = 'help' | 'eula';

export const AppDocArgs = z
  .object({
    kind: z.enum(['help', 'eula']),
    lang: z.enum(APP_DOC_LANGS),
  })
  .strict();

export interface AppDoc {
  kind: AppDocKind;
  lang: AppDocLang;
  fileName: string;
  content: string;
}

export interface VaultState {
  unlocked: boolean;
  filePath: string | null;
  lastError: string | null;
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string };
