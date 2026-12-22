/**
 * Global Auto-Type (Faza 4) — po uzoru na KeePass.
 *
 * Globalni prečac (zadano Ctrl+Alt+A, promjenjiv u Postavkama):
 *  1. Prije fokusiranja QPass prozora očita se aktivni prozor (get-windows).
 *  2. Ako je sef zaključan -> main zapamti ciljni prozor (autotype-pending.ts,
 *     rok 60 s), fokusira QPass i nakon otključavanja (vault.on('unlocked'))
 *     skriva QPass u tray (bez zaključavanja sefa) i nastavlja unos u isti
 *     ciljni prozor.
 *  3. Uparivanje: hostname iz URL-a aktivnog prozora ili naslov zapisa vs.
 *     naslov prozora.
 *  4. Više podudaranja -> Quick-Picker (renderer) bira zapis; nijedno ->
 *     obavijest, bez tipkanja.
 *  5. Tipka se upisuje redoslijedom {USERNAME}{TAB}{PASSWORD}{ENTER} uz
 *     25 ms pauze između polja i 40 ms po znaku; završni Enter je opcionalan
 *     (zadano isključen).
 *  6. Prije svakog znaka te prije Tab/Enter provjerava se da je ciljni prozor
 *     još aktivan (id + PID vlasnika); kod promjene fokusa (uključujući QPass)
 *     unos se prekida bez Entera i korisnik dobiva notifikaciju.
 */
import * as libnut from '@nut-tree-fork/libnut-win32';
import koffi from 'koffi';
import { DEFAULT_AUTO_TYPE_SHORTCUT } from './autotype-config.js';
import {
  AUTO_TYPE_KEY_DELAY_MS,
  matchEntries,
  sameWindowIdentity,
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
  readEntries: <T>(fn: (data: Readonly<VaultData>) => T) => T;
  /** Postavka iz Postavki: automatski pritisni Enter nakon lozinke. */
  autoEnter: () => boolean;
}

/**
 * Očita naslov (i URL, ako dostupno) aktivnog prozora.
 * MORA se zvati prije nego što se QPass prozor fokusira — inače get-windows
 * vraća naslov QPassa i nijedan zapis se ne podudara.
 */
export async function captureActiveWindow(): Promise<ActiveWindowInfo | null> {
  try {
    const { activeWindow } = await import('get-windows');
    const w = await activeWindow();
    if (!w) return null;
    return {
      title: w.title ?? '',
      processName: w.owner?.name ?? '',
      processId: w.owner?.processId,
      id: w.id,
      url: 'url' in w ? w.url : undefined,
    };
  } catch {
    return null;
  }
}

// Windows SendInput s KEYEVENTF_UNICODE: libnut `typeString` koristi VkKeyScanA
// i ne može ispravno upisati ne-ASCII znakove (npr. č, ć, š, đ, ž).
const user32 = koffi.load('user32.dll');
const INPUT = koffi.struct('INPUT', {
  type: 'uint32',
  _pad: 'uint32',
  wVk: 'uint16',
  wScan: 'uint16',
  dwFlags: 'uint32',
  time: 'uint32',
  _pad2: 'uint32',
  dwExtraInfo: 'uintptr_t',
  _pad3: 'uint64',
});
type SendInputFn = (count: number, inputs: Record<string, unknown>[], size: number) => number;
const SendInput = user32.func('uint32 __stdcall SendInput(uint32 cInputs, INPUT *pInputs, int cbSize)') as unknown as SendInputFn;
const INPUT_SIZE = koffi.sizeof(INPUT);
const INPUT_KEYBOARD = 1;
const KEYEVENTF_UNICODE = 0x0004;
const KEYEVENTF_KEYUP = 0x0002;

