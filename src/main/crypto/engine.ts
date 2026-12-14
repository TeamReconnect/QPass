/**
 * QPass — kriptografski engine (crypto/engine.ts)
 *
 * Jedinstvena ulazna točka za cijeli kriptografski sloj:
 *   Argon2id (hash-wasm) → ML-KEM-768 (@noble/post-quantum) →
 *   XChaCha20-Poly1305 (@noble/ciphers) + CSPRNG + zeroing.
 *
 * Implementacija je namjerno zadržana u zasebnim modulima (aead, kdf, keys,
 * pqc, memory, encoding, constants, random) radi lakše revizije i testiranja;
 * ovaj barrel ih izlaže pod jednim imenom, kako struktura odgovara dijagramu.
 *
 * ⚠️  KRIPTOGRAFSKA NEPROMJENJIVOST: ovaj modul samo re-eksportira. Ne mijenjati
 * Argon2id parametre, ML-KEM-768 wrapping, XChaCha20-Poly1305 ni RECDAT AAD.
 */
export { MAGIC, FORMAT_VERSION, KEY_LEN, SALT_LEN, XNONCE_LEN, AEAD_TAG_LEN, ARGON2_DEFAULTS, ARGON2_LIMITS, HKDF_INFO, AAD_LABEL, MAX_HEADER_BYTES, MAX_VAULT_FILE_BYTES } from './constants.js';
export { DecryptionError, seal, sealWithNonce, open, type Sealed } from './aead.js';
export { assertArgon2Params, deriveMasterKey, hkdf, type Argon2Params } from './kdf.js';
export { buildKeyMaterial, unwrapDek, type KeyMaterialHeader, type WrappedB64 } from './keys.js';
export { KEM_ALG, kemKeygen, kemEncapsulate, kemDecapsulate, type KemKeyPair } from './pqc.js';
export { wipe, withSecret, passwordToBytes } from './memory.js';
export { toB64, fromB64, concatBytes, utf8Encode, utf8Decode } from './encoding.js';
export { randomBytes } from './random.js';
