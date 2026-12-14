/**
 * QPass — lokalni parser TOTP izvoznih formata.
 * Autor: Reconnect Dev
 *
 * Podržava:
 *  - otpauth://totp/... (standardni pojedinačni URI)
 *  - otpauth-migration://offline?data=... (Google Authenticator Export QR, protobuf)
 *  - Aegis Authenticator neenkriptirani .json (db.entries)
 *  - 2FAS .2fas / .json (services)
 *  - tekstualne / JSON liste otpauth:// URI-jeva (Ente Auth, Bitwarden, KeePassXC...)
 *
 * Sigurnost: modul ne logira sadržaj, ne koristi mrežu i ne dodiruje disk.
 * Sve se dekodira isključivo u memoriji procesa.
 */

export type TotpAlgorithm = 'SHA1' | 'SHA256' | 'SHA512';
export type TotpAccountSource = 'otpauth' | 'migration' | 'aegis' | '2fas' | 'json' | 'text';

export interface TotpAccount {
  /** Naziv servisa / zapisa (issuer ili naziv računa). */
  title: string;
  issuer: string;
  /** Korisničko ime / naziv računa. */
  account: string;
  /** Base32 tajna (velika slova, bez razmaka i paddinga). */
  secret: string;
  algorithm: TotpAlgorithm;
  digits: number;
  period: number;
  source: TotpAccountSource;
}

export interface TotpParseResult {
  accounts: TotpAccount[];
  /** Broj preskočenih zapisa (npr. HOTP ili nepodržani tip). */
  skipped: number;
}

export type TotpImportErrorCode =
  | 'UNSUPPORTED_QR'
  | 'INVALID_QR'
  | 'UNSUPPORTED_IMAGE'
  | 'IMAGE_LOAD_FAILED'
  | 'CLIPBOARD_UNAVAILABLE'
  | 'NO_IMAGE_IN_CLIPBOARD'
  | 'INVALID_OTPAUTH'
  | 'INVALID_MIGRATION'
  | 'NO_ACCOUNTS'
  | 'UNSUPPORTED_FILE';

/**
 * Greška parsiranja / dekodiranja. Poruka NIKAD ne sadrži tajni ključ,
 * dekodirani payload ni bilo koji dio korisničkog unosa.
 */
export class TotpImportError extends Error {
  readonly code: TotpImportErrorCode;

  constructor(code: TotpImportErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'TotpImportError';
    this.code = code;
  }
}

export function errorCodeOf(err: unknown): TotpImportErrorCode {
  return err instanceof TotpImportError ? err.code : 'NO_ACCOUNTS';
}

// ---------------------------------------------------------------------------
// Base32 / Base64 / UTF-8 pomoćne funkcije (bez Node ili DOM ovisnosti)
// ---------------------------------------------------------------------------

const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Normalizira Base32 tajnu: uklanja razmake/crte/padding i provjerava abecedu. */
export function normalizeBase32(input: string): string | null {
  const cleaned = input.replace(/[\s-]/g, '').replace(/=+$/g, '').toUpperCase();
  if (cleaned.length < 8 || !/^[A-Z2-7]+$/.test(cleaned)) return null;
  return cleaned;
}

/** RFC 4648 Base32 (bez paddinga). */
export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= bits > 0 ? (1 << bits) - 1 : 0;
  }
  if (bits > 0) out += B32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

/** Tolerantno Base64 / Base64URL dekodiranje (bez vanjskih ovisnosti). */
export function decodeBase64(input: string): Uint8Array | null {
  const clean = input
    .trim()
    .replace(/\s+/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .replace(/=+$/g, '');
  if (clean.length === 0 || clean.length % 4 === 1) return null;
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < clean.length; i++) {
    const v = B64_ALPHABET.indexOf(clean[i] ?? '');
    if (v < 0) return null;
    buffer = (buffer << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >>> bits) & 0xff);
      buffer &= bits > 0 ? (1 << bits) - 1 : 0;
    }
  }
  return Uint8Array.from(out);
}

function utf8Decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return s;
  }
}

// ---------------------------------------------------------------------------
// Minimalni protobuf wire-format čitač (varint + length-delimited)
// ---------------------------------------------------------------------------

interface ProtoField {
  field: number;
  wire: number;
  varint?: number;
  bytes?: Uint8Array;
}

