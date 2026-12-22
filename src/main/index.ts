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
import { app, BrowserWindow, clipboard, ClipboardItem, dialog, globalShortcut, ipcMain, Menu, nativeImage, Notification, powerMonitor, safeStorage, session, shell, systemPreferences, Tray, type NativeImage } from 'electron';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { applyPortableMode, biometricsAllowed } from './portable.js';
import { VaultSession, VaultLockedError } from './vault/session.js';
import { addCategory, addEntry, deleteEntry, getEntryForEditor, removeCategory, searchEntries, toEntryListItem, updateEntry } from './vault/entries.js';
import { EntryInputSchema } from './vault/entries.js';
import { vaultExists } from './vault/manager.js';
import type { VaultData } from './vault/types.js';
import { generatePassword, DEFAULT_PASSWORD_OPTIONS } from './generator/password.js';
import { passwordToBytes, wipe } from './crypto/memory.js';
import { enableBiometric, hasBiometricStore, isBiometricAvailable, promptBiometric, readBiometricDek, disableBiometric } from './biometrics.js';
import { disableQuickUnlockIfPresent, resealQuickUnlockAfterRekey, type QuickUnlockStore } from './quick-unlock.js';
import { ClipboardGuard, buildSensitiveClipboardItems } from './clipboard-guard.js';
import { changePasswordErrorCode } from './change-password.js';
import { getSecuritySettings, updateSecuritySettings } from './settings.js';
import { registerSystemLock } from './system-lock.js';
import { backupSend, configureBackup, getBackupStatus, initBackup, saveBackupSecret } from './sync.js';
import {
  AppDocArgs,
  AppSettingsGetArgs,
  AppSettingsUpdateArgs,
  AutoTypeConfigureArgs,
  BackupConfigureArgs,
  BackupSaveSecretArgs,
  BackupSendArgs,
  BridgeConfigureArgs,
  BridgeConfirmResponseArgs,
  ClipboardCopyArgs,
  ClipboardCopyTextArgs,
  EntryGetArgs,
  IPC,
  SetLanguageArgs,
  SettingsGetArgs,
  VaultChangePasswordArgs,
  VaultCreateArgs,
  WindowHideToTrayArgs,
  type AppSettings,
  type AutoTypeShortcutInfo,
  type AutoTypeShortcutStatus,
  type IpcResult,
} from '../shared/ipc.js';
import { captureActiveWindow, notifyAutoTypeAborted, runAutoType, type AutoTypeContext } from './autotype.js';
import { buildContextMenuTemplate, langFromLocale, type UiLang } from '../shared/context-menu.js';
import { TRAY_LABELS, TRAY_TOOLTIP, buildTrayMenuTemplate } from '../shared/tray.js';
import { resolveAppDocFile } from './app-doc.js';
import { AUTO_TYPE_REFOCUS_DELAY_MS, sameWindowIdentity, type ActiveWindowInfo } from './autotype-core.js';
import { AUTO_TYPE_PENDING_TIMEOUT_MS, createPendingAutoType } from './autotype-pending.js';
import { APP_SETTINGS_LABELS, DEFAULT_APP_SETTINGS, formatAppSettingsLabel } from '../shared/app-settings.js';
import { loadAppSettings, updateAppSettings } from './app-settings.js';
import { decideWindowAction, type WindowActionDecision, type WindowActionTrigger } from './window-behavior.js';
import { createAutoTypeShortcutRegistrar, type AutoTypeShortcutRegistrar, type ShortcutRegistrationResult } from './autotype-shortcut.js';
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
  clearPendingAutoType();
});

let win: BrowserWindow | null = null;
/** N17: tray referenca se čuva dok aplikacija radi (da ga GC ne ukloni). */
let tray: Tray | null = null;
let lastError: string | null = null;
/** N16: aktivni jezik kontekstnog izbornika (renderer javlja promjenu kroz ui:set-language). */
let uiLang: UiLang = 'hr';
let autoTypeConfig: AutoTypeConfig = { ...DEFAULT_AUTO_TYPE_CONFIG };
/** N21: postavke aplikacije izvan sefa (tray ponašanje) — dostupne i pri zaključanom sefu. */
let appSettings: AppSettings = { ...DEFAULT_APP_SETTINGS };
/** N21: prozor je skriven u tray (sprječava dvostruko zaključavanje pri ponovnom skrivanju). */
let hiddenToTray = false;
/** N21: tijekom izlaska (before-quit) close handler ne blokira zatvaranje prozora. */
let isQuitting = false;
/** N22: registracija globalnog prečaca kroz injektirani globalShortcut. */
let shortcutRegistrar: AutoTypeShortcutRegistrar | null = null;
/** N10: odgođeni Auto-Type — ciljni prozor uhvaćen prije fokusiranja QPassa. */
const pendingAutoType = createPendingAutoType();
let pendingAutoTypeTimer: NodeJS.Timeout | null = null;

