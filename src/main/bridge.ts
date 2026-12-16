/**
 * QPass — lokalni sigurnosni most za browser ekstenziju (bridge.ts)
 *
 * Browser ekstenzija (MV3) ne može govoriti izravno s Electron main procesom,
 * pa ovaj modul otvara minimalni HTTP poslužitelj vezan isključivo na
 * 127.0.0.1 (loopback). Sigurnosni model:
 *
 *  1. Server sluša SAMO na 127.0.0.1 (slučajan port ili korisnikom odabrani
 *     fiksni port ako je slobodan), a zaglavlje `Host` mora biti točno
 *     `127.0.0.1:<port>` (zaštita od DNS rebindinga).
 *  2. Svaki zahtjev mora nositi `Authorization: Bearer <token>`; token se
 *     generira CSPRNG-jem pri pokretanju, zapisuje u `userData/bridge-token`
 *     i može se rotirati na zahtjev (stari token odmah prestaje vrijediti).
 *  3. CORS je ograničen isključivo na `chrome-extension://` origine
 *     (ekstenzija je Chromium MV3: Chrome/Edge/Brave; Firefox nije podržan).
 *  4. Tijelo zahtjeva je ograničeno (MAX_BODY_BYTES) i validirano zod shemom.
 *  5. Sef mora biti otključan — most NIKAD ne izlaže master lozinku ni DEK,
 *     samo traži podatak po domeni i vraća korisničko ime + lozinku.
 *  6. Za svaku domenu koja ima zapise traži se potvrda korisnika u QPass
 *     prozoru (jednom / uvijek za domenu / odbij); „uvijek“ se pamti u
 *     `userData/qpass-bridge-approvals.json` i može se poništiti u Postavkama.
 *
 * Ovo je svjesno minimalna površina: nema administrativnih ruta, nema
 * pisanja u sef, nema enumeracije svih zapisa.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import type { VaultSession } from './vault/session.js';
import { findByHostname } from './vault/entries.js';
import { randomBytes } from './crypto/random.js';
import { toB64 } from './crypto/encoding.js';
import { writeFileAtomic } from './vault/fs-atomic.js';
import type {
  BridgeConfirmDecision,
  BridgeConfirmEntry,
  BridgeConfirmRequest,
} from '../shared/ipc.js';

const MAX_BODY_BYTES = 8 * 1024;
const HOST = '127.0.0.1';
const CONFIG_FILE = 'qpass-bridge.json';
const APPROVALS_FILE = 'qpass-bridge-approvals.json';
const DEFAULT_CONFIRM_TIMEOUT_MS = 30_000;
const MIN_PORT = 1024;
const MAX_PORT = 65535;
const HOSTNAME_RE = /^[a-z0-9.-]{1,255}$/;

const MatchQuerySchema = z
  .object({
    hostname: z.string().min(1).max(255).regex(/^[a-z0-9.\-]+$/i, 'Neispravan hostname.'),
  })
  .strict();

const BridgeResponseSchema = z.object({
  ok: z.boolean(),
  entries: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        username: z.string(),
        password: z.string(),
      }),
    )
    .optional(),
  error: z.string().optional(),
});

export type BridgeResponse = z.infer<typeof BridgeResponseSchema>;

export interface BridgeInfo {
  enabled: boolean;
  port: number | null;
  token: string | null;
  /** Korisnikom odabrani fiksni port (null = slučajan port). */
  preferredPort: number | null;
  /** Broj domena kojima je trajno dopušten pristup. */
  approvedCount: number;
}

export interface BridgeOptions {
  /** Vrijeme čekanja na potvrdu korisnika u QPass prozoru (ms). */
  confirmTimeoutMs?: number;
  onConfirmRequest?: (req: BridgeConfirmRequest) => void;
  onConfirmCancel?: (id: string) => void;
}

interface PendingConfirmation {
  hostname: string;
  resolve: (decision: BridgeConfirmDecision) => void;
  timer: NodeJS.Timeout;
}

let server: Server | null = null;
let info: BridgeInfo = {
  enabled: false,
  port: null,
  token: null,
  preferredPort: null,
  approvedCount: 0,
};
let activeToken: string | null = null;
let boundPort: number | null = null;
let dataDir: string | null = null;
let vaultRef: VaultSession | null = null;
let lockListener: (() => void) | null = null;
let confirmTimeoutMs = DEFAULT_CONFIRM_TIMEOUT_MS;
let confirmCallbacks: Pick<BridgeOptions, 'onConfirmRequest' | 'onConfirmCancel'> = {};
let preferredPort: number | null = null;
const approved = new Set<string>();
const pending = new Map<string, PendingConfirmation>();

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(payload);
}

