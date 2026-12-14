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
  url?: string;
}

/** Pauza između tipki (u ms) — dovoljna da ciljana aplikacija ne izgubi unos. */
export const AUTO_TYPE_KEY_DELAY_MS = 25;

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

/** Minimalno sučelje tipkovnice — u produkciji ga isporučuje nut-js. */
export interface AutoTypeTypist {
  type(text: string): Promise<void>;
  press(key: 'Tab' | 'Enter'): Promise<void>;
}

export type SleepFn = (ms: number) => Promise<void>;

const defaultSleep: SleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Redoslijed unosa: korisničko ime -> Tab -> lozinka -> (opcionalno) Enter.
 * `autoEnter = false` ostavlja korisnika na polju lozinke (korisno za TOTP,
 * CAPTCHA ili ručnu provjeru prije slanja obrasca).
 */
export async function typeCredentials(
  entry: Pick<VaultEntry, 'username' | 'password'>,
  typist: AutoTypeTypist,
  autoEnter = true,
  delayMs = AUTO_TYPE_KEY_DELAY_MS,
  sleep: SleepFn = defaultSleep,
): Promise<void> {
  await typist.type(entry.username);
  await sleep(delayMs);
  await typist.press('Tab');
  await sleep(delayMs);
  await typist.type(entry.password);
  if (!autoEnter) return;
  await sleep(delayMs);
  await typist.press('Enter');
}