function sendUnicodeChar(char: string): void {
  // Svi događaji za jedan znak idu u jednom SendInput pozivu: odvojeni
  // uzastopni pozivi s istim wScan kodom mogu ispustiti ili preurediti znakove.
  const inputs: Record<string, unknown>[] = [];
  for (let i = 0; i < char.length; i += 1) {
    // Surrogate parovi se šalju kao dva UTF-16 koda (svaki kao zaseban Unicode događaj).
    const wScan = char.charCodeAt(i);
    inputs.push({ type: INPUT_KEYBOARD, wVk: 0, wScan, dwFlags: KEYEVENTF_UNICODE, time: 0, dwExtraInfo: 0 });
    inputs.push({ type: INPUT_KEYBOARD, wVk: 0, wScan, dwFlags: KEYEVENTF_UNICODE | KEYEVENTF_KEYUP, time: 0, dwExtraInfo: 0 });
  }
  const sent = SendInput(inputs.length, inputs, INPUT_SIZE);
  if (sent !== inputs.length) throw new Error('Windows SendInput nije uspio upisati znak.');
}

const typist: AutoTypeTypist = {
  // typeCredentials poziva type() s jednim znakom (pauza i guard su u autotype-core).
  type: async (char) => {
    sendUnicodeChar(char);
  },
  press: async (key) => {
    libnut.keyTap(key === 'Tab' ? 'tab' : 'enter');
  },
};

export type AutoTypeAbortReason = 'focus-changed' | 'qpass-active' | 'no-match';

const AUTO_TYPE_ABORT_MESSAGES: Record<AutoTypeAbortReason, { title: string; body: string }> = {
  'focus-changed': {
    title: 'QPass — Auto-Type prekinut',
    body: 'Ciljni prozor više nije aktivan. Unos je zaustavljen bez pritiska na Enter.',
  },
  'qpass-active': {
    title: 'QPass — Auto-Type prekinut',
    body: 'Aktivan je QPass prozor umjesto ciljnog. Unos je zaustavljen bez pritiska na Enter.',
  },
  'no-match': {
    title: 'QPass — Auto-Type',
    body: 'Nijedan zapis ne odgovara aktivnom prozoru. Unos nije pokrenut.',
  },
};

/** Najbolji trud: obavijesti korisnika zašto Auto-Type nije pokrenut ili je prekinut. */
export async function notifyAutoTypeAborted(reason: AutoTypeAbortReason = 'focus-changed'): Promise<void> {
  try {
    const { Notification } = await import('electron');
    if (!Notification.isSupported()) return;
    const message = AUTO_TYPE_ABORT_MESSAGES[reason];
    new Notification({ title: message.title, body: message.body }).show();
  } catch {
    // Notifikacija ne smije srušiti main proces.
  }
}

export async function runAutoType(
  ctx: AutoTypeContext,
  capturedWindow?: ActiveWindowInfo | null,
): Promise<void> {
  // Ne fokusiramo QPass prije detekcije — ciljani prozor mora ostati aktivan.
  const win = capturedWindow ?? (await captureActiveWindow());
  if (!win) return;

  const matches = ctx.readEntries((d) => matchEntries(d.entries, win));
  if (matches.length === 0) {
    await notifyAutoTypeAborted('no-match');
    return;
  }

  const entry = matches.length === 1 ? matches[0]! : await pickQuickPicker(matches);
  if (!entry) return;

  // Kratka pauza da se fokus vrati na ciljani prozor nakon eventualnog Quick-Picker-a.
  await sleep(150);
  // Izmjereno: activeWindow() ~1 ms (medijan 1,01 ms, max 1,64 ms, 50 poziva),
  // pa je provjera prije svakog znaka jeftina (< 50 ms kriterij).
  const guard = async (): Promise<boolean> => {
    const current = await captureActiveWindow();
    return sameWindowIdentity(win, current);
  };
  const completed = await typeCredentials(
    entry,
    typist,
    ctx.autoEnter(),
    AUTO_TYPE_KEY_DELAY_MS,
    undefined,
    guard,
  );
  if (!completed) await notifyAutoTypeAborted('focus-changed');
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
