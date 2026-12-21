/**
 * QPass preload — strogi contextBridge.
 * sandbox: true, contextIsolation: true, nodeIntegration: false.
 * Izlaže samo tipizirani API; svaki kanal validira se ponovno u main procesu.
 */
import { contextBridge, ipcRenderer, webUtils } from 'electron';
import {
  IPC,
  type AppDoc,
  type AppDocKind,
  type AppDocLang,
  type AppInfo,
  type AppSettings,
  type AutoTypeShortcutInfo,
  type BackupDestination,
  type BackupSendRecord,
  type BackupStatus,
  type BridgeConfirmDecision,
  type BridgeConfirmRequest,
  type IpcResult,
  type SecuritySettings,
  type VaultChangePasswordResult,
  type VaultState,
} from '../shared/ipc.js';
import type { BridgeInfo } from '../main/bridge.js';
import type { UiLang } from '../shared/context-menu.js';

export interface QVaultApi {
  vaultCreate(filePath: string, password: string): Promise<IpcResult<{ filePath: string }>>;
  vaultUnlock(filePath: string, password: string): Promise<IpcResult<{ filePath: string }>>;
  vaultLock(): Promise<IpcResult<Record<string, never>>>;
  vaultState(): Promise<IpcResult<VaultState>>;
  vaultExists(filePath: string): Promise<IpcResult<{ exists: boolean }>>;
  vaultPickFile(): Promise<IpcResult<{ filePath: string | null }>>;
  vaultPickSaveFile(): Promise<IpcResult<{ filePath: string | null }>>;
  /** Pretvara drop-anu File u stazu bez izlaganja File.path rendereru. */
  pathForFile(file: File): string;
  vaultChangePassword(current: string, next: string): Promise<IpcResult<VaultChangePasswordResult>>;
  entryList(query?: string, category?: string): Promise<IpcResult<{ entries: unknown[]; categories: string[] }>>;
  /** Puni podaci zapisa (uključujući TOTP tajnu i lozinku) — samo za otvaranje editora. */
  entryGet(id: string): Promise<IpcResult<{ entry: unknown }>>;
  entryAdd(entry: Record<string, unknown>): Promise<IpcResult<{ id: string }>>;
  entryUpdate(id: string, patch: Record<string, unknown>): Promise<IpcResult<{ id: string }>>;
  entryDelete(id: string): Promise<IpcResult<Record<string, never>>>;
  categoryAdd(name: string): Promise<IpcResult<Record<string, never>>>;
  categoryRemove(name: string, fallback?: string): Promise<IpcResult<Record<string, never>>>;
  settingsGet(): Promise<IpcResult<{ settings: SecuritySettings }>>;
  settingsUpdate(settings: Partial<SecuritySettings>): Promise<IpcResult<{ settings: SecuritySettings }>>;
  clipboardCopy(id: string, field: 'password' | 'username'): Promise<IpcResult<{ clearedIn: number }>>;
  /** N16: kopiranje prikazane lozinke iz forme kroz clipboardGuard. */
  clipboardCopyText(text: string): Promise<IpcResult<{ clearedIn: number }>>;
  clipboardClear(): Promise<IpcResult<Record<string, never>>>;
  generatePassword(opts?: Record<string, unknown>): Promise<IpcResult<{ password: string }>>;
  biometricAvailable(): Promise<IpcResult<{ available: boolean; enabled: boolean; portable: boolean }>>;
  biometricEnable(): Promise<IpcResult<{ enabled: boolean }>>;
  biometricDisable(): Promise<IpcResult<{ enabled: boolean }>>;
  biometricUnlock(): Promise<IpcResult<boolean>>;
  backupConfigure(cfg: Record<string, unknown>): Promise<IpcResult<BackupStatus>>;
  backupPickFolder(): Promise<IpcResult<{ filePath: string | null }>>;
  backupSaveSecret(kind: 'github' | 'webdav', value: string): Promise<IpcResult<{ persisted: boolean }>>;
  backupStatus(): Promise<IpcResult<BackupStatus>>;
  /** Jedini okidač prijenosa — izričiti klik korisnika. */
  backupSend(destination: BackupDestination): Promise<IpcResult<BackupSendRecord>>;
  autotypeConfig(): Promise<IpcResult<AutoTypeShortcutInfo>>;
  autotypeConfigure(patch: { shortcut?: string; autoEnter?: boolean }): Promise<IpcResult<AutoTypeShortcutInfo>>;
  onAutoTypeStatus(cb: (info: AutoTypeShortcutInfo) => void): () => void;
  appSettingsGet(): Promise<IpcResult<{ settings: AppSettings }>>;
  appSettingsUpdate(settings: Partial<AppSettings>): Promise<IpcResult<{ settings: AppSettings }>>;
  windowMinimize(): Promise<void>;
  windowClose(): Promise<void>;
  /** N21: Escape skriva prozor u tray (renderer odlučuje kad je dopušteno). */
  windowHideToTray(): Promise<void>;
  /** N16: javlja main procesu aktivni jezik za kontekstni izbornik. */
  setLanguage(lang: UiLang): Promise<IpcResult<Record<string, never>>>;
  appInfo(): Promise<IpcResult<AppInfo>>;
  appDoc(kind: AppDocKind, lang: AppDocLang): Promise<IpcResult<AppDoc>>;
  bridgeInfo(): Promise<IpcResult<BridgeInfo>>;
  bridgeRotateToken(): Promise<IpcResult<BridgeInfo>>;
  bridgeConfigure(port: number | null): Promise<IpcResult<BridgeInfo>>;
  bridgeClearApprovals(): Promise<IpcResult<BridgeInfo>>;
  bridgeConfirmResponse(id: string, decision: BridgeConfirmDecision): Promise<IpcResult<Record<string, never>>>;
  onBridgeConfirmRequest(cb: (req: BridgeConfirmRequest) => void): () => void;
  onBridgeConfirmCancel(cb: (id: string) => void): () => void;
  onLocked(cb: (reason: string) => void): () => void;
  onUnlocked(cb: () => void): () => void;
  onAutoType(cb: () => void): () => void;
  onQuickPickShow(cb: (entries: { id: string; title: string; username: string }[]) => void): () => void;
  quickPickPicked(id: string): void;
}