/** Dopušten je isključivo točan Host `127.0.0.1:<port>` (zaštita od DNS rebindinga). */
export function isAllowedBridgeHost(hostHeader: string | undefined, port: number): boolean {
  if (typeof hostHeader !== 'string') return false;
  return hostHeader.trim().toLowerCase() === `${HOST}:${port}`;
}

function allowedOrigin(origin: string | undefined): string | null {
  if (!origin) return null;
  // Dopuštamo samo vlastite Chromium ekstenzije; nikad obične web stranice ni Firefox.
  return /^chrome-extension:\/\/[a-z0-9]+$/i.test(origin) ? origin : null;
}

function applyCors(req: IncomingMessage, res: ServerResponse): boolean {
  const origin = allowedOrigin(req.headers.origin);
  if (origin) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('vary', 'Origin');
  }
  return origin !== null;
}

async function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('tijelo zahtjeva je preveliko'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function authorized(req: IncomingMessage, token: string): boolean {
  const header = req.headers.authorization ?? '';
  const match = /^Bearer (.+)$/.exec(header);
  if (!match || match[1] === undefined) return false;
  const given = Buffer.from(match[1]);
  const expected = Buffer.from(token);
  // Duljina mora biti ista prije timingSafeEqual; token je fiksne duljine.
  if (given.length !== expected.length) return false;
  return timingSafeEqual(given, expected);
}

function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/^www\./, '');
}

function isValidPort(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_PORT && value <= MAX_PORT;
}

function loadBridgeConfig(userDataDir: string): number | null {
  try {
    const raw = JSON.parse(readFileSync(join(userDataDir, CONFIG_FILE), 'utf8')) as { port?: unknown };
    return isValidPort(raw.port) ? raw.port : null;
  } catch {
    return null;
  }
}

async function persistBridgeConfig(userDataDir: string, port: number | null): Promise<void> {
  try {
    await writeFileAtomic(
      join(userDataDir, CONFIG_FILE),
      Buffer.from(JSON.stringify({ port }), 'utf8'),
      false,
    );
  } catch {
    /* Konfiguracija porta nije kritična — most i dalje radi sa slučajnim portom. */
  }
}

function loadApprovals(userDataDir: string): string[] {
  try {
    const raw = JSON.parse(readFileSync(join(userDataDir, APPROVALS_FILE), 'utf8')) as { hostnames?: unknown };
    if (!Array.isArray(raw.hostnames)) return [];
    const out: string[] = [];
    for (const value of raw.hostnames) {
      if (typeof value !== 'string') continue;
      const h = normalizeHostname(value);
      if (HOSTNAME_RE.test(h)) out.push(h);
    }
    return out;
  } catch {
    return [];
  }
}

async function persistApprovals(userDataDir: string): Promise<void> {
  try {
    await writeFileAtomic(
      join(userDataDir, APPROVALS_FILE),
      Buffer.from(JSON.stringify({ hostnames: [...approved].sort() }), 'utf8'),
      false,
    );
  } catch {
    /* Odobrenje ostaje na snazi u memoriji do kraja sesije. */
  }
}

async function writeTokenFile(userDataDir: string, port: number, token: string): Promise<void> {
  const tokenFile = join(userDataDir, 'bridge-token');
  await writeFileAtomic(tokenFile, Buffer.from(`${port}\n${token}\n`, 'utf8'), false);
  await chmod(tokenFile, 0o600).catch(() => undefined);
}

function cancelAllPending(): void {
  for (const [id, p] of [...pending]) {
    pending.delete(id);
    clearTimeout(p.timer);
    try {
      confirmCallbacks.onConfirmCancel?.(id);
    } catch {
      /* ignore */
    }
    p.resolve('deny');
  }
}

function requestConfirmation(
  hostname: string,
  entries: BridgeConfirmEntry[],
): Promise<BridgeConfirmDecision> {
  const onRequest = confirmCallbacks.onConfirmRequest;
  if (!onRequest) return Promise.resolve('deny');
  const id = Buffer.from(randomBytes(16)).toString('hex');
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      try {
        confirmCallbacks.onConfirmCancel?.(id);
      } catch {
        /* ignore */
      }
      resolve('deny');
    }, confirmTimeoutMs);
    timer.unref?.();
    pending.set(id, { hostname, resolve, timer });
    try {
      onRequest({ id, hostname, entries });
    } catch {
      pending.delete(id);
      clearTimeout(timer);
      resolve('deny');
    }
  });
}

