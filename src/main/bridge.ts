/**
 * QPass — lokalni sigurnosni most za browser ekstenziju (bridge.ts)
 *
 * Browser ekstenzija (MV3) ne može govoriti izravno s Electron main procesom,
 * pa ovaj modul otvara minimalni HTTP poslužitelj vezan isključivo na
 * 127.0.0.1 (loopback). Sigurnosni model:
 *
 *  1. Server sluša SAMO na 127.0.0.1 na slučajno odabranom portu.
 *  2. Svaki zahtjev mora nositi `Authorization: Bearer <token>`; token se
 *     generira CSPRNG-jem pri pokretanju i nikad ne napušta lokalni disk
 *     (zapisuje se u `userData/bridge-token` s pravima 0600 za ekstenziju).
 *  3. CORS je ograničen na `chrome-extension://` / `moz-extension://` origine.
 *  4. Tijelo zahtjeva je ograničeno (MAX_BODY_BYTES) i validirano zod shemom.
 *  5. Sef mora biti otključan — most NIKAD ne izlaže master lozinku ni DEK,
 *     samo traži podatak po domeni i vraća korisničko ime + lozinku.
 *
 * Ovo je svjesno minimalna površina: nema administrativnih ruta, nema
 * pisanja u sef, nema enumeracije svih zapisa.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { writeFile, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import type { VaultSession } from './vault/session.js';
import { findByHostname } from './vault/entries.js';
import { randomBytes } from './crypto/random.js';
import { toB64 } from './crypto/encoding.js';

const MAX_BODY_BYTES = 8 * 1024;
const HOST = '127.0.0.1';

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
}

let server: Server | null = null;
let info: BridgeInfo = { enabled: false, port: null, token: null };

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

function allowedOrigin(origin: string | undefined): string | null {
  if (!origin) return null;
  // Dopuštamo samo vlastite ekstenzije; nikad obične web stranice.
  return /^(chrome|moz)-extension:\/\/[a-z0-9]+$/i.test(origin) ? origin : null;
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

/** Rukuje jednim zahtjevom; izdvojeno radi lakšeg testiranja. */
async function handle(vault: VaultSession, token: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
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

  try {
    const entries = vault.read((d) => findByHostname(d, query.hostname));
    sendJson(
      res,
      200,
      BridgeResponseSchema.parse({
        ok: true,
        entries: entries.map((e) => ({ id: e.id, title: e.title, username: e.username, password: e.password })),
      }),
    );
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'greška' });
  }
}

/**
 * Pokreće most. Vraća info (port + token). Ako je već pokrenut, vraća postojeći.
 * @param userDataDir — mapa u koju se zapisuje token (main: app.getPath('userData'))
 */
export async function startBridge(vault: VaultSession, userDataDir: string): Promise<BridgeInfo> {
  if (server && info.enabled) return info;

  const token = toB64(randomBytes(32));
  const srv = createServer((req, res) => {
    void handle(vault, token, req, res).catch((err: unknown) => {
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: String(err) });
      else res.end();
    });
  });

  await new Promise<void>((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, HOST, () => resolve());
  });

  const address = srv.address();
  const port = typeof address === 'object' && address ? address.port : null;
  if (!port) {
    srv.close();
    throw new Error('Most nije mogao vezati port.');
  }

  const tokenFile = join(userDataDir, 'bridge-token');
  await writeFile(tokenFile, `${port}\n${token}\n`, { encoding: 'utf8', mode: 0o600 });
  await chmod(tokenFile, 0o600).catch(() => undefined);

  server = srv;
  info = { enabled: true, port, token };
  return info;
}

export async function stopBridge(): Promise<void> {
  const srv = server;
  server = null;
  info = { enabled: false, port: null, token: null };
  if (!srv) return;
  await new Promise<void>((resolve) => srv.close(() => resolve()));
}

export function getBridgeInfo(): BridgeInfo {
  return { ...info };
}
