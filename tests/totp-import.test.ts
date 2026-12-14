/**
 * QPass — testovi TOTP / 2FA uvoza (otpauth://, otpauth-migration://, Aegis, 2FAS, JSON/TXT)
 * i lokalizacije (hr, en, de, fr, it).
 * Pokretanje: npm run test:totp
 */
import assert from 'node:assert/strict';
import {
  base32Encode,
  decodeBase64,
  parseGoogleMigrationUri,
  parseOtpAuthUri,
  parseTotpImportText,
  parseTotpQrContent,
  TotpImportError,
  type TotpImportErrorCode,
} from '../src/shared/totp-import.js';
import { DICTS, LANGS, makeI18n, translate, translateErrorCode, type I18nKey } from '../src/renderer/i18n.js';

let n = 0;
function step(name: string, fn: () => void): void {
  const t = performance.now();
  fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

// ---------- Mini protobuf enkoder za izgradnju Google migration payloada ----------
function varint(value: number): number[] {
  const out: number[] = [];
  let v = value;
  do {
    let b = v & 0x7f;
    v = Math.floor(v / 128);
    if (v > 0) b |= 0x80;
    out.push(b);
  } while (v > 0);
  return out;
}
function varintField(field: number, value: number): number[] {
  return [...varint(field * 8), ...varint(value)];
}
function bytesField(field: number, bytes: number[] | Uint8Array): number[] {
  const arr = Array.from(bytes);
  return [...varint(field * 8 + 2), ...varint(arr.length), ...arr];
}
function utf8(s: string): number[] {
  return Array.from(new TextEncoder().encode(s));
}
interface OtpParamsInput {
  secret: number[];
  name?: string;
  issuer?: string;
  algorithm?: number;
  digits?: number;
  type?: number;
  counter?: number;
}
function otpParams(p: OtpParamsInput): number[] {
  const out: number[] = [...bytesField(1, p.secret)];
  if (p.name) out.push(...bytesField(2, utf8(p.name)));
  if (p.issuer) out.push(...bytesField(3, utf8(p.issuer)));
  if (p.algorithm !== undefined) out.push(...varintField(4, p.algorithm));
  if (p.digits !== undefined) out.push(...varintField(5, p.digits));
  if (p.type !== undefined) out.push(...varintField(6, p.type));
  if (p.counter !== undefined) out.push(...varintField(7, p.counter));
  return out;
}

// "Hello!\xDE\xAD\xBE\xEF" u Base32 je poznati TOTP test vektor JBSWY3DPEHPK3PXP.
const SECRET_BYTES = [0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x21, 0xde, 0xad, 0xbe, 0xef];
const SECRET_B32 = 'JBSWY3DPEHPK3PXP';

function buildMigrationPayload(items: OtpParamsInput[]): string {
  const bytes: number[] = [];
  for (const item of items) bytes.push(...bytesField(1, otpParams(item)));
  bytes.push(...varintField(2, 1)); // version
  bytes.push(...varintField(3, 1)); // batch_size
  bytes.push(...varintField(4, 0)); // batch_index
  bytes.push(...varintField(5, 0)); // batch_id
  return Buffer.from(bytes).toString('base64');
}

function expectCode(fn: () => unknown, code: TotpImportErrorCode): void {
  assert.throws(fn, (err: unknown) => {
    assert.ok(err instanceof TotpImportError, 'očekivana TotpImportError');
    assert.equal(err.code, code);
    return true;
  });
}

console.log('QPass — TOTP uvoz testovi (Autor: Reconnect Dev)\n');

try {
  step('Base32 i Base64 pomoćne funkcije', () => {
    assert.equal(base32Encode(Uint8Array.from(SECRET_BYTES)), SECRET_B32);
    assert.equal(base32Encode(Uint8Array.from([0x66, 0x6f, 0x6f, 0x62, 0x61, 0x72])), 'MZXW6YTBOI');
    const decoded = decodeBase64('SGVsbG8h');
    assert.equal(new TextDecoder().decode(decoded ?? new Uint8Array()), 'Hello!');
    assert.deepEqual(Array.from(decodeBase64('SGVsbG8h') ?? []), [0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x21]);
    assert.equal(decodeBase64('!!!'), null);
  });

  step('otpauth://totp/... — standardni URI (issuer parametar, algoritam, znamenke, period)', () => {
    const acc = parseOtpAuthUri(
      `otpauth://totp/GitHub:alice%40example.com?secret=${SECRET_B32}&issuer=GitHub&algorithm=SHA256&digits=8&period=60`,
    );
    assert.equal(acc.secret, SECRET_B32);
    assert.equal(acc.issuer, 'GitHub');
    assert.equal(acc.account, 'alice@example.com');
    assert.equal(acc.title, 'GitHub');
    assert.equal(acc.algorithm, 'SHA256');
    assert.equal(acc.digits, 8);
    assert.equal(acc.period, 60);
    assert.equal(acc.source, 'otpauth');
  });

  step('otpauth://totp/... — issuer iz oznake, zadane vrijednosti i razmaci u tajni', () => {
    const acc = parseOtpAuthUri('otpauth://totp/ACME%20Co:bob%40acme.test?secret=jbsw%20y3dp%20ehpk%203pxp');
    assert.equal(acc.secret, SECRET_B32);
    assert.equal(acc.issuer, 'ACME Co');
    assert.equal(acc.account, 'bob@acme.test');
    assert.equal(acc.title, 'ACME Co');
    assert.equal(acc.algorithm, 'SHA1');
    assert.equal(acc.digits, 6);
    assert.equal(acc.period, 30);
  });

  step('otpauth://totp/... — neispravni i HOTP URI-jevi', () => {
    expectCode(() => parseOtpAuthUri('otpauth://totp/Test?secret=%%%'), 'INVALID_OTPAUTH');
    expectCode(() => parseOtpAuthUri('otpauth://totp/Test?secret=ABC'), 'INVALID_OTPAUTH');
    expectCode(() => parseOtpAuthUri('otpauth://hotp/Test?secret=JBSWY3DPEHPK3PXP&counter=1'), 'UNSUPPORTED_QR');
    expectCode(() => parseOtpAuthUri('https://example.com'), 'INVALID_OTPAUTH');
  });

  step('otpauth-migration://offline?data=... — Google Authenticator protobuf (TOTP + preskočeni HOTP)', () => {
    const data = buildMigrationPayload([
      { secret: SECRET_BYTES, name: 'Example:alice@google.com', issuer: 'Example', algorithm: 1, digits: 1, type: 2 },
      { secret: SECRET_BYTES, name: 'GitHub:bob', issuer: 'GitHub', algorithm: 2, digits: 2, type: 2 },
      { secret: SECRET_BYTES, name: 'Legacy:carol', issuer: 'Legacy', algorithm: 1, digits: 1, type: 1, counter: 5 },
    ]);
    const uri = `otpauth-migration://offline?data=${encodeURIComponent(data)}`;
    const result = parseGoogleMigrationUri(uri);
    assert.equal(result.skipped, 1);
    assert.equal(result.accounts.length, 2);

    const [first, second] = result.accounts;
    assert.ok(first && second);
    assert.equal(first.secret, SECRET_B32);
    assert.equal(first.issuer, 'Example');
    assert.equal(first.account, 'alice@google.com');
    assert.equal(first.title, 'Example');
    assert.equal(first.algorithm, 'SHA1');
    assert.equal(first.digits, 6);
    assert.equal(first.period, 30);
    assert.equal(first.source, 'migration');

    assert.equal(second.secret, SECRET_B32);
    assert.equal(second.issuer, 'GitHub');
    assert.equal(second.account, 'bob');
    assert.equal(second.title, 'GitHub');
    assert.equal(second.algorithm, 'SHA256');
    assert.equal(second.digits, 8);
  });

  step('otpauth-migration:// — Base64URL bez paddinga i neispravni payloadi', () => {
    const data = buildMigrationPayload([
      { secret: SECRET_BYTES, name: 'Mail:user@example.org', issuer: 'Mail', algorithm: 3, digits: 1, type: 2 },
    ]);
    const urlSafe = data.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    const result = parseGoogleMigrationUri(`otpauth-migration://offline?data=${urlSafe}`);
    assert.equal(result.accounts.length, 1);
    assert.equal(result.accounts[0]?.algorithm, 'SHA512');
    assert.equal(result.accounts[0]?.account, 'user@example.org');

    expectCode(() => parseGoogleMigrationUri('otpauth-migration://offline?data=%%%'), 'INVALID_MIGRATION');
    expectCode(() => parseGoogleMigrationUri('otpauth-migration://offline?data=AAAA'), 'INVALID_MIGRATION');
    const onlyHotp = buildMigrationPayload([
      { secret: SECRET_BYTES, name: 'Legacy:carol', issuer: 'Legacy', type: 1, counter: 1 },
    ]);
    expectCode(() => parseGoogleMigrationUri(`otpauth-migration://offline?data=${encodeURIComponent(onlyHotp)}`), 'NO_ACCOUNTS');
  });

  step('parseTotpQrContent — pojedinačni, grupni i nepodržani QR sadržaj', () => {
    const single = parseTotpQrContent(`otpauth://totp/Test:user?secret=${SECRET_B32}&issuer=Test`);
    assert.equal(single.accounts.length, 1);
    assert.equal(single.accounts[0]?.issuer, 'Test');

    const data = buildMigrationPayload([{ secret: SECRET_BYTES, name: 'A:a', issuer: 'A', type: 2 }]);
    const bulk = parseTotpQrContent(`otpauth-migration://offline?data=${encodeURIComponent(data)}`);
    assert.equal(bulk.accounts.length, 1);

    expectCode(() => parseTotpQrContent('https://example.com/not-totp'), 'UNSUPPORTED_QR');
    expectCode(() => parseTotpQrContent('   '), 'UNSUPPORTED_QR');
  });

  step('parseTotpImportText — tekstualna lista otpauth:// URI-jeva', () => {
    const text = [
      `otpauth://totp/GitHub:alice?secret=${SECRET_B32}&issuer=GitHub`,
      '',
      `otpauth://totp/Google:bob@example.com?secret=${SECRET_B32}&issuer=Google&digits=8`,
      'otpauth://hotp/Legacy:carol?secret=JBSWY3DPEHPK3PXP&counter=1',
    ].join('\n');
    const result = parseTotpImportText(text, { filename: 'uris.txt' });
    assert.equal(result.accounts.length, 2);
    assert.equal(result.skipped, 1);
    assert.equal(result.accounts[0]?.issuer, 'GitHub');
    assert.equal(result.accounts[0]?.account, 'alice');
    assert.equal(result.accounts[1]?.issuer, 'Google');
    assert.equal(result.accounts[1]?.digits, 8);
    assert.equal(result.accounts[1]?.source, 'text');
  });

  step('parseTotpImportText — migration URI kao tekst', () => {
    const data = buildMigrationPayload([
      { secret: SECRET_BYTES, name: 'Example:alice@google.com', issuer: 'Example', type: 2 },
      { secret: SECRET_BYTES, name: 'GitHub:bob', issuer: 'GitHub', type: 2 },
    ]);
    const result = parseTotpImportText(`otpauth-migration://offline?data=${encodeURIComponent(data)}`);
    assert.equal(result.accounts.length, 2);
    assert.equal(result.accounts[0]?.source, 'migration');
  });

  step('parseTotpImportText — Aegis neenkriptirani JSON (db.entries)', () => {
    const json = JSON.stringify({
      version: 1,
      db: {
        version: 2,
        entries: [
          {
            type: 'totp',
            uuid: 'u1',
            name: 'GitHub:alice',
            issuer: 'GitHub',
            note: '',
            icon: null,
            info: { secret: SECRET_B32, algo: 'SHA1', digits: 6, period: 30 },
          },
          {
            type: 'totp',
            uuid: 'u2',
            name: 'Cloudflare',
            issuer: '',
            info: { secret: SECRET_B32.toLowerCase(), algo: 'SHA256', digits: 8, period: 60 },
          },
          {
            type: 'hotp',
            uuid: 'u3',
            name: 'Legacy',
            issuer: 'Legacy',
            info: { secret: SECRET_B32, algo: 'SHA1', digits: 6, counter: 1 },
          },
        ],
      },
    });
    const result = parseTotpImportText(json, { filename: 'aegis-export.json' });
    assert.equal(result.accounts.length, 2);
    assert.equal(result.skipped, 1);
    const [gh, cf] = result.accounts;
    assert.ok(gh && cf);
    assert.equal(gh.issuer, 'GitHub');
    assert.equal(gh.account, 'alice');
    assert.equal(gh.secret, SECRET_B32);
    assert.equal(gh.source, 'aegis');
    assert.equal(cf.title, 'Cloudflare');
    assert.equal(cf.account, 'Cloudflare');
    assert.equal(cf.algorithm, 'SHA256');
    assert.equal(cf.digits, 8);
    assert.equal(cf.period, 60);
  });

  step('parseTotpImportText — 2FAS .2fas / .json (services)', () => {
    const json = JSON.stringify({
      services: [
        {
          name: 'GitHub',
          secret: SECRET_B32,
          updatedAt: 1700000000000,
          otp: {
            tokenType: 'TOTP',
            account: 'alice',
            issuer: 'GitHub',
            digits: 6,
            period: 30,
            algorithm: 'SHA1',
          },
        },
        {
          name: 'Google:user@gmail.com',
          secret: '',
          otp: {
            tokenType: 'TOTP',
            link: `otpauth://totp/Google:user%40gmail.com?secret=${SECRET_B32}&issuer=Google&digits=8`,
          },
        },
        { name: 'Old HOTP', secret: SECRET_B32, otp: { tokenType: 'HOTP' } },
      ],
      schemaVersion: 4,
      appVersionCode: 5000000,
    });
    const result = parseTotpImportText(json, { filename: '2fas-backup.2fas' });
    assert.equal(result.accounts.length, 2);
    assert.equal(result.skipped, 1);
    const [first, second] = result.accounts;
    assert.ok(first && second);
    assert.equal(first.issuer, 'GitHub');
    assert.equal(first.account, 'alice');
    assert.equal(first.secret, SECRET_B32);
    assert.equal(first.source, '2fas');
    assert.equal(second.issuer, 'Google');
    assert.equal(second.account, 'user@gmail.com');
    assert.equal(second.digits, 8);
    assert.equal(second.source, '2fas');
  });

  step('parseTotpImportText — generički JSON (lista URI-jeva i objekata)', () => {
    const list = JSON.stringify([
      `otpauth://totp/Ente:user@ente.io?secret=${SECRET_B32}&issuer=Ente`,
      { title: 'KeePassXC', username: 'kp-user', secret: SECRET_B32, issuer: 'KeePassXC', digits: 6, period: 30 },
      { name: 'Bitwarden:bw-user', totp: { secret: SECRET_B32 } },
    ]);
    const result = parseTotpImportText(list, { filename: 'export.json' });
    assert.equal(result.accounts.length, 3);
    assert.equal(result.accounts[0]?.issuer, 'Ente');
    assert.equal(result.accounts[1]?.title, 'KeePassXC');
    assert.equal(result.accounts[1]?.account, 'kp-user');
    assert.equal(result.accounts[2]?.issuer, 'Bitwarden');
    assert.equal(result.accounts[2]?.account, 'bw-user');

    const wrapped = JSON.stringify({
      entries: [{ name: 'Mail', username: 'me@example.com', secret: SECRET_B32 }],
    });
    const wrappedResult = parseTotpImportText(wrapped, { filename: 'wrapped.json' });
    assert.equal(wrappedResult.accounts.length, 1);
    assert.equal(wrappedResult.accounts[0]?.title, 'Mail');
    assert.equal(wrappedResult.accounts[0]?.account, 'me@example.com');
  });

  step('parseTotpImportText — greške (prazno, smeće, enkriptirani JSON)', () => {
    expectCode(() => parseTotpImportText('', {}), 'NO_ACCOUNTS');
    expectCode(() => parseTotpImportText('ovo nije izvoz 2FA računa', { filename: 'x.txt' }), 'NO_ACCOUNTS');
    expectCode(() => parseTotpImportText('{neispravan json', { filename: 'x.json' }), 'UNSUPPORTED_FILE');
    expectCode(
      () => parseTotpImportText(JSON.stringify({ encrypted: true, data: '2.abc|def' }), { filename: 'bitwarden.json' }),
      'UNSUPPORTED_FILE',
    );
    expectCode(() => parseTotpImportText(JSON.stringify({ foo: 'bar' }), { filename: 'x.json' }), 'NO_ACCOUNTS');
  });

  step('Lokalizacija — svih 5 jezika ima iste ključeve i poruke grešaka', () => {
    assert.deepEqual([...LANGS], ['hr', 'en', 'de', 'fr', 'it']);
    const baseKeys = Object.keys(DICTS.hr).sort();
    for (const lang of LANGS) {
      assert.deepEqual(Object.keys(DICTS[lang]).sort(), baseKeys, `ključevi za ${lang}`);
      for (const key of baseKeys as I18nKey[]) {
        assert.ok(DICTS[lang][key].trim().length > 0, `prazan prijevod ${lang}:${key}`);
      }
    }
    const errorCodes: TotpImportErrorCode[] = [
      'UNSUPPORTED_QR',
      'INVALID_QR',
      'UNSUPPORTED_IMAGE',
      'IMAGE_LOAD_FAILED',
      'CLIPBOARD_UNAVAILABLE',
      'NO_IMAGE_IN_CLIPBOARD',
      'INVALID_OTPAUTH',
      'INVALID_MIGRATION',
      'NO_ACCOUNTS',
      'UNSUPPORTED_FILE',
    ];
    for (const lang of LANGS) {
      for (const code of errorCodes) {
        assert.ok(translateErrorCode(lang, code).length > 0);
      }
    }
    assert.equal(translate('en', 'modal.found', { count: 3 }), '2FA accounts found: 3');
    assert.match(translate('de', 'modal.importSelected', { count: 2 }), /2/);
    assert.match(translate('fr', 'modal.importSelected', { count: 2 }), /2/);
    assert.match(translate('it', 'modal.importSelected', { count: 2 }), /2/);
    assert.match(translate('hr', 'modal.found', { count: 4 }), /4/);

    // errorText nikad ne otkriva tajnu iz greške.
    const i18n = makeI18n('en');
    const err = new TotpImportError('INVALID_MIGRATION');
    assert.equal(i18n.errorText(err), DICTS.en['error.INVALID_MIGRATION']);
    assert.equal(err.message.includes(SECRET_B32), false);
    assert.equal(i18n.errorText(new Error(`boom ${SECRET_B32}`)).includes(SECRET_B32), false);
  });

  console.log('\nSvi TOTP uvoz testovi prošli. ✔');
} catch (err) {
  console.error('\n✗ Test nije prošao:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
