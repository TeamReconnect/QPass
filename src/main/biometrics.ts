/**
 * Biometrijsko otključavanje (Windows Hello / macOS TouchID).
 *
 * Princip: biometrija NE čuva lozinku. Nakon prve prijave Master lozinkom
 * DEK sefa (32B) kopira se u lokalni sigurnosni spremnik zaštićen
 * Electron safeStorage-om (DPAPI na Windowsu / Keychain na macOS-u).
 * Biometrijska potvrda (promptTouchID / WebAuthn platform) samo dopušta
 * čitanje tog spremnika — fallback na Master lozinku uvijek ostaje.
 *
 * U portable modu biometrija je UVIJEK onemogućena (bez traga na host računalu).
 */
import { readFileSync, existsSync, unlinkSync, writeFileSync, chmodSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { safeStorage, systemPreferences } from 'electron';
import { randomBytes } from './crypto/random.js';
import { wipe } from './crypto/memory.js';
import { biometricsAllowed } from './portable.js';
import { KEY_LEN } from './crypto/constants.js';

const STORE_FILE = 'qpass-biometric.bin';
const STORE_VERSION = 1;

function storePath(userDataDir: string): string {
  return join(userDataDir, STORE_FILE);
}

export function isBiometricAvailable(): boolean {
  if (!biometricsAllowed()) return false;
  try {
    if (process.platform === 'darwin') return systemPreferences.canPromptTouchID();
    return true;
  } catch {
    return false;
  }
}

/**
 * OS-level potvrda prisutnosti korisnika.
 * macOS: promptTouchID. Windows: WebAuthn platformAuthenticator u rendereru
 * (Windows Hello) — ovdje provjeravamo samo dostupnost safeStorage/DPAPI-a.
 */
export async function promptBiometric(): Promise<boolean> {
  if (!isBiometricAvailable()) return false;
  if (process.platform === 'darwin') {
    try {
      await systemPreferences.promptTouchID('Potvrdite identitet za otključavanje QPassa');
      return true;
    } catch {
      return false;
    }
  }
  try {
    return await safeStorage.isAsyncEncryptionAvailable();
  } catch {
    return false;
  }
}

/**
 * Sprema DEK zaštićen safeStorage-om. Poziva se samo kad je korisnik
 * otključan Master lozinkom i izričito omogućio biometriju.
 */
export function enableBiometric(userDataDir: string, dek: Uint8Array): boolean {
  if (!biometricsAllowed() || dek.byteLength !== KEY_LEN) return false;
  const target = storePath(userDataDir);
  const tmp = `${target}.${Buffer.from(randomBytes(6)).toString('hex')}.tmp`;
  try {
    const enc = safeStorage.encryptString(JSON.stringify({ v: STORE_VERSION, ct: Buffer.from(dek).toString('base64') }));
    writeFileSync(tmp, enc, { mode: 0o600 });
    try {
      chmodSync(tmp, 0o600);
    } catch {
      /* Windows ne podržava chmod */
    }
    renameSync(tmp, target);
    return true;
  } catch {
    try {
      if (existsSync(tmp)) unlinkSync(tmp);
    } catch {
      /* ignore */
    }
    return false;
  }
}

/** Postoji li spremnik za brzo otključavanje na disku (bez čitanja sadržaja). */
export function hasBiometricStore(userDataDir: string): boolean {
  return existsSync(storePath(userDataDir));
}

/** Čita i dešifrira spremljeni DEK; vraća null ako nema spremljenog ključa. */
export function readBiometricDek(userDataDir: string): Uint8Array | null {
  if (!biometricsAllowed()) return null;
  try {
    const p = storePath(userDataDir);
    if (!existsSync(p)) return null;
    const blob = JSON.parse(safeStorage.decryptString(readFileSync(p))) as { v: number; ct: string };
    if (blob.v !== STORE_VERSION) throw new Error('stara verzija spremnika');
    const dek = new Uint8Array(Buffer.from(blob.ct, 'base64'));
    if (dek.byteLength !== KEY_LEN) throw new Error('neispravna duljina DEK-a');
    return dek;
  } catch {
    return null;
  }
}

export function disableBiometric(userDataDir: string): void {
  try {
    const p = storePath(userDataDir);
    if (existsSync(p)) unlinkSync(p);
  } catch {
    /* ignore */
  }
}

export function biometricEnabled(userDataDir: string): boolean {
  return readBiometricDek(userDataDir) !== null;
}

/** Pomoćnik za main proces — nulira privremeni secret. */
export function wipeSecret(b: Uint8Array | null | undefined): void {
  wipe(b);
}
