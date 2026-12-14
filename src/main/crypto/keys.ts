/**
 * Hijerarhija ključeva (hibridna PQC shema) — Reconnect Vault v1
 *
 *   masterKey   = Argon2id(lozinka, salt)
 *   kekPw       = HKDF(masterKey, salt, "kek-password")
 *   skWrapKey   = HKDF(masterKey, salt, "mlkem-sk-wrap")
 *   sk_enc      = XChaCha20-Poly1305(skWrapKey, ML-KEM.sk, AAD = label || pk)
 *   (ct, ss)    = ML-KEM-768.Encapsulate(pk)
 *   KEK         = HKDF(kekPw || ss, salt, "kek-hybrid")
 *   DEK_enc     = XChaCha20-Poly1305(KEK, DEK, AAD = label || pk || ct)
 *   payload     = XChaCha20-Poly1305(DEK, JSON(sef), AAD = točni bajtovi zaglavlja datoteke)
 *
 * DEK je nasumičan 256-bitni ključ; mijenja se pri svakoj promjeni master lozinke.
 */
import { AAD_LABEL, ARGON2_DEFAULTS, HKDF_INFO, KEY_LEN, SALT_LEN } from './constants.js';
import { deriveMasterKey, hkdf, type Argon2Params } from './kdf.js';
import { open, seal } from './aead.js';
import { KEM_ALG, kemDecapsulate, kemEncapsulate, kemKeygen } from './pqc.js';
import { concatBytes, fromB64, toB64, utf8Encode } from './encoding.js';
import { randomBytes } from './random.js';
import { wipe } from './memory.js';

export interface WrappedB64 {
  nonce: string;
  ct: string;
}

export interface KeyMaterialHeader {
  kdf: { alg: 'argon2id'; memoryKiB: number; iterations: number; parallelism: number; salt: string };
  pqc: { alg: typeof KEM_ALG; publicKey: string; wrappedSecretKey: WrappedB64; kemCiphertext: string };
  dek: { alg: 'XChaCha20-Poly1305'; wrapped: WrappedB64 };
}

const skAad = (pk: Uint8Array) => concatBytes(utf8Encode(AAD_LABEL.skWrap), pk);
const dekAad = (pk: Uint8Array, kemCt: Uint8Array) => concatBytes(utf8Encode(AAD_LABEL.dekWrap), pk, kemCt);

/**
 * Izgrađuje novi ključni materijal koji štiti zadani DEK.
 * Koristi se pri kreiranju sefa i pri promjeni master lozinke.
 */
export async function buildKeyMaterial(
  password: Uint8Array,
  dek: Uint8Array,
  params: Argon2Params = ARGON2_DEFAULTS,
): Promise<KeyMaterialHeader> {
  if (dek.byteLength !== KEY_LEN) throw new Error('DEK mora imati 32 bajta.');
  const salt = randomBytes(SALT_LEN);
  const masterKey = await deriveMasterKey(password, salt, params);

  let kekPw: Uint8Array | undefined;
  let skWrapKey: Uint8Array | undefined;
  let secretKey: Uint8Array | undefined;
  let sharedSecret: Uint8Array | undefined;
  let hybridIkm: Uint8Array | undefined;
  let kek: Uint8Array | undefined;

  try {
    kekPw = hkdf(masterKey, salt, HKDF_INFO.kekPassword);
    skWrapKey = hkdf(masterKey, salt, HKDF_INFO.skWrap);

    const kp = kemKeygen();
    secretKey = kp.secretKey;
    const wrappedSk = seal(skWrapKey, secretKey, skAad(kp.publicKey));

    const enc = kemEncapsulate(kp.publicKey);
    sharedSecret = enc.sharedSecret;

    hybridIkm = concatBytes(kekPw, sharedSecret);
    kek = hkdf(hybridIkm, salt, HKDF_INFO.kekHybrid);
    const wrappedDek = seal(kek, dek, dekAad(kp.publicKey, enc.cipherText));

    return {
      kdf: { alg: 'argon2id', ...params, salt: toB64(salt) },
      pqc: {
        alg: KEM_ALG,
        publicKey: toB64(kp.publicKey),
        wrappedSecretKey: { nonce: toB64(wrappedSk.nonce), ct: toB64(wrappedSk.ct) },
        kemCiphertext: toB64(enc.cipherText),
      },
      dek: { alg: 'XChaCha20-Poly1305', wrapped: { nonce: toB64(wrappedDek.nonce), ct: toB64(wrappedDek.ct) } },
    };
  } finally {
    wipe(masterKey, kekPw, skWrapKey, secretKey, sharedSecret, hybridIkm, kek);
  }
}

/** Iz lozinke i zaglavlja rekonstruira DEK. Baca DecryptionError za krivu lozinku. */
export async function unwrapDek(password: Uint8Array, km: KeyMaterialHeader): Promise<Uint8Array> {
  const params: Argon2Params = {
    memoryKiB: km.kdf.memoryKiB,
    iterations: km.kdf.iterations,
    parallelism: km.kdf.parallelism,
  };
  const salt = fromB64(km.kdf.salt);
  const pk = fromB64(km.pqc.publicKey);
  const kemCt = fromB64(km.pqc.kemCiphertext);
  const masterKey = await deriveMasterKey(password, salt, params);

  let kekPw: Uint8Array | undefined;
  let skWrapKey: Uint8Array | undefined;
  let secretKey: Uint8Array | undefined;
  let sharedSecret: Uint8Array | undefined;
  let hybridIkm: Uint8Array | undefined;
  let kek: Uint8Array | undefined;

  try {
    kekPw = hkdf(masterKey, salt, HKDF_INFO.kekPassword);
    skWrapKey = hkdf(masterKey, salt, HKDF_INFO.skWrap);

    // Kriva lozinka pada ovdje (Poly1305 tag ne odgovara).
    secretKey = open(
      skWrapKey,
      fromB64(km.pqc.wrappedSecretKey.nonce),
      fromB64(km.pqc.wrappedSecretKey.ct),
      skAad(pk),
    );
    sharedSecret = kemDecapsulate(kemCt, secretKey);
    hybridIkm = concatBytes(kekPw, sharedSecret);
    kek = hkdf(hybridIkm, salt, HKDF_INFO.kekHybrid);

    return open(kek, fromB64(km.dek.wrapped.nonce), fromB64(km.dek.wrapped.ct), dekAad(pk, kemCt));
  } finally {
    wipe(masterKey, kekPw, skWrapKey, secretKey, sharedSecret, hybridIkm, kek);
  }
}
