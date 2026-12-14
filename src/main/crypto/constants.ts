/**
 * QPass — kriptografske konstante.
 * Autor: Reconnect Dev
 */

/** Magični potpis datoteke sefa (zadnja ekstenzija: .qpass; stari .qvault i .recdat se čitaju) */
export const MAGIC = Buffer.from('RECDAT', 'ascii');
export const FORMAT_VERSION = 1;

export const KEY_LEN = 32; // 256-bitni ključevi (Groverov algoritam -> efektivno 128 bita PQ sigurnosti)
export const SALT_LEN = 32;
export const XNONCE_LEN = 24; // XChaCha20 — 192-bitni nonce, siguran za nasumično generiranje
export const AEAD_TAG_LEN = 16;

/**
 * Zadani Argon2id parametri (memorija u KiB).
 * 128 MiB / 3 iteracije — iznad OWASP minimuma, ~0.5–1.5 s na prosječnom desktopu.
 */
export const ARGON2_DEFAULTS = {
  memoryKiB: 131_072,
  iterations: 3,
  parallelism: 1,
} as const;

/**
 * Granice koje se provjeravaju PRIJE derivacije: donja štiti od degradiranih
 * parametara u izmijenjenoj datoteci, gornja od DoS-a (alokacija GB memorije).
 */
export const ARGON2_LIMITS = {
  minMemoryKiB: 65_536,
  maxMemoryKiB: 1_048_576,
  minIterations: 2,
  maxIterations: 20,
  maxParallelism: 16,
} as const;

/** HKDF "info" oznake — domenska separacija svakog izvedenog ključa. */
export const HKDF_INFO = {
  kekPassword: 'reconnect-dev/recdat/v1/kek-password',
  skWrap: 'reconnect-dev/recdat/v1/mlkem-sk-wrap',
  kekHybrid: 'reconnect-dev/recdat/v1/kek-hybrid',
} as const;

/** AAD prefiksi za omotane ključeve. */
export const AAD_LABEL = {
  skWrap: 'recdat/v1/aad/mlkem-secret-key',
  dekWrap: 'recdat/v1/aad/dek',
} as const;

export const MAX_HEADER_BYTES = 64 * 1024;
export const MAX_VAULT_FILE_BYTES = 128 * 1024 * 1024;
