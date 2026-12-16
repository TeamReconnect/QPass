/**
 * N6 — sadržajno svjesno čišćenje međuspremnika.
 *
 *  - čuva samo SHA-256 hash kopirane vrijednosti (nikad samu vrijednost)
 *  - timer briše međuspremnik samo ako je u njemu još uvijek kopirana vrijednost;
 *    tuđi sadržaj ostaje netaknut
 *  - timer ne ovisi o sefu (ne poziva vault.read/touch) i ne resetira idle auto-lock
 *  - ručno brisanje, zaključavanje sefa i novi copy otkazuju timer i nuliraju hash
 *  - na Windowsu kopirani unos dobiva formate za izuzeće od Win+V povijesti i
 *    slanja u oblak; ako pisanje tih formata ne uspije, fallback je clipboard.writeText
 *
 * Modul je čist (bez Electron importa) da bi bio testabilan u Node testovima.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

export const WINDOWS_EXCLUSION_FORMATS = {
  excludeFromMonitor: 'ExcludeClipboardContentFromMonitorProcessing',
  includeInHistory: 'CanIncludeInClipboardHistory',
  uploadToCloud: 'CanUploadToCloudClipboard',
} as const;

export const RAW_OS_CLIPBOARD_PREFIX = 'electron application/osclipboard;format="';

/** Electron 45 MIME ključ za sirovi OS format međuspremnika. */
export function rawOsClipboardFormat(format: string): string {
  return `${RAW_OS_CLIPBOARD_PREFIX}${format}"`;
}

/**
 * Sadržaj za Electron ClipboardItem: običan tekst + tri Windows formata koja
 * označavaju unos kao izuzet od povijesti (Win+V) i slanja u oblak.
 * Vrijednost je DWORD 0 (4 nula bajta); prazan Blob Electron odbacuje.
 */
export function buildSensitiveClipboardItems(text: string): Record<string, string | Blob> {
  const zeroDword = (): Blob => new Blob([new Uint8Array([0, 0, 0, 0])]);
  return {
    'text/plain': text,
    [rawOsClipboardFormat(WINDOWS_EXCLUSION_FORMATS.excludeFromMonitor)]: zeroDword(),
    [rawOsClipboardFormat(WINDOWS_EXCLUSION_FORMATS.includeInHistory)]: zeroDword(),
    [rawOsClipboardFormat(WINDOWS_EXCLUSION_FORMATS.uploadToCloud)]: zeroDword(),
  };
}

export interface ClipboardBackend {
  writeText(text: string): void | Promise<void>;
  /** Atomski upis teksta + Windows exclusion formata (samo na win32). */
  writeSensitive?(text: string): void | Promise<void>;
  readText(): string | Promise<string>;
  clear(): void;
}

export interface ClipboardTimer {
  unref?: () => void;
}

export interface ClipboardGuardDeps {
  backend: ClipboardBackend;
  platform?: NodeJS.Platform;
  setTimer?: (fn: () => void, ms: number) => ClipboardTimer;
  clearTimer?: (handle: ClipboardTimer) => void;
  hash?: (text: string) => Buffer;
}

function defaultHash(text: string): Buffer {
  return createHash('sha256').update(text, 'utf8').digest();
}

export class ClipboardGuard {
  #backend: ClipboardBackend;
  #platform: NodeJS.Platform;
  #setTimer: (fn: () => void, ms: number) => ClipboardTimer;
  #clearTimer: (handle: ClipboardTimer) => void;
  #hashText: (text: string) => Buffer;
  #timer: ClipboardTimer | null = null;
  #hash: Buffer | null = null;
  #generation = 0;

  constructor(deps: ClipboardGuardDeps) {
    this.#backend = deps.backend;
    this.#platform = deps.platform ?? process.platform;
    this.#setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.#clearTimer = deps.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
    this.#hashText = deps.hash ?? defaultHash;
  }

  /** True dok je hash kopirane vrijednosti u memoriji (za testove). */
  get hasRetainedHash(): boolean {
    return this.#hash !== null;
  }

  /**
   * Kopira vrijednost i zakazuje brisanje za clearSeconds. clearSeconds dolazi
   * iz pozivaoca (pročitan jednom u korisničkoj akciji), timer ne dira sef.
   */
  async copy(value: string, clearSeconds: number): Promise<{ clearedIn: number }> {
    this.#reset();
    const gen = this.#generation;
    await this.#write(value);
    if (gen !== this.#generation) {
      // Tijekom upisa je sef zaključan ili je kopiranje otkazano — ne ostavljaj tajnu.
      this.#backend.clear();
      return { clearedIn: clearSeconds };
    }
    this.#hash = this.#hashText(value);
    this.#arm(clearSeconds, gen);
    return { clearedIn: clearSeconds };
  }

  /** Ručno brisanje: otkazuje timer, nulira hash i briše međuspremnik. */
  clearManual(): void {
    this.#reset();
    this.#backend.clear();
  }

  /**
   * Zaključavanje sefa: otkazuje timer, nulira hash i briše međuspremnik samo
   * ako je u njemu još uvijek vrijednost koju je QPass kopirao.
   */
  async onVaultLock(): Promise<void> {
    if (this.#timer) {
      this.#clearTimer(this.#timer);
      this.#timer = null;
    }
    const gen = ++this.#generation;
    const hash = this.#hash;
    this.#hash = null;
    if (!hash) return;
    try {
      const current = await this.#readTextSafe();
      if (gen !== this.#generation) return;
      if (current !== null && this.#matches(hash, current)) this.#backend.clear();
    } finally {
      hash.fill(0);
    }
  }

  async #write(value: string): Promise<void> {
    if (this.#platform === 'win32' && this.#backend.writeSensitive) {
      try {
        await this.#backend.writeSensitive(value);
        return;
      } catch {
        // Fallback: nikad ne izgubi kopiju — upiši običan tekst.
      }
    }
    await this.#backend.writeText(value);
  }

  #arm(clearSeconds: number, gen: number): void {
    const timer = this.#setTimer(() => {
      void this.#onExpire(gen);
    }, clearSeconds * 1000);
    timer.unref?.();
    this.#timer = timer;
  }

  async #onExpire(gen: number): Promise<void> {
    if (gen !== this.#generation) return;
    this.#timer = null;
    const hash = this.#hash;
    this.#hash = null;
    if (!hash) return;
    try {
      const current = await this.#readTextSafe();
      if (gen !== this.#generation) return;
      if (current !== null && this.#matches(hash, current)) this.#backend.clear();
    } finally {
      hash.fill(0);
    }
  }

  async #readTextSafe(): Promise<string | null> {
    try {
      const text = await this.#backend.readText();
      return typeof text === 'string' ? text : null;
    } catch {
      return null;
    }
  }

  #matches(hash: Buffer, text: string): boolean {
    const current = this.#hashText(text);
    try {
      return current.length === hash.length && timingSafeEqual(current, hash);
    } finally {
      current.fill(0);
    }
  }

  #reset(): void {
    this.#generation++;
    if (this.#timer) {
      this.#clearTimer(this.#timer);
      this.#timer = null;
    }
    if (this.#hash) {
      this.#hash.fill(0);
      this.#hash = null;
    }
  }
}
