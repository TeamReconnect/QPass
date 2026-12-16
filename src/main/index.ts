/**
 * QPass — Electron main proces.
 * Autor: Reconnect Dev
 *
 * Sigurnosni model:
 *  - contextIsolation: true, nodeIntegration: false, sandbox: true
 *  - svaki IPC poziv validiran zod shemom prije izvršenja
 *  - lozinka se prima kao string samo jednom, pretvara u Uint8Array i nulira
 *  - DEK nikad ne napušta main proces
 */
import { app, BrowserWindow, clipboard, ClipboardItem, dialog, globalShortcut, ipcMain, powerMonitor, safeStorage, session, shell, systemPreferences } from 'electron';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { applyPortableMode, biometricsAllowed } from './portable.js';
import { VaultSession, VaultLockedError } from './vault/session.js';
import { addCategory, addEntry, deleteEntry, removeCategory, searchEntries, findByHostname, updateEntry } from './vault/entries.js';
import { EntryInputSchema } from './vault/entries.js';
import { vaultExists } from './vault/manager.js';
import type { VaultData } from './vault/types.js';
import { VaultSettingsSchema } from './vault/types.js';
import { generatePassword, DEFAULT_PASSWORD_OPTIONS } from './generator/password.js';
import { passwordToBytes, wipe } from './crypto/memory.js';
import { enableBiometric, hasBiometricStore, isBiometricAvailable, promptBiometric, readBiometricDek, disableBiometric } from './biometrics.js';
import { disableQuickUnlockIfPresent, resealQuickUnlockAfterRekey, type QuickUnlockStore } from './quick-unlock.js';
import { ClipboardGuard, buildSensitiveClipboardItems } from './clipboard-guard.js';
import { changePasswordErrorCode } from './change-password.js';
import { backupSend, configureBackup, getBackupStatus, initBackup, saveBackupSecret } from './sync.js';
import {
  AppDocArgs,
  AutoTypeConfigureArgs,
  BackupConfigureArgs,
  BackupSaveSecretArgs,
  BackupSendArgs,
  BridgeConfigureArgs,
  BridgeConfirmResponseArgs,
  IPC,
  VaultChangePasswordArgs,
  VaultCreateArgs,
  type AppDocKind,
  type AppDocLang,
  type AutoTypeShortcutInfo,
  type AutoTypeShortcutStatus,
  type IpcResult,
} from '../shared/ipc.js';
import { captureActiveWindow, runAutoType } from './autotype.js';
import type { ActiveWindowInfo } from './autotype-core.js';
import {
  AUTO_TYPE_PRESETS,
  AutoTypeConfigSchema,
  DEFAULT_AUTO_TYPE_CONFIG,
  loadAutoTypeConfig,
  saveAutoTypeConfig,
  type AutoTypeConfig,
} from './autotype-config.js';
import {
  clearBridgeApprovals,
  configureBridgePort,
  getBridgeInfo,
  resolveBridgeConfirmation,
  rotateBridgeToken,
  startBridge,
  stopBridge,
} from './bridge.js';

let portable = { enabled: false, dir: null as string | null };
const vault = new VaultSession();
/** Sadržajno svjesno brisanje međuspremnika (N6); timer ne dira sef. */
const clipboardGuard = new ClipboardGuard({
  backend: {
    writeText: (text) => clipboard.writeText(text),
    writeSensitive: (text) => clipboard.write([new ClipboardItem(buildSensitiveClipboardItems(text))]),
    readText: () => clipboard.readText(),
    clear: () => clipboard.clear(),
  },
});
// Zaključavanje (ručno, idle, sleep, quit): otkaži timer i briši kopirani sadržaj.
vault.on('locked', () => {
  void clipboardGuard.onVaultLock();
});

/**
 * Whitelist datoteka dokumentacije — jedini način da renderer dobije HELP/EULA.
 * Engleski je zadani (EULA.md / HELP.md), ostali jezici imaju sufiks.
 */
