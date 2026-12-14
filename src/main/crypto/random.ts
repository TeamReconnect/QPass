import { randomFillSync } from 'node:crypto';

/**
 * CSPRNG bajtovi iz OS izvora entropije (getrandom / BCryptGenRandom / SecRandomCopyBytes).
 * Puni se vlastiti spremnik — ne koristi se dijeljeni Buffer pool.
 */
export function randomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  randomFillSync(out);
  return out;
}
