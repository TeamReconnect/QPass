import { wipe } from './memory.js';

export function toB64(u: Uint8Array): string {
  return Buffer.from(u.buffer, u.byteOffset, u.byteLength).toString('base64');
}

export function fromB64(s: string): Uint8Array {
  const tmp = Buffer.from(s, 'base64');
  const out = new Uint8Array(tmp.length);
  out.set(tmp);
  wipe(tmp);
  return out;
}

export function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

export const utf8Encode = (s: string): Uint8Array => new TextEncoder().encode(s);
export const utf8Decode = (u: Uint8Array): string => new TextDecoder('utf-8', { fatal: true }).decode(u);
