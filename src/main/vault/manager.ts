/**
 * Kreiranje, otključavanje, spremanje i promjena lozinke sefa (.qpass / RECDAT).
 */
import { access, readFile, stat } from 'node:fs/promises';
import { KEY_LEN, MAX_VAULT_FILE_BYTES, XNONCE_LEN } from '../crypto/constants.js';
import { buildKeyMaterial, unwrapDek, type KeyMaterialHeader } from '../crypto/keys.js';
import { open, sealWithNonce } from '../crypto/aead.js';
import { fromB64, toB64, utf8Decode, utf8Encode } from '../crypto/encoding.js';
import { randomBytes } from '../crypto/random.js';
import { wipe } from '../crypto/memory.js';
import { buildPrefix, decodeFile, encodeFile, VaultFormatError, type VaultHeader } from './format.js';
import { createEmptyVaultData, VaultDataSchema, type VaultData } from './types.js';
import { writeFileAtomic } from './fs-atomic.js';
import { masterPasswordPolicyMessage } from '../../shared/password-policy.js';
import { assertSupportedVaultExtension } from '../../shared/vault-file.js';

export const APP_SIGNATURE = 'QPass — Autor: Reconnect Dev';

export class MasterPasswordPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MasterPasswordPolicyError';
  }
}

/**
 * Posljednja obrana u vault sloju: ni izravni poziv (bez IPC-a) ne smije
 * kreirati sef niti rotirati ključ sa slabom Master lozikom.
 */
function assertStrongMasterPassword(password: Uint8Array): void {
  let text: string;
  try {
    text = utf8Decode(password);
  } catch {
    throw new MasterPasswordPolicyError('Master lozinka sadrži nevažeće znakove.');
  }
  const message = masterPasswordPolicyMessage(text);
  if (message) throw new MasterPasswordPolicyError(message);
}

export interface UnlockedVault {
  filePath: string;
  dek: Uint8Array;
  header: VaultHeader;
  data: VaultData;
}

function newHeader(keys: KeyMaterialHeader, createdAt = new Date().toISOString()): VaultHeader {
  return {
    format: 'recdat',
    version: 1,
    app: APP_SIGNATURE,
    createdAt,
    updatedAt: createdAt,
    keys,
    payload: { alg: 'XChaCha20-Poly1305', nonce: '' },
  };
}

/** Sinkrono šifriranje — DEK se ne može nulirati (zaključavanjem) usred operacije. */
function encryptVault(v: UnlockedVault): Buffer {
  const nonce = randomBytes(XNONCE_LEN);
  v.header = {
    ...v.header,
    updatedAt: new Date().toISOString(),
    payload: { alg: 'XChaCha20-Poly1305', nonce: toB64(nonce) },
  };
  const prefix = buildPrefix(v.header);
  const plaintext = utf8Encode(JSON.stringify(v.data));
  try {
    return encodeFile(prefix, sealWithNonce(v.dek, nonce, plaintext, prefix));
  } finally {
    wipe(plaintext);
  }
}

export async function saveVault(v: UnlockedVault): Promise<void> {
  if (v.dek.byteLength !== KEY_LEN || v.dek.every((b) => b === 0)) {
    throw new Error('Sef je zaključan — spremanje odbijeno.');
  }
  await writeFileAtomic(v.filePath, encryptVault(v));
}

export async function vaultExists(filePath: string): Promise<boolean> {
  return access(filePath).then(
    () => true,
    () => false,
  );
}

export async function createVault(filePath: string, password: Uint8Array): Promise<UnlockedVault> {
  assertStrongMasterPassword(password);
  if (await vaultExists(filePath)) {
    throw new Error('Na toj putanji već postoji sef. Odaberite drugu putanju ili otključajte postojeći.');
  }
  const dek = randomBytes(KEY_LEN);
  try {
    const keys = await buildKeyMaterial(password, dek);
    const vault: UnlockedVault = { filePath, dek, header: newHeader(keys), data: createEmptyVaultData() };
    await saveVault(vault);
    return vault;
  } catch (err) {
    wipe(dek);
    throw err;
  }
}

export async function unlockVault(filePath: string, password: Uint8Array): Promise<UnlockedVault> {
  assertSupportedVaultExtension(filePath);
  const info = await stat(filePath);
  if (info.size > MAX_VAULT_FILE_BYTES) throw new VaultFormatError('datoteka je prevelika');

  const { header, prefix, ciphertext } = decodeFile(await readFile(filePath));
  const dek = await unwrapDek(password, header.keys);

  let plaintext: Uint8Array | undefined;
  try {
    plaintext = open(dek, fromB64(header.payload.nonce), ciphertext, prefix);
    const data = VaultDataSchema.parse(JSON.parse(utf8Decode(plaintext)));
    return { filePath, dek, header, data };
  } catch (err) {
    wipe(dek);
    throw err;
  } finally {
    wipe(plaintext);
  }
}

/**
 * Otključavanje s unaprijed izvedenim DEK-om (biometrijski put).
 * DEK se NE nulira u finally — vlasništvo prelazi na pozivatelja/sesiju.
 */
export async function unlockVaultWithDek(filePath: string, dek: Uint8Array): Promise<UnlockedVault> {
  assertSupportedVaultExtension(filePath);
  const info = await stat(filePath);
  if (info.size > MAX_VAULT_FILE_BYTES) throw new VaultFormatError('datoteka je prevelika');

  const { header, prefix, ciphertext } = decodeFile(await readFile(filePath));
  let plaintext: Uint8Array | undefined;
  try {
    plaintext = open(dek, fromB64(header.payload.nonce), ciphertext, prefix);
    const data = VaultDataSchema.parse(JSON.parse(utf8Decode(plaintext)));
    return { filePath, dek, header, data };
  } finally {
    wipe(plaintext);
  }
}

/**
 * Promjena master lozinke: novi salt, novi ML-KEM par ključeva i NOVI DEK.
 * Rotacija DEK-a znači da kompromitirana stara lozinka + stara kopija datoteke
 * ne otključavaju novu verziju sefa.
 */
export async function rekeyVault(v: UnlockedVault, newPassword: Uint8Array): Promise<void> {
  assertStrongMasterPassword(newPassword);
  const newDek = randomBytes(KEY_LEN);
  const oldDek = v.dek;
  const oldHeader = v.header;
  try {
    const keys = await buildKeyMaterial(newPassword, newDek);
    v.dek = newDek;
    v.header = newHeader(keys, oldHeader.createdAt);
    await saveVault(v);
    wipe(oldDek);
  } catch (err) {
    v.dek = oldDek;
    v.header = oldHeader;
    wipe(newDek);
    throw err;
  }
}