function invoke<T>(channel: string, ...args: unknown[]): Promise<IpcResult<T>> {
  return ipcRenderer.invoke(channel, ...args) as Promise<IpcResult<T>>;
}

function subscribe(channel: string, cb: (...args: unknown[]) => void): () => void {
  const listener = (_e: unknown, ...args: unknown[]) => cb(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('qvault', {
  vaultCreate: (filePath: string, password: string) => invoke(IPC.vaultCreate, { filePath, password }),
  vaultUnlock: (filePath: string, password: string) => invoke(IPC.vaultUnlock, { filePath, password }),
  vaultLock: () => invoke(IPC.vaultLock),
  vaultState: () => invoke<VaultState>(IPC.vaultState),
  vaultExists: (filePath: string) => invoke<{ exists: boolean }>(IPC.vaultExists, { filePath }),
  vaultPickFile: () => invoke<{ filePath: string | null }>(IPC.vaultPickFile),
  vaultPickSaveFile: () => invoke<{ filePath: string | null }>(IPC.vaultPickSaveFile),
  pathForFile: (file: File) => webUtils.getPathForFile(file),
  vaultChangePassword: (current: string, next: string) => invoke(IPC.vaultChangePassword, { current, next }),
  entryList: (query = '', category?: string) => invoke(IPC.entryList, { query, category }),
  entryGet: (id: string) => invoke(IPC.entryGet, { id }),
  entryAdd: (entry: Record<string, unknown>) => invoke(IPC.entryAdd, { entry }),
  entryUpdate: (id: string, patch: Record<string, unknown>) => invoke(IPC.entryUpdate, { id, patch }),
  entryDelete: (id: string) => invoke(IPC.entryDelete, { id }),
  categoryAdd: (name: string) => invoke(IPC.categoryAdd, { name }),
  categoryRemove: (name: string, fallback?: string) => invoke(IPC.categoryRemove, { name, fallback }),
  settingsGet: () => invoke<{ settings: SecuritySettings }>(IPC.settingsGet),
  settingsUpdate: (settings: Partial<SecuritySettings>) =>
    invoke<{ settings: SecuritySettings }>(IPC.settingsUpdate, settings),
  clipboardCopy: (id: string, field: 'password' | 'username') => invoke(IPC.clipboardCopy, { id, field }),
  clipboardCopyText: (text: string) => invoke(IPC.clipboardCopyText, { text }),
  clipboardClear: () => invoke(IPC.clipboardClear),
  generatePassword: (opts: Record<string, unknown> = {}) => invoke(IPC.generatePassword, opts),
  biometricAvailable: () => invoke(IPC.biometricAvailable),
  biometricEnable: () => invoke(IPC.biometricEnable),
  biometricDisable: () => invoke(IPC.biometricDisable),
  biometricUnlock: () => invoke<boolean>(IPC.biometricUnlock),
  backupConfigure: (cfg: Record<string, unknown>) => invoke<BackupStatus>(IPC.backupConfigure, cfg),
  backupPickFolder: () => invoke<{ filePath: string | null }>(IPC.backupPickFolder),
  backupSaveSecret: (kind: 'github' | 'webdav', value: string) =>
    invoke<{ persisted: boolean }>(IPC.backupSaveSecret, { kind, value }),
  backupStatus: () => invoke<BackupStatus>(IPC.backupStatus),
  backupSend: (destination: BackupDestination) => invoke<BackupSendRecord>(IPC.backupSend, { destination }),
  autotypeConfig: () => invoke<AutoTypeShortcutInfo>(IPC.autoTypeConfig),
  autotypeConfigure: (patch: { shortcut?: string; autoEnter?: boolean }) =>
    invoke<AutoTypeShortcutInfo>(IPC.autoTypeConfigure, patch),
  onAutoTypeStatus: (cb: (info: AutoTypeShortcutInfo) => void) =>
    subscribe(IPC.autoTypeStatus, cb as (...args: unknown[]) => void),
  appSettingsGet: () => invoke<{ settings: AppSettings }>(IPC.appSettingsGet),
  appSettingsUpdate: (settings: Partial<AppSettings>) =>
    invoke<{ settings: AppSettings }>(IPC.appSettingsUpdate, settings),
  windowMinimize: () => {
    void ipcRenderer.invoke(IPC.windowMinimize);
    return Promise.resolve();
  },
  windowClose: () => {
    void ipcRenderer.invoke(IPC.windowClose);
    return Promise.resolve();
  },
  windowHideToTray: () => {
    void ipcRenderer.invoke(IPC.windowHideToTray);
    return Promise.resolve();
  },
  setLanguage: (lang: UiLang) => invoke(IPC.uiSetLanguage, { lang }),
  appInfo: () => invoke<AppInfo>(IPC.appInfo),
  appDoc: (kind: AppDocKind, lang: AppDocLang) => invoke<AppDoc>(IPC.appDoc, { kind, lang }),
  bridgeInfo: () => invoke<BridgeInfo>(IPC.bridgeInfo),
  bridgeRotateToken: () => invoke<BridgeInfo>(IPC.bridgeRotateToken),
  bridgeConfigure: (port: number | null) => invoke<BridgeInfo>(IPC.bridgeConfigure, { port }),
  bridgeClearApprovals: () => invoke<BridgeInfo>(IPC.bridgeClearApprovals),
  bridgeConfirmResponse: (id: string, decision: BridgeConfirmDecision) =>
    invoke<Record<string, never>>(IPC.bridgeConfirmResponse, { id, decision }),
  onBridgeConfirmRequest: (cb: (req: BridgeConfirmRequest) => void) =>
    subscribe(IPC.bridgeConfirmRequest, cb as (...args: unknown[]) => void),
  onBridgeConfirmCancel: (cb: (id: string) => void) =>
    subscribe(IPC.bridgeConfirmCancel, cb as (...args: unknown[]) => void),
  onLocked: (cb: (reason: string) => void) => subscribe('vault:locked', cb as (...args: unknown[]) => void),
  onUnlocked: (cb: () => void) => subscribe('vault:unlocked', cb as (...args: unknown[]) => void),
  onAutoType: (cb: () => void) => subscribe('autotype:request', cb as (...args: unknown[]) => void),
  onQuickPickShow: (cb: (entries: { id: string; title: string; username: string }[]) => void) =>
    subscribe('quickpick:show', cb as (...args: unknown[]) => void),
  quickPickPicked: (id: string) => {
    ipcRenderer.send('quickpick:picked', id);
  },
} satisfies QVaultApi);
