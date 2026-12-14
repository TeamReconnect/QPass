/**
 * Post-kvantni KEM: ML-KEM-768 (FIPS 203, NIST kategorija 3).
 * Implementacija: @noble/post-quantum (čisti TypeScript, bez nativnih ovisnosti).
 */
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { randomBytes } from './random.js';
import { wipe } from './memory.js';

export const KEM_ALG = 'ML-KEM-768' as const;

export interface KemKeyPair {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
}

export function kemKeygen(): KemKeyPair {
  const seed = randomBytes(64);
  try {
    const { publicKey, secretKey } = ml_kem768.keygen(seed);
    return { publicKey, secretKey };
  } finally {
    wipe(seed);
  }
}

export function kemEncapsulate(publicKey: Uint8Array): { cipherText: Uint8Array; sharedSecret: Uint8Array } {
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(publicKey);
  return { cipherText, sharedSecret };
}

/**
 * ML-KEM koristi "implicit rejection": neispravan ciphertext ne baca grešku nego
 * vraća pseudo-nasumičnu tajnu. Neuspjeh se zato otkriva tek na AEAD koraku (DEK).
 */
export function kemDecapsulate(cipherText: Uint8Array, secretKey: Uint8Array): Uint8Array {
  return ml_kem768.decapsulate(cipherText, secretKey);
}
