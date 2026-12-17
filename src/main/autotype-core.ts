/**
 * QPass — čista logika Global Auto-Typea (bez Electrona i native modula).
 *
 * Ovaj modul namjerno nema nikakvih runtime ovisnosti kako bi se mogao
 * testirati izvan Electron procesa. `autotype.ts` koristi ga za detekciju
 * aktivnog prozora i za tipkanje, ali sam ne sadrži poslovnu logiku.
 */
import type { VaultEntry } from './vault/types.js';

export interface ActiveWindowInfo {
  title: string;
  processName: string;
  /** Identitet prozora (HWND na Windowsu) — za provjeru fokusa tijekom tipkanja. */
  id?: number;
  /** PID vlasničkog procesa — za provjeru fokusa tijekom tipkanja. */
  processId?: number;
  url?: string;
}

/** Pauza između tipki (u ms) — dovoljna da ciljana aplikacija ne izgubi unos. */
export const AUTO_TYPE_KEY_DELAY_MS = 25;

/**
 * Kašnjenje po znaku pri tipkanju (ms). Može se promijeniti parametrom
 * `typeTextCharByChar` / `typeCredentials`.
 */
export const AUTO_TYPE_CHAR_DELAY_MS = 40;

/**
 * Pauza nakon minimiziranja QPassa (nakon otključavanja) da OS vrati fokus
 * ciljnom prozoru prije provjere identiteta (ms).
 */
export const AUTO_TYPE_REFOCUS_DELAY_MS = 250;

/**
 * Provjera da je ciljni prozor još uvijek aktivan.
 * Uspoređuje isključivo identitet prozora (id + PID vlasnika); naslov se
 * namjerno ignorira jer se mijenja tijekom tipkanja (npr. Notepad "*").
 */
export function sameWindowIdentity(
  target: Pick<ActiveWindowInfo, 'id' | 'processId'> | null | undefined,
  current: Pick<ActiveWindowInfo, 'id' | 'processId'> | null | undefined,
): boolean {
  if (!target || !current) return false;
  if (typeof target.id !== 'number' || typeof current.id !== 'number') return false;
  if (typeof target.processId !== 'number' || typeof current.processId !== 'number') return false;
  return target.id === current.id && target.processId === current.processId;
}

/** Normalizira URL/DNS naziv na hostname bez "www." poddomene. */
export function hostnameFromUrl(value: string): string | null {
  try {
    const u = new URL(value.includes('://') ? value : `https://${value}`);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    return host.length > 0 ? host : null;
  } catch {
    return null;
  }
}

/**
 * Usporedba naslova zapisa i naslova aktivnog prozora.
 * Dodatno se prepoznaje hostname iz URL-a zapisa ako se pojavljuje u naslovu
 * prozora (npr. "Example — GitHub" ili "github.com prijava").
 */
export function titleMatches(
  entry: Pick<VaultEntry, 'title' | 'url'>,
  windowTitle: string,
): boolean {
  const t = windowTitle.trim().toLowerCase();
  if (t.length === 0) return false;

  const title = entry.title.trim().toLowerCase();
  if (title.length > 0 && (t.includes(title) || title.includes(t))) return true;

  const host = entry.url ? hostnameFromUrl(entry.url) : null;
  return host !== null && t.includes(host);
}

/**
 * Pronalazak zapisa za aktivni prozor: prioritet ima domena iz URL-a,
 * zatim naslov prozora. `active-win` na nekim platformama ne vraća URL,
 * pa je naslov primarni izvor detekcije.
 */
export function matchEntries(
  entries: readonly VaultEntry[],
  win: ActiveWindowInfo,
): VaultEntry[] {
  const host = win.url ? hostnameFromUrl(win.url) : null;
  if (host) {
    const hostMatches = entries.filter((e) => {
      const h = e.url ? hostnameFromUrl(e.url) : null;
      return h !== null && (h === host || host.endsWith(`.${h}`));
    });
    if (hostMatches.length > 0) return hostMatches;
  }
  return entries.filter((e) => titleMatches(e, win.title));
}

/** Minimalno sučelje tipkovnice — u produkciji ga isporučuje libnut (tipke) + SendInput (znakovi). */
export interface AutoTypeTypist {
  type(text: string): Promise<void>;
  press(key: 'Tab' | 'Enter'): Promise<void>;
}

export type SleepFn = (ms: number) => Promise<void>;

/** Guard koji se poziva prije svakog znaka/akcije; false prekida tipkanje. */
export type ShouldContinueFn = () => boolean | Promise<boolean>;

const defaultSleep: SleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Tipka tekst znak po znak (Unicode kodne točke) uz pauzu prije svakog znaka.
 * `typeChar` dobiva jedan znak (uključujući č/ć/š/đ/ž i surrogate parove).
 * Ako `shouldContinue` vrati false, tipkanje se odmah prekida i vraća false.
 */
export async function typeTextCharByChar(
  text: string,
  typeChar: (char: string) => void | Promise<void>,
  delayMs = AUTO_TYPE_CHAR_DELAY_MS,
  sleep: SleepFn = defaultSleep,
  shouldContinue?: ShouldContinueFn,
): Promise<boolean> {
  for (const char of Array.from(text)) {
    if (shouldContinue && !(await shouldContinue())) return false;
    await sleep(delayMs);
    await typeChar(char);
  }
  return true;
}

/**
 * Redoslijed unosa: korisničko ime -> Tab -> lozinka -> (opcionalno) Enter.
 * `autoEnter = false` ostavlja korisnika na polju lozinke (korisno za TOTP,
 * CAPTCHA ili ručnu provjeru prije slanja obrasca).
 * `shouldContinue` se poziva prije svakog znaka (username i lozinka) te prije
 * Tab i Enter; false prekida unos bez pritiskanja Entera i vraća false.
 */
export async function typeCredentials(
  entry: Pick<VaultEntry, 'username' | 'password'>,
  typist: AutoTypeTypist,
  autoEnter = true,
  delayMs = AUTO_TYPE_KEY_DELAY_MS,
  sleep: SleepFn = defaultSleep,
  shouldContinue?: ShouldContinueFn,
  charDelayMs = AUTO_TYPE_CHAR_DELAY_MS,
): Promise<boolean> {
  const typeField = (text: string) =>
    typeTextCharByChar(text, (char) => typist.type(char), charDelayMs, sleep, shouldContinue);

  if (!(await typeField(entry.username))) return false;
  if (shouldContinue && !(await shouldContinue())) return false;
  await sleep(delayMs);
  await typist.press('Tab');
  if (!(await typeField(entry.password))) return false;
  if (!autoEnter) return true;
  if (shouldContinue && !(await shouldContinue())) return false;
  await sleep(delayMs);
  await typist.press('Enter');
  return true;
}