const APP_DOC_FILES: Record<AppDocKind, Record<AppDocLang, string>> = {
  help: {
    en: 'HELP.md',
    hr: 'HELP_HR.md',
    de: 'HELP_DE.md',
    fr: 'HELP_FR.md',
    it: 'HELP_IT.md',
  },
  eula: {
    en: 'EULA.md',
    hr: 'EULA_HR.md',
    de: 'EULA_DE.md',
    fr: 'EULA_FR.md',
    it: 'EULA_IT.md',
  },
};
let win: BrowserWindow | null = null;
let lastError: string | null = null;
let autoTypeConfig: AutoTypeConfig = { ...DEFAULT_AUTO_TYPE_CONFIG };
/** Prečac koji je registrirala ova aplikacija (null = nijedan). */
let registeredShortcut: string | null = null;
/** Ciljni prozor uhvaćen prije fokusiranja QPassa (za locked -> unlock -> resume). */
let pendingAutoTypeWindow: ActiveWindowInfo | null = null;

function rendererUrl(): string {
  return process.env['VITE_DEV_SERVER_URL'] ?? `file://${join(app.getAppPath(), 'dist', 'renderer', 'index.html')}`;
}

function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data };
}
function fail(err: unknown): IpcResult<never> {
  const msg = err instanceof Error ? err.message : String(err);
  lastError = msg;
  return { ok: false, error: msg };
}

function wrap<T>(fn: () => T | Promise<T>): Promise<IpcResult<T>> {
  return Promise.resolve()
    .then(fn)
    .then(ok)
    .catch((e) => fail(e));
}

/** Validira args zod shemom; baca na nepoznata polja. Greške vraća kao čitljive poruke. */
function parse<T extends z.ZodType>(schema: T, args: unknown): z.output<T> {
  try {
    return schema.parse(args);
  } catch (err) {
    if (err instanceof z.ZodError) {
      const messages = err.issues.map((issue) => issue.message).filter(Boolean);
      if (messages.length > 0) throw new Error(messages.join(' '));
    }
    throw err;
  }
}

