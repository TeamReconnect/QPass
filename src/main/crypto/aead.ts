/**
 * Autentificirana simetrična enkripcija: XChaCha20-Poly1305.
 * 192-bitni nonce omogućuje sigurno nasumično generiranje nonce-a pri svakom spremanju.
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { KEY_LEN, XNONCE_LEN } from './constants.js';
import { randomBytes } from './random.js';

export interface Sealed {
  nonce: Uint8Array;
  ct: Uint8Array;
}

export class DecryptionError extends Error {
  constructor() {
    super('Otključavanje nije uspjelo: pogrešna lozinka ili je datoteka oštećena/izmijenjena.');
    this.name = 'DecryptionError';
  }
}

function assertKeyNonce(key: Uint8Array, nonce: Uint8Array): void {
  if (key.byteLength !== KEY_LEN) throw new Error('Neispravna duljina ključa.');
  if (nonce.byteLength !== XNONCE_LEN) throw new Error('Neispravna duljina nonce-a.');
}

export function sealWithNonce(
  key: Uint8Array,
  nonce: Uint8Array,
  plaintext: Uint8Array,
  aad?: Uint8Array,
): Uint8Array {
  assertKeyNonce(key, nonce);
  return xchacha20poly1305(key, nonce, aad).encrypt(plaintext);
}

export function seal(key: Uint8Array, plaintext: Uint8Array, aad?: Uint8Array): Sealed {
  const nonce = randomBytes(XNONCE_LEN);
  return { nonce, ct: sealWithNonce(key, nonce, plaintext, aad) };
}

export function open(key: Uint8Array, nonce: Uint8Array, ct: Uint8Array, aad?: Uint8Array): Uint8Array {
  assertKeyNonce(key, nonce);
  try {
    return xchacha20poly1305(key, nonce, aad).decrypt(ct);
  } catch {
    throw new DecryptionError();
  }
}
