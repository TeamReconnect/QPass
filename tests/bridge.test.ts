/**
 * F4 testovi: lokalni most za browser ekstenziju (Opcija C).
 * Host validacija, CORS/Origin, token (uključujući rotaciju), fiksni port,
 * potvrda po domeni (jednom / uvijek / odbij / timeout / lock), perzistencija.
 * Pokretanje: npm run test:bridge
 */
import assert from 'node:assert/strict';
import http, { type IncomingHttpHeaders } from 'node:http';
import net from 'node:net';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { passwordToBytes } from '../src/main/crypto/memory.js';
import { VaultSession } from '../src/main/vault/session.js';
import { addEntry } from '../src/main/vault/entries.js';
import {
  clearBridgeApprovals,
  configureBridgePort,
  getBridgeInfo,
  isAllowedBridgeHost,
  resolveBridgeConfirmation,
  rotateBridgeToken,
  startBridge,
  stopBridge,
} from '../src/main/bridge.js';
import type { BridgeConfirmRequest } from '../src/shared/ipc.js';

const MASTER = 'Korektna-Konj-Baterija-Spajalica-42!';
const SECRET = 'super-tajna-lozinka-XYZ';
const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const ORIGIN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

interface HttpResult {
  status: number;
  headers: IncomingHttpHeaders;
  json: { ok?: boolean; entries?: Array<{ id: string; title: string; username: string; password: string }>; error?: string };
  raw: string;
}

function request(
  port: number,
  opts: { method?: string; path?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: opts.path ?? '/match',
        method: opts.method ?? 'POST',
        headers: opts.headers ?? {},
      },
      (res) => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          raw += chunk;
        });
        res.on('end', () => {
          let json: HttpResult['json'] = {};
          try {
            json = JSON.parse(raw) as HttpResult['json'];
          } catch {
            /* prazan odgovor (npr. OPTIONS 204) */
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, json, raw });
        });
      },
    );
    req.on('error', reject);
    if (opts.body !== undefined) req.write(opts.body);
    req.end();
  });
}

function headersFor(port: number, token: string, overrides: Record<string, string | undefined> = {}) {
  const base: Record<string, string | undefined> = {
    host: `127.0.0.1:${port}`,
    origin: ORIGIN,
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
    ...overrides,
  };
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) if (v !== undefined) out[k] = v;
  return out;
}

function match(
  port: number,
  token: string,
  hostname: string,
  overrides: Record<string, string | undefined> = {},
): Promise<HttpResult> {
  return request(port, {
    method: 'POST',
    path: '/match',
    headers: headersFor(port, token, overrides),
    body: JSON.stringify({ hostname }),
  });
}

async function waitFor(cond: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > timeoutMs) throw new Error('waitFor timeout');
    await new Promise((r) => setTimeout(r, 5));
  }
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function occupyPort(): Promise<{ port: number; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        port,
        close: () => new Promise<void>((r) => srv.close(() => r())),
      });
    });
  });
}

const dir = await mkdtemp(join(tmpdir(), 'qpass-bridge-'));
const file = join(dir, 'vault.qpass');
const session = new VaultSession();
const requests: BridgeConfirmRequest[] = [];
const cancels: string[] = [];
const confirmTimeoutMs = 180;

console.log('QPass — testovi lokalnog mosta (F4)\n');