function createWindow(): void {
  // Tamni nativni okvir: skriveni Windows izbornik + dark title bar overlay.
  // Renderer crta vlastitu traku visine 36 px, pa overlay koristi istu visinu.
  const DARK_BG = '#090d16';
  const darkTitleBar = process.platform === 'win32' || process.platform === 'linux';
  win = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 860,
    minHeight: 560,
    show: false,
    backgroundColor: DARK_BG,
    darkTheme: true,
    title: 'QPass',
    autoHideMenuBar: true,
    titleBarStyle: darkTitleBar ? 'hidden' : 'default',
    ...(darkTitleBar
      ? { titleBarOverlay: { color: DARK_BG, symbolColor: '#7d8fa6', height: 36 } }
      : {}),
    webPreferences: {
      preload: join(app.getAppPath(), 'dist', 'preload', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });
  win.once('ready-to-show', () => win?.show());
  vault.on('locked', (reason) => win?.webContents.send('vault:locked', reason));
  vault.on('unlocked', () => win?.webContents.send('vault:unlocked'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  void win.loadURL(rendererUrl());
}

// ---------- Zaključavanje na sleep/lock ----------
function armSystemLock(): void {
  const enabled = vault.isUnlocked ? vault.read((d) => d.settings.lockOnSystemSleep) : true;
  if (!enabled) return;
  powerMonitor.on('lock-screen', () => vault.lock('system'));
  powerMonitor.on('suspend', () => vault.lock('system'));
  powerMonitor.on('unlock-screen', () => win?.focus());
}

// ---------- Biometrija ----------
async function biometricUnlock(): Promise<boolean> {
  if (!biometricsAllowed()) return false;
  const dek = readBiometricDek(app.getPath('userData'));
  if (!dek) return false;
  if (!(await promptBiometric())) {
    wipe(dek);
    return false;
  }
  const filePath = vault.filePath;
  if (!filePath) {
    wipe(dek);
    return false;
  }
  try {
    await vault.unlockWithDek(filePath, dek);
    return true;
  } catch {
    return false;
  } finally {
    wipe(dek);
  }
}

// ---------- IPC registracija (svaki kanal validira zod) ----------
function registerIpc(): void {
  ipcMain.handle(IPC.vaultCreate, (_e, args) =>
    wrap(async () => {
      const a = parse(VaultCreateArgs, args);
      await vault.create(a.filePath, passwordToBytes(a.password));
      return { filePath: a.filePath };
    }),
  );

  ipcMain.handle(IPC.vaultUnlock, (_e, args) =>
    wrap(async () => {
      const a = parse(z.object({ filePath: z.string().min(1).max(4096), password: z.string().min(1).max(512) }).strict(), args);
      await vault.unlock(a.filePath, passwordToBytes(a.password));
      return { filePath: a.filePath };
    }),
  );

  ipcMain.handle(IPC.vaultLock, () => wrap(() => { vault.lock('manual'); return {}; }));

  ipcMain.handle(IPC.vaultState, () =>
    wrap(() => ({
      unlocked: vault.isUnlocked,
      filePath: vault.filePath,
      lastError,
    })),
  );

  ipcMain.handle(IPC.vaultExists, (_e, args) =>
    wrap(async () => {
      const a = parse(z.object({ filePath: z.string().min(1).max(4096) }).strict(), args);
      return { exists: await vaultExists(a.filePath) };
    }),
  );

  ipcMain.handle(IPC.vaultPickFile, () =>
    wrap(async () => {
      const res = await dialog.showOpenDialog(win!, {
        title: 'Odaberite QPass datoteku',
        filters: [{ name: 'QPass', extensions: ['qpass', 'qvault', 'recdat'] }],
        properties: ['openFile'],
      });
      return { filePath: res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0] };
    }),
  );

  ipcMain.handle(IPC.vaultPickSaveFile, () =>
    wrap(async () => {
      const res = await dialog.showSaveDialog(win!, {
        title: 'Kreiraj novi QPass sef',
        defaultPath: join(app.getPath('documents'), 'moj-sef.qpass'),
        filters: [{ name: 'QPass', extensions: ['qpass'] }],
      });
      return { filePath: res.canceled || !res.filePath ? null : res.filePath };
    }),
  );

  ipcMain.handle(IPC.vaultChangePassword, (_e, args) =>
    wrap(async () => {
      let a: z.output<typeof VaultChangePasswordArgs>;
      try {
        a = VaultChangePasswordArgs.parse(args);
      } catch (err) {
        throw new Error(changePasswordErrorCode(err));
      }
      try {
        await vault.changeMasterPassword(passwordToBytes(a.current), passwordToBytes(a.next));
      } catch (err) {
        throw new Error(changePasswordErrorCode(err));
      }
      // Sef je ponovno šifriran novim DEK-om: stari spremnik brzog otključavanja
      // više nije valjan. Ponovno zapečati novi DEK ili spremnik ukloni.
      const store: QuickUnlockStore = {
        hasContainer: () => hasBiometricStore(app.getPath('userData')),
        enable: (dek) => enableBiometric(app.getPath('userData'), dek),
        read: () => readBiometricDek(app.getPath('userData')),
        disable: () => disableBiometric(app.getPath('userData')),
      };
      const newDek = vault.peekDek();
      const quickUnlock = newDek
        ? resealQuickUnlockAfterRekey(store, newDek)
        : disableQuickUnlockIfPresent(store);
      return { quickUnlock };
    }),
  );

  ipcMain.handle(IPC.entryList, (_e, args) =>
    wrap(() => {
      const a = parse(z.object({ query: z.string().max(512).default(''), category: z.string().max(64).optional() }).strict(), args);
      const entries = vault.read((d) => searchEntries(d, a.query, a.category));
      return {
        entries: entries.map((e) => ({
          id: e.id, title: e.title, url: e.url, username: e.username,
          notes: e.notes, totpSecret: e.totpSecret, category: e.category, favorite: e.favorite,
          createdAt: e.createdAt, updatedAt: e.updatedAt,
        })),
        categories: [...vault.read((d) => d.categories)],
      };
    }),
  );

  ipcMain.handle(IPC.entryAdd, (_e, args) =>
    wrap(async () => {
      const a = parse(z.object({ entry: EntryInputSchema }).strict(), args);
      const entry = await vault.mutate((d) => addEntry(d, a.entry));
      return { id: entry.id };
    }),
  );

  ipcMain.handle(IPC.entryUpdate, (_e, args) =>
    wrap(async () => {
      const a = parse(z.object({ id: z.string().uuid(), patch: EntryInputSchema.partial() }).strict(), args);
      const entry = await vault.mutate((d) => updateEntry(d, a.id, a.patch));
      return { id: entry.id };
    }),
  );

  ipcMain.handle(IPC.entryDelete, (_e, args) =>
    wrap(async () => {
      const a = parse(z.object({ id: z.string().uuid() }).strict(), args);
      await vault.mutate((d) => deleteEntry(d, a.id));
      return {};
    }),
  );

  ipcMain.handle(IPC.categoryAdd, (_e, args) =>
    wrap(async () => {
      const a = parse(z.object({ name: z.string().trim().min(1).max(64) }).strict(), args);
      await vault.mutate((d) => addCategory(d, a.name));
      return {};
    }),
  );

  ipcMain.handle(IPC.categoryRemove, (_e, args) =>
    wrap(async () => {
      const a = parse(z.object({ name: z.string().min(1).max(64), fallback: z.string().max(64).optional() }).strict(), args);
      await vault.mutate((d) => removeCategory(d, a.name, a.fallback ?? 'Općenito'));
      return {};
    }),
  );

  ipcMain.handle(IPC.settingsUpdate, (_e, args) =>
    wrap(async () => {
      const a = parse(VaultSettingsSchema.partial().strict(), args);
      await vault.mutate((d) => Object.assign(d.settings, a));
      return { settings: vault.read((d) => d.settings) };
    }),
  );

  ipcMain.handle(IPC.clipboardCopy, (_e, args) =>
    wrap(async () => {
      const a = parse(z.object({ id: z.string().uuid(), field: z.enum(['password', 'username', 'totp']) }).strict(), args);
      const { value, seconds } = vault.read((d) => {
        const e = d.entries.find((x) => x.id === a.id);
        if (!e) throw new VaultLockedError();
        const v = a.field === 'password' ? e.password : a.field === 'username' ? e.username : (e.totpSecret ?? '');
        return { value: v, seconds: d.settings.clipboardClearSeconds };
      });
      return clipboardGuard.copy(value, seconds);
    }),
  );

  ipcMain.handle(IPC.clipboardClear, () => wrap(() => { clipboardGuard.clearManual(); return {}; }));

  ipcMain.handle(IPC.generatePassword, (_e, args) =>
    wrap(() => {
      const a = parse(z.object({
        length: z.number().int().min(8).max(256).default(24),
        lowercase: z.boolean().default(true),
        uppercase: z.boolean().default(true),
        digits: z.boolean().default(true),
        symbols: z.boolean().default(true),
        excludeAmbiguous: z.boolean().default(true),
      }).strict(), args ?? {});
      return { password: generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, ...a }) };
    }),
  );

  ipcMain.handle(IPC.biometricAvailable, () =>
    wrap(() => ({
      available: isBiometricAvailable(),
      enabled: vault.isUnlocked && readBiometricDek(app.getPath('userData')) !== null,
      portable: portable.enabled,
    })),
  );

  ipcMain.handle(IPC.biometricEnable, () =>
    wrap(() => {
      if (!vault.isUnlocked) throw new Error('Sef mora biti otključan.');
      const dek = vault.peekDek();
      if (!dek) throw new Error('Nema DEK-a.');
      const saved = enableBiometric(app.getPath('userData'), dek);
      return { enabled: saved };
    }),
  );

  ipcMain.handle(IPC.biometricDisable, () =>
    wrap(() => {
      disableBiometric(app.getPath('userData'));
      return { enabled: false };
    }),
  );

  ipcMain.handle(IPC.biometricUnlock, () => wrap(() => biometricUnlock()));

  // Ručni cloud backup — nema automatskog okidača; svaki prijenos dolazi
  // izričitim klikom korisnika kroz backup:send.
  ipcMain.handle(IPC.backupConfigure, (_e, args) =>
    wrap(() => configureBackup(parse(BackupConfigureArgs, args))),
  );

  ipcMain.handle(IPC.backupPickFolder, () =>
    wrap(async () => {
      const res = await dialog.showOpenDialog(win!, {
        title: 'Odaberite mapu za ručni cloud backup',
        properties: ['openDirectory', 'createDirectory'],
      });
      return { filePath: res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0] };
    }),
  );

  ipcMain.handle(IPC.backupSaveSecret, (_e, args) =>
    wrap(() => {
      const a = parse(BackupSaveSecretArgs, args);
      return saveBackupSecret(a.kind, a.value);
    }),
  );

  ipcMain.handle(IPC.backupStatus, () => wrap(() => getBackupStatus()));

  ipcMain.handle(IPC.backupSend, (_e, args) =>
    wrap(async () => {
      const a = parse(BackupSendArgs, args);
      const path = vault.filePath;
      if (!path) throw new Error('Sef nije otključan.');
      return backupSend(a.destination, path);
    }),
  );

  ipcMain.handle(IPC.autoTypeConfig, () => wrap(() => autoTypeShortcutInfo()));

  ipcMain.handle(IPC.autoTypeConfigure, (_e, args) =>
    wrap(() => {
      const a = AutoTypeConfigureArgs.parse(args);
      // Accelerator se validira istom shemom kao i spremljena konfiguracija.
      let patch: Partial<AutoTypeConfig>;
      try {
        patch = AutoTypeConfigSchema.partial().strict().parse(a);
      } catch (err) {
        if (err instanceof z.ZodError) throw new Error(err.issues[0]?.message ?? 'Neispravan prečac.');
        throw err;
      }
      const next: AutoTypeConfig = { ...autoTypeConfig, ...patch };
      saveAutoTypeConfig(app.getPath('userData'), next);
      const shortcutChanged = next.shortcut !== autoTypeConfig.shortcut;
      autoTypeConfig = next;
      if (shortcutChanged) registerAutoTypeShortcut();
      else notifyAutoTypeStatus();
      return autoTypeShortcutInfo();
    }),
  );

  ipcMain.handle(IPC.windowMinimize, () => wrap(() => { win?.minimize(); return {}; }));
  ipcMain.handle(IPC.windowClose, () => wrap(() => { win?.close(); return {}; }));

  ipcMain.handle(IPC.appInfo, () =>
    wrap(() => ({
      name: app.getName(),
      version: app.getVersion(),
      author: 'Reconnect Dev',
      platform: process.platform,
      portable: portable.enabled,
      biometricsAvailable: isBiometricAvailable(),
      biometricsEnabled: vault.isUnlocked && readBiometricDek(app.getPath('userData')) !== null,
    })),
  );

  ipcMain.handle(IPC.appDoc, (_e, args) =>
    wrap(async () => {
      const a = AppDocArgs.parse(args);
      const fileName = APP_DOC_FILES[a.kind][a.lang];
      const content = await readFile(join(app.getAppPath(), fileName), 'utf8');
      return { kind: a.kind, lang: a.lang, fileName, content };
    }),
  );

  // Token mosta je lokalni korisnički podatak (renderer je context-isolated).
  ipcMain.handle(IPC.bridgeInfo, () => wrap(() => getBridgeInfo()));

  ipcMain.handle(IPC.bridgeRotateToken, () =>
    wrap(async () => rotateBridgeToken(app.getPath('userData'))),
  );

  ipcMain.handle(IPC.bridgeConfigure, (_e, args) =>
    wrap(async () => {
      const a = parse(BridgeConfigureArgs, args);
      return configureBridgePort(vault, app.getPath('userData'), a.port);
    }),
  );

  ipcMain.handle(IPC.bridgeClearApprovals, () =>
    wrap(async () => clearBridgeApprovals(app.getPath('userData'))),
  );

  ipcMain.handle(IPC.bridgeConfirmResponse, (_e, args) =>
    wrap(() => {
      const a = parse(BridgeConfirmResponseArgs, args);
      resolveBridgeConfirmation(a.id, a.decision);
      return {};
    }),
  );
}