/** Odgovor korisnika iz QPass UI-a na zahtjev za potvrdu pristupa domeni. */
export function resolveBridgeConfirmation(id: string, decision: BridgeConfirmDecision): boolean {
  const p = pending.get(id);
  if (!p) return false;
  pending.delete(id);
  clearTimeout(p.timer);
  p.resolve(decision);
  return true;
}

/** Rukuje jednim zahtjevom; izdvojeno radi lakšeg testiranja. */
async function handle(
  vault: VaultSession,
  token: string,
  port: number,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  if (!isAllowedBridgeHost(req.headers.host, port)) {
    sendJson(res, 403, { ok: false, error: 'neispravan Host' });
    return;
  }

  const corsOk = applyCors(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-max-age': '600',
    });
    res.end();
    return;
  }

  if (!corsOk) {
    sendJson(res, 403, { ok: false, error: 'origin nije dopušten' });
    return;
  }

  if (!authorized(req, token)) {
    sendJson(res, 401, { ok: false, error: 'neovlašteno' });
    return;
  }

  if (req.method !== 'POST' || req.url !== '/match') {
    sendJson(res, 404, { ok: false, error: 'nepoznata ruta' });
    return;
  }

  let query: z.infer<typeof MatchQuerySchema>;
  try {
    query = MatchQuerySchema.parse(JSON.parse(await readBody(req)));
  } catch (err) {
    sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'neispravan zahtjev' });
    return;
  }

  if (!vault.isUnlocked) {
    sendJson(res, 423, { ok: false, error: 'sef je zaključan' });
    return;
  }

  let matched;
  try {
    matched = vault.read((d) => findByHostname(d, query.hostname));
  } catch {
    sendJson(res, 423, { ok: false, error: 'sef je zaključan' });
    return;
  }

  if (matched.length === 0) {
    sendJson(res, 200, BridgeResponseSchema.parse({ ok: true, entries: [] }));
    return;
  }

  const hostname = normalizeHostname(query.hostname);
  if (!approved.has(hostname)) {
    const preview: BridgeConfirmEntry[] = matched.map((e) => ({
      id: e.id,
      title: e.title,
      username: e.username,
    }));
    const decision = await requestConfirmation(hostname, preview);
    if (!vault.isUnlocked) {
      sendJson(res, 423, { ok: false, error: 'sef je zaključan' });
      return;
    }
    if (decision === 'deny') {
      sendJson(res, 403, { ok: false, error: 'potvrda odbijena ili istekla' });
      return;
    }
    if (decision === 'allow-always') {
      approved.add(hostname);
      if (dataDir) await persistApprovals(dataDir);
      info = { ...info, approvedCount: approved.size };
    }
  }

  try {
    const fresh = vault.read((d) => findByHostname(d, query.hostname));
    sendJson(
      res,
      200,
      BridgeResponseSchema.parse({
        ok: true,
        entries: fresh.map((e) => ({ id: e.id, title: e.title, username: e.username, password: e.password })),
      }),
    );
  } catch {
    sendJson(res, 423, { ok: false, error: 'sef je zaključan' });
  }
}

function makeServer(): Server {
  return createServer((req, res) => {
    const token = activeToken ?? '';
    const port = boundPort ?? 0;
    const vault = vaultRef;
    if (!vault) {
      sendJson(res, 503, { ok: false, error: 'most nije spreman' });
      return;
    }
    void handle(vault, token, port, req, res).catch(() => {
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'greška' });
      else res.end();
    });
  });
}

function listenOn(srv: Server, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const onError = (err: Error) => {
      srv.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      srv.removeListener('error', onError);
      const address = srv.address();
      const bound = typeof address === 'object' && address ? address.port : null;
      if (!bound) {
        reject(new Error('Most nije mogao vezati port.'));
        return;
      }
      resolve(bound);
    };
    srv.once('error', onError);
    srv.once('listening', onListening);
    srv.listen(port, HOST);
  });
}

/** Veže poslužitelj na fiksni port ako je moguće, inače na slučajan port. */
async function createAndBind(preferred: number | null): Promise<{ srv: Server; port: number }> {
  const srv = makeServer();
  try {
    const port = await listenOn(srv, preferred ?? 0);
    return { srv, port };
  } catch (err) {
    if (preferred === null) throw err;
    const fallback = makeServer();
    try {
      const port = await listenOn(fallback, 0);
      return { srv: fallback, port };
    } catch (fallbackErr) {
      fallback.close();
      throw fallbackErr;
    }
  }
}