function rendererUrl(): string {
  return process.env['VITE_DEV_SERVER_URL'] ?? `file://${join(app.getAppPath(), 'dist', 'renderer', 'index.html')}`;
}

/** N17: ikone su u assets/ (u dev i u pakiranoj app.asar). */
function assetPath(...parts: string[]): string {
  return join(app.getAppPath(), 'assets', ...parts);
}

function windowIconPath(): string {
  return process.platform === 'win32' ? assetPath('icon.ico') : assetPath('icons', '256.png');
}

function loadTrayIcon(): NativeImage {
  return nativeImage.createFromPath(process.platform === 'win32' ? assetPath('icon.ico') : assetPath('icons', '32.png'));
}

/** Sigurno slanje glavnom prozoru: tijekom izlaska/zatvaranja prozor može već biti uništen. */
function sendToRenderer(channel: string, ...args: unknown[]): void {
  if (!win || win.isDestroyed()) return;
  const contents = win.webContents;
  if (contents.isDestroyed()) return;
  contents.send(channel, ...args);
}

/** Prikazuje, vraća u prednji plan i fokusira glavni prozor (iz trayja ili prečacem). */
function showMainWindow(): void {
  if (!win || win.isDestroyed()) {
    createWindow();
    hiddenToTray = false;
    return;
  }
  if (win.isMinimized()) win.restore();
  win.setSkipTaskbar(false);
  win.show();
  win.focus();
  hiddenToTray = false;
}

/**
 * N21: skriva glavni prozor u tray (uklanja iz taskbara). Sef se zaključava
 * samo kad čista odluka to traži; već skriven prozor odluka ignorira pa nema
 * dvostrukog zaključavanja.
 */
function hideMainWindowToTray(decision: WindowActionDecision): void {
  if (decision.action !== 'hide') return;
  if (win && !win.isDestroyed()) {
    win.hide();
    win.setSkipTaskbar(true);
  }
  hiddenToTray = true;
  if (decision.lock) vault.lock('manual');
}

/** N21: jedinstvena odluka za minimize/escape/close/autotype-resume. */
function requestWindowAction(trigger: WindowActionTrigger): void {
  const decision = decideWindowAction(trigger, appSettings, { hidden: hiddenToTray });
  if (decision.action === 'ignore') return;
  if (decision.action === 'close') {
    win?.close();
    return;
  }
  hideMainWindowToTray(decision);
}