function readVarint(buf: Uint8Array, start: number): { value: number; pos: number } | null {
  let value = 0;
  let shift = 0;
  let pos = start;
  while (pos < buf.length && shift <= 63) {
    const b = buf[pos] ?? 0;
    pos += 1;
    value += (b & 0x7f) * 2 ** shift;
    if ((b & 0x80) === 0) return { value, pos };
    shift += 7;
  }
  return null;
}

function readProtoFields(buf: Uint8Array): ProtoField[] | null {
  const fields: ProtoField[] = [];
  let pos = 0;
  while (pos < buf.length) {
    const tag = readVarint(buf, pos);
    if (!tag) return null;
    pos = tag.pos;
    const field = Math.floor(tag.value / 8);
    const wire = tag.value % 8;
    if (field <= 0) return null;
    if (wire === 0) {
      const v = readVarint(buf, pos);
      if (!v) return null;
      fields.push({ field, wire, varint: v.value });
      pos = v.pos;
    } else if (wire === 1) {
      if (pos + 8 > buf.length) return null;
      fields.push({ field, wire, bytes: buf.subarray(pos, pos + 8) });
      pos += 8;
    } else if (wire === 2) {
      const len = readVarint(buf, pos);
      if (!len) return null;
      const end = len.pos + len.value;
      if (len.value < 0 || end > buf.length) return null;
      fields.push({ field, wire, bytes: buf.subarray(len.pos, end) });
      pos = end;
    } else if (wire === 5) {
      if (pos + 4 > buf.length) return null;
      fields.push({ field, wire, bytes: buf.subarray(pos, pos + 4) });
      pos += 4;
    } else {
      return null;
    }
  }
  return fields;
}

// ---------------------------------------------------------------------------
// Normalizacija polja
// ---------------------------------------------------------------------------

function normalizeAlgorithm(raw: string | number | undefined): TotpAlgorithm {
  if (typeof raw === 'number') {
    if (raw === 2) return 'SHA256';
    if (raw === 3) return 'SHA512';
    return 'SHA1';
  }
  const s = (raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s === 'SHA256' || s === 'HMACSHA256') return 'SHA256';
  if (s === 'SHA512' || s === 'HMACSHA512') return 'SHA512';
  return 'SHA1';
}

function normalizeDigits(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (Number.isFinite(n) && n >= 6 && n <= 8) return Math.round(n);
  return 6;
}

function normalizePeriod(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (Number.isFinite(n) && n >= 1 && n <= 300) return Math.round(n);
  return 30;
}

// ---------------------------------------------------------------------------
// otpauth://totp/...
// ---------------------------------------------------------------------------

export function parseOtpAuthUri(uri: string): TotpAccount {
  const trimmed = uri.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new TotpImportError('INVALID_OTPAUTH');
  }
  if (url.protocol !== 'otpauth:') throw new TotpImportError('INVALID_OTPAUTH');
  if (url.hostname.toLowerCase() !== 'totp') throw new TotpImportError('UNSUPPORTED_QR');

  const secret = normalizeBase32(url.searchParams.get('secret') ?? '');
  if (!secret) throw new TotpImportError('INVALID_OTPAUTH');

  const rawLabel = url.pathname.replace(/^\/+/, '');
  let label = rawLabel;
  try {
    label = decodeURIComponent(rawLabel);
  } catch {
    label = rawLabel;
  }
  const colon = label.indexOf(':');
  const labelIssuer = colon >= 0 ? label.slice(0, colon).trim() : '';
  const labelAccount = (colon >= 0 ? label.slice(colon + 1) : label).trim();
  const paramIssuer = (url.searchParams.get('issuer') ?? '').trim();
  const issuer = paramIssuer || labelIssuer;
  const account = labelAccount || label;
  const title = issuer || account || '2FA';

  const digitsRaw = url.searchParams.get('digits');
  const periodRaw = url.searchParams.get('period');

  return {
    title,
    issuer,
    account,
    secret,
    algorithm: normalizeAlgorithm(url.searchParams.get('algorithm') ?? undefined),
    digits: digitsRaw === null ? 6 : normalizeDigits(digitsRaw),
    period: periodRaw === null ? 30 : normalizePeriod(periodRaw),
    source: 'otpauth',
  };
}