async function closeServer(srv: Server): Promise<void> {
  await new Promise<void>((resolve) => {
    srv.close(() => resolve());
    if (typeof srv.closeAllConnections === 'function') srv.closeAllConnections();
  });
}

/**
 * Pokreće most. Vraća info (port + token). Ako je već pokrenut, vraća postojeći.
 * @param userDataDir — mapa u koju se zapisuju token, konfiguracija porta i odobrenja domena
 */
export async function startBridge(
  vault: VaultSession,
  userDataDir: string,
  options: BridgeOptions = {},
): Promise<BridgeInfo> {
  if (server && info.enabled) return { ...info };

  vaultRef = vault;
  dataDir = userDataDir;
  confirmTimeoutMs = options.confirmTimeoutMs ?? DEFAULT_CONFIRM_TIMEOUT_MS;
  confirmCallbacks = { onConfirmRequest: options.onConfirmRequest, onConfirmCancel: options.onConfirmCancel };
  preferredPort = loadBridgeConfig(userDataDir);
  approved.clear();
  for (const h of loadApprovals(userDataDir)) approved.add(h);

  const token = toB64(randomBytes(32));
  activeToken = token;
  let bound: { srv: Server; port: number };
  try {
    bound = await createAndBind(preferredPort);
  } catch (err) {
    activeToken = null;
    vaultRef = null;
    dataDir = null;
    throw err;
  }
  server = bound.srv;
  boundPort = bound.port;

  try {
    await writeTokenFile(userDataDir, bound.port, token);
  } catch (err) {
    await closeServer(bound.srv).catch(() => undefined);
    server = null;
    boundPort = null;
    activeToken = null;
    vaultRef = null;
    dataDir = null;
    throw err;
  }

  info = {
    enabled: true,
    port: bound.port,
    token,
    preferredPort,
    approvedCount: approved.size,
  };
  lockListener = () => cancelAllPending();
  vault.on('locked', lockListener);
  return { ...info };
}

export async function stopBridge(): Promise<void> {
  cancelAllPending();
  if (vaultRef && lockListener) vaultRef.removeListener('locked', lockListener);
  lockListener = null;
  const srv = server;
  server = null;
  boundPort = null;
  activeToken = null;
  vaultRef = null;
  dataDir = null;
  confirmCallbacks = {};
  info = { enabled: false, port: null, token: null, preferredPort: null, approvedCount: 0 };
  if (!srv) return;
  await closeServer(srv);
}

/** Rotira token na zahtjev; stari token odmah prestaje vrijediti. */
export async function rotateBridgeToken(userDataDir: string): Promise<BridgeInfo> {
  if (!server || !info.enabled || boundPort === null) throw new Error('Most nije pokrenut.');
  const token = toB64(randomBytes(32));
  await writeTokenFile(userDataDir, boundPort, token);
  activeToken = token;
  info = { ...info, token };
  return { ...info };
}

/**
 * Postavlja fiksni port (null = slučajan) i po potrebi ponovno veže poslužitelj.
 * Token ostaje isti; ako je odabrani port zauzet, koristi se slučajan port.
 */
export async function configureBridgePort(
  vault: VaultSession,
  userDataDir: string,
  port: number | null,
): Promise<BridgeInfo> {
  preferredPort = isValidPort(port) ? port : null;
  await persistBridgeConfig(userDataDir, preferredPort);
  if (!server || !info.enabled || !activeToken) {
    info = { ...info, preferredPort };
    return { ...info };
  }

  vaultRef = vault;
  dataDir = userDataDir;
  cancelAllPending();
  const old = server;
  server = null;
  boundPort = null;
  await closeServer(old);

  const token = activeToken;
  try {
    const bound = await createAndBind(preferredPort);
    server = bound.srv;
    boundPort = bound.port;
    await writeTokenFile(userDataDir, bound.port, token);
    info = { ...info, enabled: true, port: bound.port, token, preferredPort };
  } catch (err) {
    info = { ...info, enabled: false, port: null, token: null, preferredPort };
    throw err;
  }
  return { ...info };
}

/** Briše sva trajna odobrenja domena. */
export async function clearBridgeApprovals(userDataDir?: string): Promise<BridgeInfo> {
  approved.clear();
  const dir = userDataDir ?? dataDir;
  if (dir) await persistApprovals(dir);
  info = { ...info, approvedCount: 0 };
  return { ...info };
}

export function getBridgeInfo(): BridgeInfo {
  return { ...info };
}
