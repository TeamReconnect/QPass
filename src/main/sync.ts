/**
 * QPass — ručni "on-demand" cloud backup (verzija 1.2.2).
 *
 * Prijenos se izvršava ISKLJUČIVO izričitim klikom korisnika (backup:send).
 * U ovom modulu nema tajmera, watchera, hookova pri spremanju sefa ni
 * pozadinske sinkronizacije — uklonjena je i ranija "last write wins" logika.
 *
 * Backup se šalje kao već šifrirana .qpass datoteka (RECDAT zaglavlje,
 * Argon2id + ML-KEM-768 + XChaCha20-Poly1305). Main proces ne rukuje
 * plaintext podacima sefa niti DEK-om pri prijenosu.
 *
 * Tajne (GitHub PAT, WebDAV lozinka) čuvaju se putem Electron safeStorage-a
 * izvan Portable moda. U Portable modu ostaju samo u memoriji sesije —
 * nikad se ne zapisuju na disk računala domaćina niti na USB medij.
 */
import { existsSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { safeStorage } from 'electron';
import {
  BackupConfigureArgs,
  isHttpsWebdavUrl,
  WEBDAV_URL_ERROR,
  type BackupDestination,
  type BackupSendRecord,
  type BackupStatus,
} from '../shared/ipc.js';
import { writeFileAtomic } from './vault/fs-atomic.js';
import { vaultExists } from './vault/manager.js';
import { detectPortable } from './portable.js';

const CONFIG_FILE = 'qpass-backup.json';
const SECRET_FILE = 'qpass-backup-secrets.bin';

type SecretKind = 'github' | 'webdav';
type SecretStore = Partial<Record<SecretKind, string>>;

interface BackupConfig {
  localFolder: string;
  githubOwner: string;
  githubRepo: string;
  githubPath: string;
  webdavUrl: string;
  webdavUser: string;
}

const EMPTY_CONFIG: BackupConfig = {
  localFolder: '',
  githubOwner: '',
  githubRepo: '',
  githubPath: '',
  webdavUrl: '',
  webdavUser: '',
};

/** Pogreška s already-sanitized porukom — nikad ne sadrži token ni lozinku. */
class BackupError extends Error {}

let config: BackupConfig = { ...EMPTY_CONFIG };
let userDataDir: string | null = null;
let lastSend: BackupSendRecord | null = null;
const lastSends: Partial<Record<BackupDestination, BackupSendRecord>> = {};
/** Tajne dostupne u tekućoj sesiji; u Portable modu jedino ovdje. */
const sessionSecrets: SecretStore = {};

function configPath(): string {
  return join(userDataDir!, CONFIG_FILE);
}

function secretPath(): string {
  return join(userDataDir!, SECRET_FILE);
}

function loadConfig(): BackupConfig {
  if (!userDataDir) return { ...EMPTY_CONFIG };
  try {
    const raw = JSON.parse(readFileSync(configPath(), 'utf8')) as Record<string, unknown>;
    const candidate: Record<string, string> = {};
    for (const key of Object.keys(EMPTY_CONFIG) as (keyof BackupConfig)[]) {
      const value = raw[key];
      if (typeof value === 'string' && value.length > 0) candidate[key] = value;
    }
    let parsed: ReturnType<typeof BackupConfigureArgs.parse>;
    try {
      parsed = BackupConfigureArgs.parse(candidate);
    } catch {
      // Stari http:// WebDAV URL (ili korisnik bez URL-a) se odbacuje, ali ostale valjane postavke ostaju.
      delete candidate.webdavUrl;
      delete candidate.webdavUser;
      parsed = BackupConfigureArgs.parse(candidate);
    }
    return {
      localFolder: parsed.localFolder ?? '',
      githubOwner: parsed.githubOwner ?? '',
      githubRepo: parsed.githubRepo ?? '',
      githubPath: parsed.githubPath ?? '',
      webdavUrl: parsed.webdavUrl ?? '',
      webdavUser: parsed.webdavUser ?? '',
    };
  } catch {
    return { ...EMPTY_CONFIG };
  }
}

function persistConfig(): void {
  if (!userDataDir) return;
  const payload: Record<string, string> = {};
  for (const key of Object.keys(config) as (keyof BackupConfig)[]) {
    if (config[key]) payload[key] = config[key];
  }
  void writeFileAtomic(configPath(), Buffer.from(JSON.stringify(payload), 'utf8'), false).catch(() => {
    /* Konfiguracija je nekritična — ne smije blokirati ručni backup. */
  });
}

export function initBackup(userDataPath: string): void {
  userDataDir = userDataPath;
  config = loadConfig();
}

function secretsEncryptionAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

function loadSecretStore(): SecretStore {
  if (!userDataDir || detectPortable().enabled || !secretsEncryptionAvailable()) return {};
  try {
    if (!existsSync(secretPath())) return {};
    const parsed = JSON.parse(safeStorage.decryptString(readFileSync(secretPath()))) as SecretStore;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: SecretStore = {};
    if (typeof parsed.github === 'string') out.github = parsed.github;
    if (typeof parsed.webdav === 'string') out.webdav = parsed.webdav;
    return out;
  } catch {
    return {};
  }
}

function persistSecretStore(store: SecretStore): boolean {
  if (!userDataDir || detectPortable().enabled || !secretsEncryptionAvailable()) return false;
  try {
    const enc = safeStorage.encryptString(JSON.stringify(store));
    writeFileSync(secretPath(), enc, { mode: 0o600 });
    try {
      chmodSync(secretPath(), 0o600);
    } catch {
      /* Windows ne podržava chmod; DPAPI ionako veže podatak uz korisnika. */
    }
    return true;
  } catch {
    return false;
  }
}

function getSecret(kind: SecretKind): string | null {
  if (sessionSecrets[kind]) return sessionSecrets[kind]!;
  const stored = loadSecretStore()[kind];
  if (stored) sessionSecrets[kind] = stored;
  return stored ?? null;
}

/** Sprema tajnu; vraća persisted=false u Portable modu ili bez safeStorage-a. */
export function saveBackupSecret(kind: SecretKind, value: string): { persisted: boolean } {
  sessionSecrets[kind] = value;
  if (detectPortable().enabled) return { persisted: false };
  const store = loadSecretStore();
  store[kind] = value;
  return { persisted: persistSecretStore(store) };
}

function hasSecret(kind: SecretKind): boolean {
  return getSecret(kind) !== null;
}

export function getBackupStatus(): BackupStatus {
  return {
    portable: detectPortable().enabled,
    secretsEncryptionAvailable: secretsEncryptionAvailable(),
    secrets: { github: hasSecret('github'), webdav: hasSecret('webdav') },
    config: { ...config },
    lastSend,
    lastSends: { ...lastSends },
  };
}

export function configureBackup(raw: unknown): BackupStatus {
  const parsed = BackupConfigureArgs.parse(raw);
  config = {
    localFolder: parsed.localFolder ?? '',
    githubOwner: parsed.githubOwner ?? '',
    githubRepo: parsed.githubRepo ?? '',
    githubPath: parsed.githubPath ?? '',
    webdavUrl: parsed.webdavUrl ?? '',
    webdavUser: parsed.webdavUser ?? '',
  };
  persistConfig();
  return getBackupStatus();
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** qpass-backup-YYYY-MM-DD-HHmm.qpass (lokalno vrijeme korisnika). */
function backupFileName(d = new Date()): string {
  return `qpass-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.qpass`;
}

function stamp(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function sendToLocalFolder(vaultFilePath: string): Promise<string> {
  if (!config.localFolder) throw new BackupError('Odaberite ciljnu mapu za backup.');
  const bytes = await readFile(vaultFilePath);
  const base = backupFileName();
  let target = join(config.localFolder, base);
  for (let i = 2; existsSync(target); i++) {
    target = join(config.localFolder, base.replace(/\.qpass$/, `-${i}.qpass`));
  }
  await writeFileAtomic(target, bytes, false);
  return target;
}

async function sendToGithub(vaultFilePath: string): Promise<string> {
  const owner = config.githubOwner;
  const repo = config.githubRepo;
  const path = config.githubPath;
  if (!owner || !repo || !path) throw new BackupError('GitHub odredište nije konfigurirano.');
  const token = getSecret('github');
  if (!token) throw new BackupError('GitHub token nije spremljen. Unesite ga i pritisnite "Spremi token".');

  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const api = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'QPass',
  };

  // Ažuriranje postojeće datoteke zahtijeva njezin trenutačni SHA.
  let sha: string | undefined;
  try {
    const found = await fetch(api, { method: 'GET', headers });
    if (found.ok) {
      const json = (await found.json()) as { sha?: string };
      if (typeof json.sha === 'string') sha = json.sha;
    } else if (found.status !== 404) {
      throw new BackupError(`GitHub dohvat nije uspio (HTTP ${found.status}).`);
    }
  } catch (err) {
    if (err instanceof BackupError) throw err;
    throw new BackupError('GitHub dohvat nije uspio — provjerite mrežu i token.');
  }

  const bytes = await readFile(vaultFilePath);
  const body = JSON.stringify({
    message: `QPass ručni backup ${stamp()}`,
    content: Buffer.from(bytes).toString('base64'),
    ...(sha ? { sha } : {}),
  });

  let res: Response;
  try {
    res = await fetch(api, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body,
    });
  } catch {
    throw new BackupError('GitHub slanje nije uspjelo — provjerite mrežu.');
  }
  if (!res.ok) throw new BackupError(`GitHub slanje nije uspjelo (HTTP ${res.status}).`);
  return `github:${owner}/${repo}/${path}`;
}

async function sendToWebdav(vaultFilePath: string): Promise<string> {
  if (!config.webdavUrl) throw new BackupError('WebDAV URL nije postavljen.');
  // Obrambena provjera prije čitanja lozinke i mrežnog zahtjeva (npr. stari http:// u konfiguraciji).
  if (!isHttpsWebdavUrl(config.webdavUrl)) throw new BackupError(WEBDAV_URL_ERROR);
  const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream' };
  if (config.webdavUser) {
    const password = getSecret('webdav');
    if (!password) throw new BackupError('WebDAV lozinka nije spremljena. Unesite je i pritisnite "Spremi lozinku".');
    const basic = Buffer.from(`${config.webdavUser}:${password}`).toString('base64');
    headers['Authorization'] = `Basic ${basic}`;
  }
  const bytes = await readFile(vaultFilePath);
  let res: Response;
  try {
    res = await fetch(config.webdavUrl, { method: 'PUT', headers, body: bytes });
  } catch {
    throw new BackupError('WebDAV slanje nije uspjelo — provjerite mrežu i URL.');
  }
  if (!res.ok) throw new BackupError(`WebDAV slanje nije uspjelo (HTTP ${res.status}).`);
  return config.webdavUrl;
}

function remember(record: BackupSendRecord): void {
  lastSend = record;
  lastSends[record.destination] = record;
}

/**
 * Jedini okidač prijenosa. Poziva se isključivo iz IPC handlera kojeg
 * renderer javlja nakon izričitog klika korisnika.
 */
export async function backupSend(destination: BackupDestination, vaultFilePath: string): Promise<BackupSendRecord> {
  if (!vaultFilePath) throw new BackupError('Sef nije otključan.');
  if (!(await vaultExists(vaultFilePath))) throw new BackupError('Sef ne postoji — nema što poslati.');

  const at = new Date().toISOString();
  try {
    let target: string;
    switch (destination) {
      case 'local':
        target = await sendToLocalFolder(vaultFilePath);
        break;
      case 'github':
        target = await sendToGithub(vaultFilePath);
        break;
      case 'webdav':
        target = await sendToWebdav(vaultFilePath);
        break;
    }
    const record: BackupSendRecord = { destination, at, ok: true, message: 'Backup uspješno poslan.', target };
    remember(record);
    return record;
  } catch (err) {
    const safe = err instanceof BackupError ? err : new BackupError('Slanje backupa nije uspjelo.');
    const record: BackupSendRecord = { destination, at, ok: false, message: safe.message, target: null };
    remember(record);
    throw safe;
  }
}