function updateEntrySafe(d: VaultData, id: string, patch: z.input<typeof EntryInputSchema>) {
  return updateEntry(d, id, patch);
}

// ---------- Auto-Type (Faza 4, konfigurabilni prečac) ----------
function autoTypeContext() {
  return {
    isUnlocked: vault.isUnlocked,
    focusWindow: () => win?.show(),
    unlock: async (password: Uint8Array) => {
      await vault.unlock(vault.filePath ?? '', password);
    },
    findByHostname,
    readEntries: <T>(fn: (data: Readonly<VaultData>) => T) => vault.read(fn),
    getVaultFilePath: () => vault.filePath,
    autoEnter: () => autoTypeConfig.autoEnter,
  };
}

/** Status prečaca prikazuje se u Postavkama (aktivan / zauzet / greška). */
function autoTypeShortcutInfo(): AutoTypeShortcutInfo {
  const accelerator = autoTypeConfig.shortcut;
  let status: AutoTypeShortcutStatus = 'taken';
  let message = `Prečac ${accelerator} je zauzet — odaberite drugu kombinaciju.`;
  try {
    if (registeredShortcut === accelerator && globalShortcut.isRegistered(accelerator)) {
      status = 'registered';
      message = `Prečac ${accelerator} je aktivan.`;
    }
  } catch (err) {
    status = 'error';
    message = err instanceof Error ? err.message : String(err);
  }
  return {
    ...autoTypeConfig,
    status,
    message,
    presets: [...AUTO_TYPE_PRESETS],
  };
}

