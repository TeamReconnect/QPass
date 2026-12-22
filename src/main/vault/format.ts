/**
 * Binarni format datoteke sefa (.qpass)
 *
 *   [0..5]   "RECDAT"           magični potpis
 *   [6]      u8                 verzija formata
 *   [7..10]  u32 BE             duljina JSON zaglavlja (N)
 *   [11..]   N bajtova          JSON zaglavlje (KDF, PQC, omotani DEK, nonce)
 *   [...]    ostatak            XChaCha20-Poly1305 ciphertext + tag
 *
 * Cijeli prefiks (potpis + verzija + duljina + zaglavlje) koristi se kao AAD,
 * pa svaka izmjena zaglavlja poništava autentikaciju sadržaja.
 */
import { z } from 'zod';
import { AEAD_TAG_LEN, FORMAT_VERSION, MAGIC, MAX_HEADER_BYTES } from '../crypto/constants.js';

const PREFIX_FIXED = MAGIC.length + 1 + 4;

const b64 = z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(8192);
const wrapped = z.object({ nonce: b64, ct: b64 }).strict();

export const VaultHeaderSchema = z
  .object({
    format: z.literal('recdat'),
    version: z.literal(1),
    app: z.string().max(128),
    createdAt: z.string().max(64),
    updatedAt: z.string().max(64),
    keys: z
      .object({
        kdf: z
          .object({
            alg: z.literal('argon2id'),
            memoryKiB: z.number().int(),
            iterations: z.number().int(),
            parallelism: z.number().int(),
            salt: b64,
          })
          .strict(),
        pqc: z
          .object({
            alg: z.literal('ML-KEM-768'),
            publicKey: b64,
            wrappedSecretKey: wrapped,
            kemCiphertext: b64,
          })
          .strict(),
        dek: z.object({ alg: z.literal('XChaCha20-Poly1305'), wrapped }).strict(),
      })
      .strict(),
    payload: z.object({ alg: z.literal('XChaCha20-Poly1305'), nonce: b64 }).strict(),
  })
  .strict();

export type VaultHeader = z.infer<typeof VaultHeaderSchema>;

export class VaultFormatError extends Error {
  constructor(msg: string) {
    super(`Neispravna datoteka sefa: ${msg}`);
    this.name = 'VaultFormatError';
  }
}

/** Serijalizira prefiks datoteke; vraćeni bajtovi su ujedno AAD za sadržaj. */
export function buildPrefix(header: VaultHeader): Uint8Array {
  const json = Buffer.from(JSON.stringify(header), 'utf8');
  if (json.length > MAX_HEADER_BYTES) throw new VaultFormatError('zaglavlje je preveliko');
  const out = Buffer.alloc(PREFIX_FIXED + json.length);
  MAGIC.copy(out, 0);
  out.writeUInt8(FORMAT_VERSION, MAGIC.length);
  out.writeUInt32BE(json.length, MAGIC.length + 1);
  json.copy(out, PREFIX_FIXED);
  return new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
}

export function encodeFile(prefix: Uint8Array, ciphertext: Uint8Array): Buffer {
  return Buffer.concat([prefix, ciphertext]);
}

export function decodeFile(buf: Buffer): { header: VaultHeader; prefix: Uint8Array; ciphertext: Uint8Array } {
  if (buf.length < PREFIX_FIXED + 2 + AEAD_TAG_LEN) throw new VaultFormatError('datoteka je prekratka');
  if (!buf.subarray(0, MAGIC.length).equals(MAGIC)) throw new VaultFormatError('nije Reconnect Vault datoteka');

  const version = buf.readUInt8(MAGIC.length);
  if (version !== FORMAT_VERSION) throw new VaultFormatError(`nepodržana verzija formata (${version})`);

  const headerLen = buf.readUInt32BE(MAGIC.length + 1);
  if (headerLen > MAX_HEADER_BYTES || PREFIX_FIXED + headerLen + AEAD_TAG_LEN > buf.length) {
    throw new VaultFormatError('neispravna duljina zaglavlja');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(buf.subarray(PREFIX_FIXED, PREFIX_FIXED + headerLen).toString('utf8'));
  } catch {
    throw new VaultFormatError('zaglavlje nije valjani JSON');
  }
  const result = VaultHeaderSchema.safeParse(parsed);
  if (!result.success) throw new VaultFormatError('zaglavlje ne odgovara shemi');

  // AAD = točni bajtovi s diska (ne ponovno serijalizirani JSON).
  const prefix = new Uint8Array(buf.subarray(0, PREFIX_FIXED + headerLen));
  const ciphertext = new Uint8Array(buf.subarray(PREFIX_FIXED + headerLen));
  return { header: result.data, prefix, ciphertext };
}