try {
  await session.create(file, passwordToBytes(MASTER));
  await session.mutate((d) =>
    addEntry(d, {
      title: 'GitHub',
      url: 'https://github.com/login',
      username: 'reconnect',
      password: SECRET,
      notes: '',
      totpSecret: TOTP_SECRET,
      category: 'Razvoj',
      favorite: true,
    }),
  );
  session.lock('manual');

  const options = {
    confirmTimeoutMs,
    onConfirmRequest: (req: BridgeConfirmRequest) => requests.push(req),
    onConfirmCancel: (id: string) => cancels.push(id),
  };

  const started = await startBridge(session, dir, options);

  await step('Start: sluša na 127.0.0.1, token i bridge-token datoteka', async () => {
    assert.equal(started.enabled, true);
    assert.ok(started.port && started.port > 0);
    assert.ok(started.token && started.token.length > 0);
    assert.equal(started.preferredPort, null);
    assert.equal(started.approvedCount, 0);
    const tokenFile = await readFile(join(dir, 'bridge-token'), 'utf8');
    assert.equal(tokenFile, `${started.port}\n${started.token}\n`);
  });

  await step('Host zaglavlje: dopušten je samo točan 127.0.0.1:<port>', async () => {
    assert.equal(isAllowedBridgeHost(`127.0.0.1:${started.port}`, started.port), true);
    assert.equal(isAllowedBridgeHost(`127.0.0.1:${started.port + 1}`, started.port), false);
    assert.equal(isAllowedBridgeHost('evil.example', started.port), false);
    assert.equal(isAllowedBridgeHost('localhost:1234', 1234), false);
    assert.equal(isAllowedBridgeHost(undefined, started.port), false);

    const badHost = await match(started.port!, started.token!, 'github.com', { host: 'evil.example' });
    assert.equal(badHost.status, 403);
    const wrongPortHost = await match(started.port!, started.token!, 'github.com', {
      host: `127.0.0.1:${started.port! + 1}`,
    });
    assert.equal(wrongPortHost.status, 403);
    // Ispravan Host, ali zaključan sef -> 423 (ne otkriva zapise).
    const locked = await match(started.port!, started.token!, 'github.com');
    assert.equal(locked.status, 423);
    assert.equal(locked.json.ok, false);
    assert.equal(locked.json.entries, undefined);
  });

  await session.unlock(file, passwordToBytes(MASTER));

  await step('Origin/CORS: samo chrome-extension:// (bez web i moz-extension)', async () => {
    const noOrigin = await match(started.port!, started.token!, 'github.com', { origin: undefined });
    assert.equal(noOrigin.status, 403);
    const webOrigin = await match(started.port!, started.token!, 'github.com', { origin: 'https://evil.example' });
    assert.equal(webOrigin.status, 403);
    const firefoxOrigin = await match(started.port!, started.token!, 'github.com', {
      origin: 'moz-extension://abcdefghijklmnop',
    });
    assert.equal(firefoxOrigin.status, 403);
    const preflight = await request(started.port!, {
      method: 'OPTIONS',
      path: '/match',
      headers: headersFor(started.port!, started.token!),
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers['access-control-allow-origin'], ORIGIN);
  });

  await step('Token i ruta: loš token 401, kriva metoda/ruta 404', async () => {
    const badToken = await match(started.port!, 'pogresan-token', 'github.com');
    assert.equal(badToken.status, 401);
    const missingToken = await match(started.port!, '', 'github.com', { authorization: undefined });
    assert.equal(missingToken.status, 401);
    const badMethod = await request(started.port!, {
      method: 'GET',
      path: '/match',
      headers: headersFor(started.port!, started.token!),
    });
    assert.equal(badMethod.status, 404);
    const badRoute = await request(started.port!, {
      method: 'POST',
      path: '/other',
      headers: headersFor(started.port!, started.token!),
      body: JSON.stringify({ hostname: 'github.com' }),
    });
    assert.equal(badRoute.status, 404);
    const badBody = await request(started.port!, {
      method: 'POST',
      path: '/match',
      headers: headersFor(started.port!, started.token!),
      body: JSON.stringify({ hostname: 'nije host!' }),
    });
    assert.equal(badBody.status, 400);
  });

  await step('Potvrda po domeni: odbijanje (deny) ne vraća zapise', async () => {
    const before = requests.length;
    const pendingRes = match(started.port!, started.token!, 'github.com');
    await waitFor(() => requests.length === before + 1);
    const req = requests[before]!;
    assert.equal(req.hostname, 'github.com');
    assert.equal(req.entries.length, 1);
    assert.equal(req.entries[0]?.title, 'GitHub');
    assert.equal(req.entries[0]?.username, 'reconnect');
    assert.equal('password' in (req.entries[0] as unknown as Record<string, unknown>), false, 'pregled ne smije sadržavati lozinku');
    assert.equal('totpSecret' in (req.entries[0] as unknown as Record<string, unknown>), false, 'pregled ne smije sadržavati TOTP tajnu');
    assert.deepEqual(Object.keys(req.entries[0]!).sort(), ['id', 'title', 'username']);
    assert.equal(resolveBridgeConfirmation(req.id, 'deny'), true);
    const res = await pendingRes;
    assert.equal(res.status, 403);
    assert.equal(res.json.ok, false);
    assert.equal(res.json.entries, undefined);
    assert.equal(resolveBridgeConfirmation(req.id, 'allow-once'), false, 'već riješen zahtjev');
    assert.equal(resolveBridgeConfirmation('nepostojeci-id', 'allow-once'), false);
  });

  await step('Potvrda po domeni: „dopusti jednom“ vrijedi samo za taj zahtjev', async () => {
    const before = requests.length;
    const first = match(started.port!, started.token!, 'github.com');
    await waitFor(() => requests.length === before + 1);
    resolveBridgeConfirmation(requests[before]!.id, 'allow-once');
    const firstRes = await first;
    assert.equal(firstRes.status, 200);
    assert.equal(firstRes.json.ok, true);
    assert.equal(firstRes.json.entries?.[0]?.password, SECRET);
    assert.equal('totpSecret' in (firstRes.json.entries?.[0] as unknown as Record<string, unknown>), false);
    assert.equal(firstRes.raw.includes(TOTP_SECRET), false, 'odgovor ne smije sadržavati TOTP tajnu');
    assert.equal(getBridgeInfo().approvedCount, 0);

    const second = match(started.port!, started.token!, 'github.com');
    await waitFor(() => requests.length === before + 2);
    resolveBridgeConfirmation(requests[before + 1]!.id, 'deny');
    assert.equal((await second).status, 403);
  });

  await step('Potvrda po domeni: „uvijek dopusti“ pamti domenu (i www varijantu)', async () => {
    const before = requests.length;
    const first = match(started.port!, started.token!, 'github.com');
    await waitFor(() => requests.length === before + 1);
    resolveBridgeConfirmation(requests[before]!.id, 'allow-always');
    const res = await first;
    assert.equal(res.status, 200);
    assert.equal(res.json.entries?.[0]?.password, SECRET);
    assert.equal(getBridgeInfo().approvedCount, 1);

    const again = await match(started.port!, started.token!, 'github.com');
    assert.equal(again.status, 200);
    const www = await match(started.port!, started.token!, 'www.github.com');
    assert.equal(www.status, 200);
    assert.equal(requests.length, before + 1, 'odobrena domena ne smije ponovno tražiti potvrdu');

    // Druga domena koja dijeli isti zapis (subdomena) traži zasebnu potvrdu.
    const gist = match(started.port!, started.token!, 'gist.github.com');
    await waitFor(() => requests.length === before + 2);
    assert.equal(requests[before + 1]?.hostname, 'gist.github.com');
    resolveBridgeConfirmation(requests[before + 1]!.id, 'deny');
    assert.equal((await gist).status, 403);

    const persisted = JSON.parse(await readFile(join(dir, 'qpass-bridge-approvals.json'), 'utf8')) as {
      hostnames: string[];
    };
    assert.deepEqual(persisted.hostnames, ['github.com']);
  });

  await step('Odgovor mosta i logovi ne sadrže totpSecret', async () => {
    const captured: string[] = [];
    const orig = { log: console.log, warn: console.warn, error: console.error, info: console.info };
    const spy = (...args: unknown[]) => {
      captured.push(args.map((x) => String(x)).join(' '));
    };
    console.log = spy;
    console.warn = spy;
    console.error = spy;
    console.info = spy;
    let res: HttpResult;
    try {
      res = await match(started.port!, started.token!, 'github.com');
    } finally {
      console.log = orig.log;
      console.warn = orig.warn;
      console.error = orig.error;
      console.info = orig.info;
    }
    assert.equal(res.status, 200);
    const entry = res.json.entries?.[0] as unknown as Record<string, unknown>;
    assert.equal(entry.password, SECRET);
    assert.equal('totpSecret' in entry, false, 'odgovor mosta ne smije sadržavati totpSecret');
    assert.deepEqual(Object.keys(entry).sort(), ['id', 'password', 'title', 'username']);
    assert.equal(res.raw.includes(TOTP_SECRET), false);
    assert.equal(res.raw.includes('totpSecret'), false);
    const logged = captured.join('\n');
    assert.equal(logged.includes(TOTP_SECRET), false, 'logovi ne smiju sadržavati TOTP tajnu');
    assert.equal(logged.includes(SECRET), false, 'logovi ne smiju sadržavati lozinku');
  });

  await step('Domena bez zapisa: 200 prazna lista bez potvrde', async () => {
    const before = requests.length;
    const res = await match(started.port!, started.token!, 'nema-zapisa.example');
    assert.equal(res.status, 200);
    assert.deepEqual(res.json.entries, []);
    assert.equal(requests.length, before);
  });

  await step('Timeout potvrde: zahtjev odbijen, UI obaviješten o otkazivanju', async () => {
    const before = requests.length;
    const beforeCancels = cancels.length;
    const pendingRes = match(started.port!, started.token!, 'gist.github.com');
    await waitFor(() => requests.length === before + 1);
    const reqId = requests[before]!.id;
    const res = await pendingRes;
    assert.equal(res.status, 403);
    assert.equal(res.json.ok, false);
    await waitFor(() => cancels.length === beforeCancels + 1);
    assert.equal(cancels[beforeCancels], reqId);
    assert.equal(resolveBridgeConfirmation(reqId, 'allow-once'), false, 'istekli zahtjev više nije aktivan');
  });

  await step('Zaključavanje sefa tijekom čekanja: zahtjev se otkazuje (423)', async () => {
    const before = requests.length;
    const beforeCancels = cancels.length;
    const pendingRes = match(started.port!, started.token!, 'gist.github.com');
    await waitFor(() => requests.length === before + 1);
    const reqId = requests[before]!.id;
    session.lock('manual');
    const res = await pendingRes;
    assert.equal(res.status, 423);
    assert.equal(res.json.ok, false);
    await waitFor(() => cancels.length === beforeCancels + 1);
    assert.equal(cancels[beforeCancels], reqId);
    await session.unlock(file, passwordToBytes(MASTER));
  });

  await step('Zaključan sef: 423 bez zahtjeva za potvrdu, token datoteka i dalje postoji', async () => {
    session.lock('manual');
    const info = getBridgeInfo();
    const tokenFile = await readFile(join(dir, 'bridge-token'), 'utf8');
    assert.equal(tokenFile, `${info.port}\n${info.token}\n`, 'token datoteka postoji i dok je sef zaključan');
    const before = requests.length;
    const res = await match(info.port!, info.token!, 'gist.github.com');
    assert.equal(res.status, 423);
    assert.equal(res.json.ok, false);
    assert.equal(res.json.entries, undefined);
    assert.equal(requests.length, before, 'zaključan sef ne smije pokrenuti zahtjev za potvrdu');
    await session.unlock(file, passwordToBytes(MASTER));
  });

  await step('Rotacija tokena: stari token odmah nevažeći, novi radi', async () => {
    const oldToken = getBridgeInfo().token!;
    const rotated = await rotateBridgeToken(dir);
    assert.notEqual(rotated.token, oldToken);
    const tokenFile = await readFile(join(dir, 'bridge-token'), 'utf8');
    assert.equal(tokenFile, `${rotated.port}\n${rotated.token}\n`);

    const withOld = await match(rotated.port!, oldToken, 'github.com');
    assert.equal(withOld.status, 401);
    const withNew = await match(rotated.port!, rotated.token!, 'github.com');
    assert.equal(withNew.status, 200);
    assert.equal(withNew.json.entries?.[0]?.password, SECRET);
  });

  await step('Fiksni port: ponovno vezanje, perzistencija i fallback na zauzeti port', async () => {
    const infoBefore = getBridgeInfo();
    const fixed = await freePort();
    const configured = await configureBridgePort(session, dir, fixed);
    assert.equal(configured.preferredPort, fixed);
    assert.equal(configured.port, fixed);
    assert.equal(configured.token, infoBefore.token, 'promjena porta ne mijenja token');
    const cfg = JSON.parse(await readFile(join(dir, 'qpass-bridge.json'), 'utf8')) as { port: number };
    assert.equal(cfg.port, fixed);
    const tokenFile = await readFile(join(dir, 'bridge-token'), 'utf8');
    assert.equal(tokenFile, `${fixed}\n${configured.token}\n`);

    const onFixed = await match(fixed, configured.token!, 'github.com');
    assert.equal(onFixed.status, 200);
    const onOldPort = await match(infoBefore.port!, configured.token!, 'github.com').catch(() => null);
    assert.ok(onOldPort === null || onOldPort.status !== 200, 'stari port više ne služi');

    // Zauzet port -> fallback na slučajan port, most i dalje radi.
    const blocker = await occupyPort();
    try {
      const fallback = await configureBridgePort(session, dir, blocker.port);
      assert.equal(fallback.preferredPort, blocker.port);
      assert.ok(fallback.port && fallback.port !== blocker.port, 'zauzeti port mora pasti na slučajan');
      const res = await match(fallback.port!, fallback.token!, 'github.com');
      assert.equal(res.status, 200);
    } finally {
      await blocker.close();
    }

    const randomAgain = await configureBridgePort(session, dir, null);
    assert.equal(randomAgain.preferredPort, null);
    assert.ok(randomAgain.port && randomAgain.port > 0);
  });

  await step('Perzistencija odobrenja kroz restart i poništavanje odobrenja', async () => {
    await stopBridge();
    const restarted = await startBridge(session, dir, options);
    assert.equal(restarted.approvedCount, 1);
    assert.equal(getBridgeInfo().approvedCount, 1);

    const before = requests.length;
    const approvedRes = await match(restarted.port!, restarted.token!, 'github.com');
    assert.equal(approvedRes.status, 200);
    assert.equal(requests.length, before, 'odobrenje preživi restart');

    const cleared = await clearBridgeApprovals(dir);
    assert.equal(cleared.approvedCount, 0);
    const afterClear = match(restarted.port!, restarted.token!, 'github.com');
    await waitFor(() => requests.length === before + 1);
    resolveBridgeConfirmation(requests[before]!.id, 'deny');
    assert.equal((await afterClear).status, 403);
  });

  console.log('\nSvi testovi lokalnog mosta prošli. ✔');
} catch (err) {
  console.error('\nTestovi lokalnog mosta nisu prošli:', err);
  process.exitCode = 1;
} finally {
  await stopBridge().catch(() => undefined);
  session.lock('quit');
  await rm(dir, { recursive: true, force: true });
}