function notifyAutoTypeStatus(): void {
  win?.webContents.send(IPC.autoTypeStatus, autoTypeShortcutInfo());
}

/** Registrira (ili ponovno registrira) globalni prečac iz postavki. */
function registerAutoTypeShortcut(): void {
  const accelerator = autoTypeConfig.shortcut;

  if (registeredShortcut && registeredShortcut !== accelerator) {
    if (globalShortcut.isRegistered(registeredShortcut)) globalShortcut.unregister(registeredShortcut);
    registeredShortcut = null;
  }
  if (registeredShortcut === accelerator && globalShortcut.isRegistered(accelerator)) {
    notifyAutoTypeStatus();
    return;
  }

  try {
    const registered = globalShortcut.register(accelerator, () => {
      void (async () => {
        // active-win mora očitati ciljani prozor PRIJE nego što fokusiramo QPass.
        const target = await captureActiveWindow();
        pendingAutoTypeWindow = target;
        if (!vault.isUnlocked) {
          // Zaključan sef: fokusiraj prozor i prikaži ekran za otključavanje;
          // nakon otključavanja renderer pokreće Auto-Type (autotype:resume).
          win?.show();
          win?.webContents.send('autotype:request');
          return;
        }
        await runAutoType(autoTypeContext(), target);
      })();
    });
    registeredShortcut = registered ? accelerator : null;
    if (!registered) {
      console.warn(`QPass: globalni prečac ${accelerator} nije registriran (već zauzet?).`);
    }
  } catch (err) {
    registeredShortcut = null;
    console.warn('QPass: registracija globalnog prečaca nije uspjela —', err);
  }
  notifyAutoTypeStatus();
}