// ---------------------------------------------------------------------------
// otpauth-migration://offline?data=... (Google Authenticator protobuf)
//
// message MigrationPayload {
//   repeated OtpParameters otp_parameters = 1;
//   int32 version = 2; int32 batch_size = 3; int32 batch_index = 4; int32 batch_id = 5;
// }
// message OtpParameters {
//   bytes secret = 1; string name = 2; string issuer = 3;
//   Algorithm algorithm = 4;   // 1 SHA1, 2 SHA256, 3 SHA512, 4 MD5
//   DigitCount digits = 5;     // 1 SIX, 2 EIGHT
//   OtpType type = 6;          // 1 HOTP, 2 TOTP
//   int64 counter = 7;
// }
// ---------------------------------------------------------------------------

interface OtpParametersRaw {
  secret: Uint8Array;
  name: string;
  issuer: string;
  algorithm: number;
  digits: number;
  type: number;
}

function parseOtpParameters(bytes: Uint8Array): OtpParametersRaw | null {
  const fields = readProtoFields(bytes);
  if (!fields) return null;
  let secret: Uint8Array | null = null;
  let name = '';
  let issuer = '';
  let algorithm = 0;
  let digits = 0;
  let type = 0;
  for (const f of fields) {
    if (f.field === 1 && f.wire === 2 && f.bytes) secret = f.bytes;
    else if (f.field === 2 && f.wire === 2 && f.bytes) name = utf8Decode(f.bytes);
    else if (f.field === 3 && f.wire === 2 && f.bytes) issuer = utf8Decode(f.bytes);
    else if (f.field === 4 && f.wire === 0) algorithm = f.varint ?? 0;
    else if (f.field === 5 && f.wire === 0) digits = f.varint ?? 0;
    else if (f.field === 6 && f.wire === 0) type = f.varint ?? 0;
  }
  if (!secret || secret.length === 0) return null;
  return { secret, name, issuer, algorithm, digits, type };
}

function migrationAccountFromParams(p: OtpParametersRaw): TotpAccount | null {
  // 1 = HOTP (nije podržan — preskače se); 0 = unspecified, 2 = TOTP.
  if (p.type === 1) return null;
  const secret = normalizeBase32(base32Encode(p.secret));
  if (!secret) return null;

  let issuer = p.issuer.trim();
  let account = p.name.trim();
  const colon = account.indexOf(':');
  if (colon >= 0) {
    const prefix = account.slice(0, colon).trim();
    const rest = account.slice(colon + 1).trim();
    if (!issuer) {
      issuer = prefix;
      account = rest;
    } else if (prefix && issuer.toLowerCase() === prefix.toLowerCase()) {
      account = rest;
    }
  }
  const title = issuer || account || '2FA';
  const digits = p.digits === 2 ? 8 : 6;

  return {
    title,
    issuer,
    account,
    secret,
    algorithm: normalizeAlgorithm(p.algorithm),
    digits,
    period: 30,
    source: 'migration',
  };
}

