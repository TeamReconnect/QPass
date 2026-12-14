/**
 * Global Auto-Type (Faza 4) — po uzoru na KeePass.
 *
 * Globalni prečac (zadano Ctrl+Alt+A, promjenjiv u Postavkama):
 *  1. Prije fokusiranja QPass prozora očita se aktivni prozor (active-win).
 *  2. Ako je sef zaključan -> fokusiraj prozor i čekaj otključavanje
 *     (main.ts -> 'autotype:resume' s već uhvaćenim ciljnim prozorom).
 *  3. Uparivanje: hostname iz URL-a aktivnog prozora (findByHostname) ili
 *     naslov zapisa vs. naslov prozora.
 *  4. Više podudaranja -> Quick-Picker (renderer) bira zapis.
 *  5. Tipka se upisuje redoslijedom {USERNAME}{TAB}{PASSWORD}{ENTER} uz
 *     25 ms pauze; završni Enter je opcionalan.
 */
import { keyboard, Key } from '@nut-tree-fork/nut-js';
import activeWin from 'active-win';
import { DEFAULT_AUTO_TYPE_SHORTCUT } from './autotype-config.js';
import {
  AUTO_TYPE_KEY_DELAY_MS,
  matchEntries,
  typeCredentials,
  type ActiveWindowInfo,
  type AutoTypeTypist,
} from './autotype-core.js';
import type { VaultEntry } from './vault/types.js';
import type { VaultData } from './vault/types.js';

export { AUTO_TYPE_KEY_DELAY_MS, matchEntries, hostnameFromUrl, titleMatches } from './autotype-core.js';

/** Zadani prečac (stara konstanta zadržana zbog kompatibilnosti). */
export const AUTO_TYPE_KEY = DEFAULT_AUTO_TYPE_SHORTCUT;

export interface AutoTypeContext {
  isUnlocked: boolean;
  focusWindow: () => void;
  unlock: (password: Uint8Array) => Promise<void>;
  findByHostname: (data: Readonly<VaultData>, hostname: string) => VaultEntry[];
  readEntries: <T>(fn: (data: Readonly<VaultData>) => T) => T;
  getVaultFilePath: () => string | null;
  /** Postavka iz Postavki: automatski pritisni Enter nakon lozinke. */
  autoEnter: () => boolean;
}

/**
 * Ulazna točka globalnog prečaca. Ako je sef zaključan, samo fokusira prozor
 * i javlja rendereru da prikaže ekran za otključavanje; Auto-Type se nastavlja
 * nakon otključavanja (main.ts -> 'autotype:resume').
 */
export async function registerAutoType(
  ctx: AutoTypeContext,
  capturedWindow?: ActiveWindowInfo | null,
): Promise<void> {
  ctx.focusWindow();
  if (!ctx.isUnlocked) return;
  await runAutoType(ctx, capturedWindow);
}

/**
 * Očita naslov (i URL, ako dostupno) aktivnog prozora.
 * MORA se zvati prije nego što se QPass prozor fokusira — inače active-win
 * vraća naslov QPassa i nijedan zapis se ne podudara.
 */
export async function captureActiveWindow(): Promise<ActiveWindowInfo | null> {
  try {
    const w = await activeWin();
    if (!w) return null;
    const owner = w.owner as { processName?: string; name?: string } | undefined;
    return {
      title: w.title ?? '',
      processName: owner?.processName ?? owner?.name ?? '',
      url: (w as { url?: string }).url,
    };
  } catch {
    return null;
  }
}

const typist: AutoTypeTypist = {
  type: async (text) => { await keyboard.type(text); },
  press: async (key) => {
    const code = key === 'Tab' ? Key.Tab : Key.Enter;
    await keyboard.pressKey(code);
    await keyboard.releaseKey(code);
  },
};

export async function runAutoType(
  ctx: AutoTypeContext,
  capturedWindow?: ActiveWindowInfo | null,
): Promise<void> {
  // Ne fokusiramo QPass prije detekcije — ciljani prozor mora ostati aktivan.
  const win = capturedWindow ?? (await captureActiveWindow());
  if (!win) return;

  const matches = ctx.readEntries((d) => matchEntries(d.entries, win));
  if (matches.length === 0) return;

  const entry = matches.length === 1 ? matches[0]! : await pickQuickPicker(matches);
  if (!entry) return;

  // Kratka pauza da se fokus vrati na ciljani prozor nakon eventualnog Quick-Picker-a.
  await sleep(150);
  await typeCredentials(entry, typist, ctx.autoEnter(), AUTO_TYPE_KEY_DELAY_MS);
}

/**
 * Pokazuje Quick-Picker prozor (renderer) i čeka izbor korisnika.
 * Vraća odabrani zapis ili null ako korisnik odustane.
 */
async function pickQuickPicker(matches: VaultEntry[]): Promise<VaultEntry | null> {
  const { BrowserWindow, ipcMain, app: electronApp } = await import('electron');
  const path = await import('node:path');
  const preload = path.join(electronApp.getAppPath(), 'dist', 'preload', 'preload.cjs');
  const page = path.join(electronApp.getAppPath(), 'dist', 'renderer', 'quickpick.html');

  const win = new BrowserWindow({
    width: 520,
    height: 420,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#0a0e14',
    webPreferences: {
      preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });
  // Isti obrambeni sloj kao u glavnom prozoru: nema novih prozora ni navigacije.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  void win.loadFile(page);
  win.webContents.once('did-finish-load', () => {
    win.webContents.send('quickpick:show', matches.map((m) => ({ id: m.id, title: m.title, username: m.username })));
  });
  const picked = await new Promise<VaultEntry | null>((resolve) => {
    let done = false;
    const finish = (v: VaultEntry | null) => {
      if (done) return;
      done = true;
      resolve(v);
      win.destroy();
    };
    ipcMain.once('quickpick:picked', (_e, id: string) => {
      finish(matches.find((m) => m.id === id) ?? null);
    });
    win.on('closed', () => finish(null));
  });
  return picked;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