function armAutoTypeResume(): void {
  ipcMain.on('autotype:resume', () => {
    if (!vault.isUnlocked) return;
    const target = pendingAutoTypeWindow;
    pendingAutoTypeWindow = null;
    void runAutoType(autoTypeContext(), target);
  });
}

// Portable preusmjeravanje MORA prije app.whenReady(): nakon ready Electron
// već kreira zadanu %APPDATA%/QPass mapu i ondje ostavlja tragove.
portable = applyPortableMode();

app.whenReady().then(() => {
  initBackup(app.getPath('userData'));
  autoTypeConfig = loadAutoTypeConfig(app.getPath('userData'));
  // Dopusti čitanje slike iz međuspremnika (Ctrl+V / Clipboard API) isključivo
  // glavnom prozoru QPassa; sve ostale dozvole su odbijene.
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(permission === 'clipboard-read' && wc === win?.webContents);
  });
  session.defaultSession.setPermissionCheckHandler(
    (wc, permission) => permission === 'clipboard-read' && wc === win?.webContents,
  );
  registerIpc();
  armAutoTypeResume();
  createWindow();
  armSystemLock();
  registerAutoTypeShortcut();
  // Lokalni most za browser ekstenziju (127.0.0.1, token-auth, potvrda po domeni). Ne blokira UI.
  void startBridge(vault, app.getPath('userData'), {
    onConfirmRequest: (req) => {
      win?.show();
      win?.focus();
      win?.webContents.send(IPC.bridgeConfirmRequest, req);
    },
    onConfirmCancel: (id) => {
      win?.webContents.send(IPC.bridgeConfirmCancel, id);
    },
  }).catch((err: unknown) => {
    console.warn('QPass: lokalni most nije pokrenut —', err instanceof Error ? err.message : err);
  });
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  vault.lock('quit');
  globalShortcut.unregisterAll();
  void stopBridge();
});

void safeStorage;
void systemPreferences;
void shell;