export function parseGoogleMigrationUri(uri: string): TotpParseResult {
  const trimmed = uri.trim();
  let rawData = '';
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'otpauth-migration:') throw new Error('protocol');
    rawData = url.searchParams.get('data') ?? '';
  } catch {
    const m = /[?&]data=([^&#\s]+)/.exec(trimmed);
    if (!m) throw new TotpImportError('INVALID_MIGRATION');
    try {
      rawData = decodeURIComponent(m[1] ?? '');
    } catch {
      rawData = m[1] ?? '';
    }
  }
  // URLSearchParams pretvara neenkodirani '+' u razmak — vrati ga prije dekodiranja.
  rawData = rawData.replace(/ /g, '+');
  if (!rawData) throw new TotpImportError('INVALID_MIGRATION');

  const bytes = decodeBase64(rawData);
  if (!bytes || bytes.length === 0) throw new TotpImportError('INVALID_MIGRATION');
  const fields = readProtoFields(bytes);
  if (!fields) throw new TotpImportError('INVALID_MIGRATION');

  const accounts: TotpAccount[] = [];
  let skipped = 0;
  for (const f of fields) {
    if (f.field !== 1 || f.wire !== 2 || !f.bytes) continue;
    const params = parseOtpParameters(f.bytes);
    if (!params) {
      skipped += 1;
      continue;
    }
    const acc = migrationAccountFromParams(params);
    if (!acc) {
      skipped += 1;
      continue;
    }
    accounts.push(acc);
  }
  if (accounts.length === 0) {
    throw new TotpImportError(skipped > 0 ? 'NO_ACCOUNTS' : 'INVALID_MIGRATION');
  }
  return { accounts, skipped };
}

// ---------------------------------------------------------------------------
// QR sadržaj (pojedinačni ili grupni)
// ---------------------------------------------------------------------------

export function parseTotpQrContent(content: string): TotpParseResult {
  const text = content.trim();
  if (!text) throw new TotpImportError('UNSUPPORTED_QR');
  const lower = text.toLowerCase();
  if (lower.startsWith('otpauth-migration://')) return parseGoogleMigrationUri(text);
  if (lower.startsWith('otpauth://')) return { accounts: [parseOtpAuthUri(text)], skipped: 0 };
  throw new TotpImportError('UNSUPPORTED_QR');
}

// ---------------------------------------------------------------------------
// JSON / TXT izvozi (Aegis, 2FAS, generičke liste)
// ---------------------------------------------------------------------------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function splitIssuerAccount(name: string, issuer: string): { issuer: string; account: string } {
  const colon = name.indexOf(':');
  if (colon < 0) return { issuer, account: name };
  const prefix = name.slice(0, colon).trim();
  const rest = name.slice(colon + 1).trim();
  if (!issuer) return { issuer: prefix, account: rest };
  if (prefix && prefix.toLowerCase() === issuer.toLowerCase()) return { issuer, account: rest };
  return { issuer, account: name };
}

function combineResults(results: TotpParseResult[]): TotpParseResult {
  const accounts: TotpAccount[] = [];
  let skipped = 0;
  for (const r of results) {
    accounts.push(...r.accounts);
    skipped += r.skipped;
  }
  return { accounts, skipped };
}

function parseAegis(json: Record<string, unknown>): TotpParseResult | null {
  const db = json['db'];
  if (!isRecord(db) || !Array.isArray(db['entries'])) return null;
  const accounts: TotpAccount[] = [];
  let skipped = 0;
  for (const raw of db['entries']) {
    if (!isRecord(raw)) {
      skipped += 1;
      continue;
    }
    const type = asString(raw['type']).toLowerCase();
    const info = isRecord(raw['info']) ? raw['info'] : null;
    if (!info || (type && type !== 'totp')) {
      skipped += 1;
      continue;
    }
    const secret = normalizeBase32(asString(info['secret']));
    if (!secret) {
      skipped += 1;
      continue;
    }
    const name = asString(raw['name']);
    const { issuer, account } = splitIssuerAccount(name, asString(raw['issuer']));
    accounts.push({
      title: issuer || account || '2FA',
      issuer,
      account,
      secret,
      algorithm: normalizeAlgorithm(asString(info['algo']) || asString(info['algorithm'])),
      digits: normalizeDigits(info['digits']),
      period: normalizePeriod(info['period']),
      source: 'aegis',
    });
  }
  return { accounts, skipped };
}

function parse2Fas(json: Record<string, unknown>): TotpParseResult | null {
  if (!Array.isArray(json['services'])) return null;
  const accounts: TotpAccount[] = [];
  let skipped = 0;
  for (const raw of json['services']) {
    if (!isRecord(raw)) {
      skipped += 1;
      continue;
    }
    const otp = isRecord(raw['otp']) ? raw['otp'] : null;
    const tokenType = asString(otp?.['tokenType']).toUpperCase();
    const link = asString(otp?.['link']);
    if (link.toLowerCase().startsWith('otpauth://')) {
      try {
        const acc = parseOtpAuthUri(link);
        acc.source = '2fas';
        accounts.push(acc);
      } catch {
        skipped += 1;
      }
      continue;
    }
    if (tokenType && tokenType !== 'TOTP') {
      skipped += 1;
      continue;
    }
    const secret = normalizeBase32(asString(raw['secret']) || asString(otp?.['secret']));
    if (!secret) {
      skipped += 1;
      continue;
    }
    const name = asString(raw['name']);
    let issuer = asString(otp?.['issuer']);
    let account = asString(otp?.['account']) || asString(otp?.['label']);
    if (!account) {
      const split = splitIssuerAccount(name, issuer);
      issuer = split.issuer;
      account = split.account;
    }
    accounts.push({
      title: issuer || name || account || '2FA',
      issuer,
      account,
      secret,
      algorithm: normalizeAlgorithm(asString(otp?.['algorithm'])),
      digits: normalizeDigits(otp?.['digits']),
      period: normalizePeriod(otp?.['period']),
      source: '2fas',
    });
  }
  return { accounts, skipped };
}

