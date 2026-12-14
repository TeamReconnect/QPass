/**
 * Derivacija ključeva: Argon2id (lozinka -> master ključ) + HKDF-SHA256 (podključevi).
 */
import { argon2id } from 'hash-wasm';
import { hkdfSync } from 'node:crypto';
import { ARGON2_LIMITS, KEY_LEN } from './constants.js';

export interface Argon2Params {
  memoryKiB: number;
  iterations: number;
  parallelism: number;
}

export function assertArgon2Params(p: Argon2Params): void {
  const valid =
    Number.isInteger(p.memoryKiB) &&
    Number.isInteger(p.iterations) &&
    Number.isInteger(p.parallelism) &&
    p.memoryKiB >= ARGON2_LIMITS.minMemoryKiB &&
    p.memoryKiB <= ARGON2_LIMITS.maxMemoryKiB &&
    p.iterations >= ARGON2_LIMITS.minIterations &&
    p.iterations <= ARGON2_LIMITS.maxIterations &&
    p.parallelism >= 1 &&
    p.parallelism <= ARGON2_LIMITS.maxParallelism;
  if (!valid) {
    throw new Error('Nevažeći ili nesigurni Argon2id parametri u zaglavlju sefa.');
  }
}

/** Argon2id(lozinka, salt) -> 256-bitni master ključ. */
export async function deriveMasterKey(
  password: Uint8Array,
  salt: Uint8Array,
  params: Argon2Params,
): Promise<Uint8Array> {
  assertArgon2Params(params);
  if (password.byteLength === 0) throw new Error('Master lozinka ne smije biti prazna.');
  return argon2id({
    password,
    salt,
    memorySize: params.memoryKiB,
    iterations: params.iterations,
    parallelism: params.parallelism,
    hashLength: KEY_LEN,
    outputType: 'binary',
  });
}

/** HKDF-SHA256 s domenskom separacijom preko `info`. */
export function hkdf(ikm: Uint8Array, salt: Uint8Array, info: string, length = KEY_LEN): Uint8Array {
  return new Uint8Array(hkdfSync('sha256', ikm, salt, info, length));
}