/** Osvježava izbornik trayja za trenutni jezik (5 jezika). */
function refreshTrayMenu(): void {
  if (!tray) return;
  const template = buildTrayMenuTemplate(TRAY_LABELS[uiLang], {
    open: () => showMainWindow(),
    lock: () => { vault.lock('manual'); },
    quit: () => { app.quit(); },
  });
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

/**
 * N17: tray ikona s izbornikom (Otvori QPass, Zaključaj sef, Izlaz).
 * N21: minimize, Escape i (opcionalno) X skrivaju prozor u tray; sam X
 * (bez uključene opcije) i dalje zatvara aplikaciju, a tray se uništava u before-quit.
 */
function createTray(): void {
  if (tray) return;
  tray = new Tray(loadTrayIcon());
  tray.setToolTip(TRAY_TOOLTIP);
  tray.on('click', () => showMainWindow());
  tray.on('double-click', () => showMainWindow());
  refreshTrayMenu();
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
    icon: windowIconPath(),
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
  hiddenToTray = false;
  // N21: minimize uvijek skriva u tray (uklanja iz taskbara). X zatvara aplikaciju,
  // osim kad je uključena opcija "Zatvaranje (X) skriva u tray". Skrivanje
  // zaključava sef samo ako je uključeno "Zaključaj sef pri skrivanju u tray"
  // i prozor nije već skriven (bez dvostrukog zaključavanja).
  win.on('minimize', () => {
    if (isQuitting) return;
    requestWindowAction('minimize');
  });
  win.on('close', (e) => {
    if (isQuitting) return;
    const decision = decideWindowAction('close', appSettings, { hidden: hiddenToTray });
    if (decision.action === 'close') return;
    e.preventDefault();
    hideMainWindowToTray(decision);
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // N16: Electron nema ugrađeni kontekstni izbornik. Prikazuje se samo za
  // tekstualna polja za unos (input, textarea); za sve ostalo ništa.
  // Maskirano polje lozinke nema cut/copy (Chromium ih blokira); prikazana
  // lozinka kopira se kroz clipboardGuard u rendereru (onCopy/onCut).
  win.webContents.on('context-menu', (_event, params) => {
    if (!win) return;
    const template = buildContextMenuTemplate(params, uiLang);
    if (template.length === 0) return;
    Menu.buildFromTemplate(template).popup({ window: win });
  });
  void win.loadURL(rendererUrl());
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
        filters: [{ name: 'QPass', extensions: ['qpass'] }],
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
      const entries = vault.read((d) => searchEntries(d, a.query, a.category).map(toEntryListItem));
      return {
        entries,
        categories: [...vault.read((d) => d.categories)],
      };
    }),
  );

  // TOTP tajna se čita samo na izričitu akciju (otvaranje editora), nikad kroz entry:list.
  ipcMain.handle(IPC.entryGet, (_e, args) =>
    wrap(() => {
      const a = parse(EntryGetArgs, args);
      return { entry: vault.read((d) => getEntryForEditor(d, a.id)) };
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

  ipcMain.handle(IPC.settingsGet, (_e, args) =>
    wrap(() => {
      parse(SettingsGetArgs, args ?? {});
      return { settings: getSecuritySettings(vault) };
    }),
  );

  ipcMain.handle(IPC.settingsUpdate, (_e, args) =>
    wrap(async () => {
      const settings = await updateSecuritySettings(vault, args);
      return { settings };
    }),
  );

  ipcMain.handle(IPC.clipboardCopy, (_e, args) =>
    wrap(async () => {
      const a = parse(ClipboardCopyArgs, args);
      const { value, seconds } = vault.read((d) => {
        const e = d.entries.find((x) => x.id === a.id);
        if (!e) throw new VaultLockedError();
        const v = a.field === 'password' ? e.password : e.username;
        return { value: v, seconds: d.settings.clipboardClearSeconds };
      });
      return clipboardGuard.copy(value, seconds);
    }),
  );

  ipcMain.handle(IPC.clipboardCopyText, (_e, args) =>
    wrap(async () => {
      const a = parse(ClipboardCopyTextArgs, args);
      const seconds = vault.read((d) => d.settings.clipboardClearSeconds);
      return clipboardGuard.copy(a.text, seconds);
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
      autoTypeConfig = next;
      // Registracija je idempotentna za isti prečac i provjerava zauzetost novog.
      if (patch.shortcut !== undefined) registerAutoTypeShortcut();
      else notifyAutoTypeStatus();
      return autoTypeShortcutInfo();
    }),
  );

  // N22: postavke aplikacije izvan sefa (tray ponašanje) — dostupne i pri zaključanom sefu.
  ipcMain.handle(IPC.appSettingsGet, (_e, args) =>
    wrap(() => {
      parse(AppSettingsGetArgs, args ?? {});
      return { settings: appSettings };
    }),
  );

  ipcMain.handle(IPC.appSettingsUpdate, (_e, args) =>
    wrap(() => {
      const a = parse(AppSettingsUpdateArgs, args);
      appSettings = updateAppSettings(app.getPath('userData'), a);
      return { settings: appSettings };
    }),
  );

  ipcMain.handle(IPC.windowMinimize, () => wrap(() => { requestWindowAction('minimize'); return {}; }));
  ipcMain.handle(IPC.windowHideToTray, (_e, args) =>
    wrap(() => {
      parse(WindowHideToTrayArgs, args ?? {});
      requestWindowAction('escape');
      return {};
    }),
  );
  ipcMain.handle(IPC.windowClose, () => wrap(() => { win?.close(); return {}; }));

  ipcMain.handle(IPC.uiSetLanguage, (_e, args) =>
    wrap(() => {
      const a = parse(SetLanguageArgs, args);
      uiLang = a.lang;
      refreshTrayMenu();
      return {};
    }),
  );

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
      // N18: whitelist i fallback (HELP/EULA postoje samo HR + EN; ostali jezici → engleski).
      const fileName = resolveAppDocFile(a.kind, a.lang);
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
function autoTypeContext(): AutoTypeContext {
  return {
    readEntries: <T>(fn: (data: Readonly<VaultData>) => T) => vault.read(fn),
    autoEnter: () => autoTypeConfig.autoEnter,
  };
}

/** Status prečaca prikazuje se u Postavkama (aktivan / zauzet / greška). */
function autoTypeShortcutInfo(): AutoTypeShortcutInfo {
  const accelerator = autoTypeConfig.shortcut;
  let status: AutoTypeShortcutStatus = 'taken';
  let message = formatAppSettingsLabel(uiLang, 'appSettings.shortcutTakenStatus', { shortcut: accelerator });
  try {
    if (getShortcutRegistrar().isRegistered(accelerator)) {
      status = 'registered';
      message = formatAppSettingsLabel(uiLang, 'appSettings.shortcutActive', { shortcut: accelerator });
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
  sendToRenderer(IPC.autoTypeStatus, autoTypeShortcutInfo());
}

/** N22: pri pokretanju, ako je prečac zauzet, korisnik dobiva obavijest (uz status u Postavkama). */
function notifyShortcutTaken(): void {
  try {
    if (!Notification.isSupported()) return;
    new Notification({
      title: APP_SETTINGS_LABELS[uiLang]['appSettings.notifyTitle'],
      body: APP_SETTINGS_LABELS[uiLang]['appSettings.shortcutTaken'],
    }).show();
  } catch {
    // Notifikacija ne smije srušiti main proces.
  }
}

function getShortcutRegistrar(): AutoTypeShortcutRegistrar {
  if (!shortcutRegistrar) shortcutRegistrar = createAutoTypeShortcutRegistrar(globalShortcut);
  return shortcutRegistrar;
}

/** Okidač globalnog Auto-Type prečaca. */
function onAutoTypeShortcut(): void {
  void (async () => {
    // active-win mora očitati ciljani prozor PRIJE nego što fokusiramo QPass.
    const target = await captureActiveWindow();
    if (!vault.isUnlocked) {
      // Zaključan sef: zapamti ciljni prozor (vrijedi 60 s) i fokusiraj QPass;
      // Auto-Type se nastavlja nakon otključavanja (vault.on('unlocked')).
      if (target) armPendingAutoType(target);
      showMainWindow();
      sendToRenderer('autotype:request');
      return;
    }
    await runAutoType(autoTypeContext(), target);
  })();
}

/** Registrira (ili ponovno registrira) globalni prečac iz postavki. */
function registerAutoTypeShortcut(options: { notifyOnTaken?: boolean } = {}): ShortcutRegistrationResult {
  const accelerator = autoTypeConfig.shortcut;
  const result = getShortcutRegistrar().register(accelerator, onAutoTypeShortcut);
  if (result.status === 'taken') {
    console.warn(`QPass: globalni prečac ${accelerator} nije registriran (već zauzet?).`);
    if (options.notifyOnTaken) notifyShortcutTaken();
  } else if (result.status === 'error') {
    console.warn('QPass: registracija globalnog prečaca nije uspjela —', result.error);
  }
  notifyAutoTypeStatus();
  return result;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Spremi ciljni prozor; timer briše referencu nakon isteka (take() ipak provjerava rok). */
function armPendingAutoType(target: ActiveWindowInfo): void {
  pendingAutoType.arm(target, Date.now());
  if (pendingAutoTypeTimer) clearTimeout(pendingAutoTypeTimer);
  pendingAutoTypeTimer = setTimeout(() => {
    pendingAutoTypeTimer = null;
    pendingAutoType.cancel();
  }, AUTO_TYPE_PENDING_TIMEOUT_MS);
  pendingAutoTypeTimer.unref?.();
}

/** Lock, quit ili zatvaranje prozora otkazuju odgođeni Auto-Type. */
function clearPendingAutoType(): void {
  if (pendingAutoTypeTimer) {
    clearTimeout(pendingAutoTypeTimer);
    pendingAutoTypeTimer = null;
  }
  pendingAutoType.cancel();
}

/**
 * N10: nakon otključavanja nastavi Auto-Type u isti ciljni prozor ako je zahtjev
 * još valjan (60 s, single-use). N21: QPass se skriva u tray (hide, ne minimize)
 * da fokus vrati ciljnom prozoru, ali resume NIKAD ne zaključava sef. Identitet
 * (id + PID) provjerava se prije tipkanja i prije svakog znaka. Ako aktivni
 * prozor nije ciljni (npr. još je aktivan QPass), unos se prekida, QPass se
 * vraća u prednji plan i korisnik dobiva notifikaciju.
 */
async function resumePendingAutoType(): Promise<void> {
  const target = pendingAutoType.take(Date.now());
  if (pendingAutoTypeTimer) {
    clearTimeout(pendingAutoTypeTimer);
    pendingAutoTypeTimer = null;
  }
  if (!target || !vault.isUnlocked) {
    return;
  }
  // N21: hide u tray bez zaključavanja sefa (odluka autotype-resume uvijek lock: false).
  hideMainWindowToTray(decideWindowAction('autotype-resume', appSettings));
  await sleep(AUTO_TYPE_REFOCUS_DELAY_MS);
  const current = await captureActiveWindow();
  if (!sameWindowIdentity(target, current)) {
    showMainWindow();
    await notifyAutoTypeAborted(current?.processId === process.pid ? 'qpass-active' : 'focus-changed');
    return;
  }
  await runAutoType(autoTypeContext(), target);
}

function registerAutoTypeResume(): void {
  vault.on('unlocked', () => {
    void resumePendingAutoType();
  });
}

// Portable preusmjeravanje MORA prije app.whenReady(): nakon ready Electron
// već kreira zadanu %APPDATA%/QPass mapu i ondje ostavlja tragove.
portable = applyPortableMode();
// N17: AUMID mora odgovarati electron-builder `appId` (com.reconnectdev.qpass).
// U dev-u bez njega Windows taskbar grupira prozor pod electron.exe i prikazuje
// Electronovu ikonu umjesto naše; s AUMID-om taskbar koristi ikonu prozora.
app.setAppUserModelId('com.reconnectdev.qpass');

app.whenReady().then(() => {
  initBackup(app.getPath('userData'));
  autoTypeConfig = loadAutoTypeConfig(app.getPath('userData'));
  appSettings = loadAppSettings(app.getPath('userData'));
  uiLang = langFromLocale(app.getLocale());
  // Dopusti čitanje slike iz međuspremnika (Ctrl+V / Clipboard API) isključivo
  // glavnom prozoru QPassa; sve ostale dozvole su odbijene.
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(permission === 'clipboard-read' && wc === win?.webContents);
  });
  session.defaultSession.setPermissionCheckHandler(
    (wc, permission) => permission === 'clipboard-read' && wc === win?.webContents,
  );
  registerIpc();
  registerAutoTypeResume();
  // Slušatelji se registriraju jednom (bez dupliciranja pri ponovnom stvaranju prozora).
  vault.on('locked', (reason) => sendToRenderer('vault:locked', reason));
  vault.on('unlocked', () => sendToRenderer('vault:unlocked'));
  createWindow();
  createTray();
  // Slušatelji se registriraju jednom; svaki događaj čita trenutnu postavku.
  registerSystemLock({ powerMonitor, vault, focusWindow: () => win?.focus() });
  // N22: ako je prečac pri pokretanju zauzet, korisnik dobiva obavijest + status u Postavkama.
  registerAutoTypeShortcut({ notifyOnTaken: true });
  // Lokalni most za browser ekstenziju (127.0.0.1, token-auth, potvrda po domeni). Ne blokira UI.
  void startBridge(vault, app.getPath('userData'), {
    onConfirmRequest: (req) => {
      showMainWindow();
      sendToRenderer(IPC.bridgeConfirmRequest, req);
    },
    onConfirmCancel: (id) => {
      sendToRenderer(IPC.bridgeConfirmCancel, id);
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
  isQuitting = true;
  clearPendingAutoType();
  vault.lock('quit');
  shortcutRegistrar?.dispose();
  globalShortcut.unregisterAll();
  void stopBridge();
  tray?.destroy();
  tray = null;
});

void safeStorage;
void systemPreferences;
void shell;