function parseGenericJsonItem(raw: unknown, source: TotpAccountSource): TotpAccount | null {
  if (typeof raw === 'string') {
    const s = raw.trim();
    const lower = s.toLowerCase();
    if (lower.startsWith('otpauth://')) {
      const acc = parseOtpAuthUri(s);
      acc.source = source;
      return acc;
    }
    return null;
  }
  if (!isRecord(raw)) return null;

  for (const key of ['otpauth', 'otpauthUri', 'uri', 'url', 'link']) {
    const v = asString(raw[key]);
    if (v.toLowerCase().startsWith('otpauth://')) {
      const acc = parseOtpAuthUri(v);
      acc.source = source;
      return acc;
    }
  }

  const nestedRecords: Record<string, unknown>[] = [];
  for (const key of ['totp', 'otp', 'info', 'totpInfo']) {
    const v = raw[key];
    if (isRecord(v)) nestedRecords.push(v);
  }

  const type = (asString(raw['type']) || asString(raw['tokenType'])).toLowerCase();
  if (type === 'hotp') return null;

  let secretRaw = asString(raw['secret']) || asString(raw['totpSecret']) || asString(raw['totp_secret']);
  if (!secretRaw) {
    for (const n of nestedRecords) {
      secretRaw = asString(n['secret']) || asString(n['key']);
      if (secretRaw) break;
    }
  }
  const secret = normalizeBase32(secretRaw);
  if (!secret) return null;

  let issuer = asString(raw['issuer']) || asString(raw['service']) || asString(raw['site']);
  let account =
    asString(raw['username']) ||
    asString(raw['account']) ||
    asString(raw['user']) ||
    asString(raw['email']) ||
    asString(raw['label']);
  let title = asString(raw['title']) || asString(raw['name']);
  let algorithmRaw: unknown = raw['algorithm'] ?? raw['algo'];
  let digitsRaw: unknown = raw['digits'];
  let periodRaw: unknown = raw['period'];
  for (const n of nestedRecords) {
    if (!issuer) issuer = asString(n['issuer']);
    if (!account) account = asString(n['account']) || asString(n['username']) || asString(n['label']);
    if (!title) title = asString(n['name']);
    if (algorithmRaw === undefined) algorithmRaw = n['algorithm'] ?? n['algo'];
    if (digitsRaw === undefined) digitsRaw = n['digits'];
    if (periodRaw === undefined) periodRaw = n['period'];
  }
  if (!issuer && !account && title) {
    const split = splitIssuerAccount(title, '');
    issuer = split.issuer;
    account = split.account;
  } else if (!account) {
    account = title;
  }
  return {
    title: title || issuer || account || '2FA',
    issuer,
    account,
    secret,
    algorithm: normalizeAlgorithm(typeof algorithmRaw === 'string' || typeof algorithmRaw === 'number' ? algorithmRaw : undefined),
    digits: normalizeDigits(digitsRaw),
    period: normalizePeriod(periodRaw),
    source,
  };
}

