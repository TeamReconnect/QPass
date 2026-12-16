/**
 * QPass Bridge — MV3 service worker.
 *
 * Odgovornosti:
 *  - čita { port, token } koje je QPass desktop zapisao u `chrome.storage.local`
 *    (korisnik ih jednom unese u popup-u, ili se sinkroniziraju ručno),
 *  - prosljeđuje zahtjeve prema lokalnom mostu na 127.0.0.1,
 *  - NIKAD ne zapisuje lozinke u trajnu pohranu — samo ih prosljeđuje
 *    content scriptu u jednom odgovoru.
 *
 * Sigurnost: most prihvaća samo `POST /match` s Bearer tokenom, provjerava
 * `Host` zaglavlje i zahtijeva potvrdu korisnika u QPass prozoru za svaku
 * novu domenu. Ako je sef zaključan, most vraća 423 i ekstenzija ne dobiva
 * ništa.
 */

const STORAGE_KEY = 'qpassBridge';
/** Čekanje uključuje i vrijeme dok korisnik potvrđuje zahtjev u QPassu (most ima timeout 30 s). */
const MATCH_TIMEOUT_MS = 35000;
/** Kratkotrajni jednokratni rezultat u memoriji service workera (npr. ako se popup zatvorio dok je QPass u fokusu). */
const RESULT_CACHE_MS = 60000;

/** @type {Map<string, Promise<{ok: boolean, entries?: Array<{id:string,title:string,username:string,password:string}>, error?: string}>>} */
const inFlight = new Map();
/** @type {{hostname: string, at: number, result: {ok: boolean, entries?: Array<{id:string,title:string,username:string,password:string}>, error?: string}} | null} */
let lastResult = null;

/** @returns {Promise<{port: number, token: string} | null>} */
async function readConfig() {
  const got = await chrome.storage.local.get(STORAGE_KEY);
  const cfg = got?.[STORAGE_KEY];
  if (!cfg || typeof cfg.port !== 'number' || typeof cfg.token !== 'string') return null;
  if (cfg.port <= 0 || cfg.port > 65535 || !cfg.token) return null;
  return { port: cfg.port, token: cfg.token };
}

/**
 * Pita lokalni most za zapise koji odgovaraju domeni.
 * Ako je zahtjev već u tijeku (npr. popup je zatvoren pa ponovno otvoren dok
 * korisnik potvrđuje u QPassu), vraća isti promise; uspješan rezultat kratko
 * se pamti jednokratno.
 * @param {string} hostname
 * @returns {Promise<{ok: boolean, entries?: Array<{id:string,title:string,username:string,password:string}>, error?: string}>}
 */
async function matchEntries(hostname) {
  if (lastResult && lastResult.hostname === hostname) {
    const fresh = Date.now() - lastResult.at <= RESULT_CACHE_MS;
    const cached = lastResult.result;
    lastResult = null;
    if (fresh) return cached;
  }
  const existing = inFlight.get(hostname);
  if (existing) return existing;

  const promise = (async () => {
    const cfg = await readConfig();
    if (!cfg) {
      return { ok: false, error: 'Most nije konfiguriran. Otvorite QPass i zalijepite port i token.' };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), MATCH_TIMEOUT_MS);

    try {
      const res = await fetch(`http://127.0.0.1:${cfg.port}/match`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${cfg.token}`,
        },
        body: JSON.stringify({ hostname }),
        signal: controller.signal,
        cache: 'no-store',
      });

      if (res.status === 423) return { ok: false, error: 'QPass sef je zaključan.' };
      if (res.status === 401) return { ok: false, error: 'Nevažeći token mosta.' };
      if (res.status === 403) {
        return { ok: false, error: 'Zahtjev je odbijen ili potvrda u QPassu nije stigla na vrijeme.' };
      }
      if (!res.ok) return { ok: false, error: `Most vratio HTTP ${res.status}.` };

      const body = await res.json();
      if (!body || body.ok !== true) return { ok: false, error: body?.error ?? 'Nepoznata greška mosta.' };
      return { ok: true, entries: Array.isArray(body.entries) ? body.entries : [] };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, error: 'Isteklo je vrijeme čekanja na potvrdu u QPassu.' };
      }
      return { ok: false, error: 'QPass nije pokrenut ili most nije dostupan.' };
    } finally {
      clearTimeout(timeout);
    }
  })();

  inFlight.set(hostname, promise);
  try {
    const result = await promise;
    if (result.ok && Array.isArray(result.entries) && result.entries.length > 0) {
      lastResult = { hostname, at: Date.now(), result };
    }
    return result;
  } finally {
    inFlight.delete(hostname);
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return false;

  if (msg.type === 'QPASS_MATCH' && typeof msg.hostname === 'string') {
    matchEntries(msg.hostname)
      .then(sendResponse)
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true; // asinkroni odgovor
  }

  if (msg.type === 'QPASS_SAVE_CONFIG' && msg.config) {
    const { port, token } = msg.config;
    if (typeof port !== 'number' || typeof token !== 'string' || !token) {
      sendResponse({ ok: false, error: 'Neispravna konfiguracija.' });
      return false;
    }
    chrome.storage.local
      .set({ [STORAGE_KEY]: { port, token } })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (msg.type === 'QPASS_CLEAR_CONFIG') {
    chrome.storage.local
      .remove(STORAGE_KEY)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  return false;
});