function parseJsonExport(json: unknown): TotpParseResult {
  if (Array.isArray(json)) {
    const accounts: TotpAccount[] = [];
    let skipped = 0;
    for (const item of json) {
      if (typeof item === 'string' && item.trim().toLowerCase().startsWith('otpauth-migration://')) {
        try {
          const r = parseGoogleMigrationUri(item);
          accounts.push(...r.accounts);
          skipped += r.skipped;
        } catch {
          skipped += 1;
        }
        continue;
      }
      try {
        const acc = parseGenericJsonItem(item, 'json');
        if (acc) accounts.push(acc);
        else skipped += 1;
      } catch {
        skipped += 1;
      }
    }
    if (accounts.length === 0) throw new TotpImportError('NO_ACCOUNTS');
    return { accounts, skipped };
  }
  if (!isRecord(json)) throw new TotpImportError('NO_ACCOUNTS');

  // Bitwarden i slični enkriptirani izvozi nisu podržani u čistom obliku.
  if (json['encrypted'] === true && typeof json['data'] === 'string') {
    throw new TotpImportError('UNSUPPORTED_FILE');
  }

  const aegis = parseAegis(json);
  if (aegis) {
    if (aegis.accounts.length === 0) throw new TotpImportError('NO_ACCOUNTS');
    return aegis;
  }
  const twoFas = parse2Fas(json);
  if (twoFas) {
    if (twoFas.accounts.length === 0) throw new TotpImportError('NO_ACCOUNTS');
    return twoFas;
  }

  const results: TotpParseResult[] = [];
  let sawList = false;
  for (const key of ['entries', 'services', 'accounts', 'items', 'tokens', 'uris', 'otpauth']) {
    const list = json[key];
    if (!Array.isArray(list)) continue;
    sawList = true;
    const accounts: TotpAccount[] = [];
    let skipped = 0;
    for (const item of list) {
      if (typeof item === 'string' && item.trim().toLowerCase().startsWith('otpauth-migration://')) {
        try {
          const r = parseGoogleMigrationUri(item);
          accounts.push(...r.accounts);
          skipped += r.skipped;
        } catch {
          skipped += 1;
        }
        continue;
      }
      try {
        const acc = parseGenericJsonItem(item, 'json');
        if (acc) accounts.push(acc);
        else skipped += 1;
      } catch {
        skipped += 1;
      }
    }
    results.push({ accounts, skipped });
  }
  if (sawList) {
    const merged = combineResults(results);
    if (merged.accounts.length === 0) throw new TotpImportError('NO_ACCOUNTS');
    return merged;
  }

  // JSON objekt koji predstavlja jedan račun.
  const single = parseGenericJsonItem(json, 'json');
  if (single) return { accounts: [single], skipped: 0 };
  throw new TotpImportError('NO_ACCOUNTS');
}

function parseUriText(text: string): TotpParseResult {
  const tokens = text
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const uriTokens = tokens.filter((t) => {
    const lower = t.toLowerCase();
    return lower.startsWith('otpauth://') || lower.startsWith('otpauth-migration://');
  });
  if (uriTokens.length === 0) throw new TotpImportError('NO_ACCOUNTS');

  if (uriTokens.length === 1 && uriTokens[0]!.toLowerCase().startsWith('otpauth-migration://')) {
    return parseGoogleMigrationUri(uriTokens[0]!);
  }

  const accounts: TotpAccount[] = [];
  let skipped = 0;
  for (const token of uriTokens) {
    if (token.toLowerCase().startsWith('otpauth-migration://')) {
      try {
        const r = parseGoogleMigrationUri(token);
        accounts.push(...r.accounts);
        skipped += r.skipped;
      } catch {
        skipped += 1;
      }
      continue;
    }
    try {
      const acc = parseOtpAuthUri(token);
      acc.source = 'text';
      accounts.push(acc);
    } catch {
      skipped += 1;
    }
  }
  if (accounts.length === 0) throw new TotpImportError('NO_ACCOUNTS');
  return { accounts, skipped };
}

/**
 * Univerzalni ulaz za tekstualne / JSON datoteke i zalijepljeni tekst.
 * Nikad ne logira sadržaj; greške sadrže samo kod.
 */
export function parseTotpImportText(text: string, opts: { filename?: string } = {}): TotpParseResult {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) throw new TotpImportError('NO_ACCOUNTS');

  const first = trimmed[0];
  const lower = trimmed.toLowerCase();
  const looksJson = first === '{' || first === '[';
  const ext = (opts.filename ?? '').toLowerCase();

  if (looksJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new TotpImportError('UNSUPPORTED_FILE');
    }
    return parseJsonExport(parsed);
  }

  // Ako datoteka ima .json ekstenziju, a nije JSON — nepodržani format.
  if (ext.endsWith('.json') && !lower.startsWith('otpauth://') && !lower.startsWith('otpauth-migration://')) {
    throw new TotpImportError('UNSUPPORTED_FILE');
  }

  return parseUriText(trimmed);
}
