/**
 * Kriptografski siguran generator lozinki.
 * crypto.randomInt koristi CSPRNG uz odbacivanje (rejection sampling) — bez modulo pristranosti.
 */
import { randomInt } from 'node:crypto';

export interface PasswordOptions {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  length: 24,
  lowercase: true,
  uppercase: true,
  digits: true,
  symbols: true,
  excludeAmbiguous: true,
};

const SETS = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>/?~',
} as const;

const AMBIGUOUS = new Set('Il1O0o|`\'"'.split(''));

function pools(opts: PasswordOptions): string[] {
  const keys = (Object.keys(SETS) as (keyof typeof SETS)[]).filter((k) => opts[k]);
  return keys.map((k) =>
    opts.excludeAmbiguous ? [...SETS[k]].filter((c) => !AMBIGUOUS.has(c)).join('') : SETS[k],
  );
}

export function generatePassword(opts: PasswordOptions = DEFAULT_PASSWORD_OPTIONS): string {
  if (!Number.isInteger(opts.length) || opts.length < 8 || opts.length > 256) {
    throw new RangeError('Duljina lozinke mora biti između 8 i 256 znakova.');
  }
  const sets = pools(opts);
  if (sets.length === 0) throw new Error('Odaberite barem jedan skup znakova.');
  if (opts.length < sets.length) throw new RangeError('Lozinka je prekratka za odabrane skupove znakova.');

  const all = sets.join('');
  const pick = (s: string) => s[randomInt(s.length)] as string;

  // Barem jedan znak iz svakog odabranog skupa, ostatak iz unije.
  const chars = sets.map(pick);
  while (chars.length < opts.length) chars.push(pick(all));

  // Fisher–Yates miješanje (CSPRNG).
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j] as string, chars[i] as string];
  }
  return chars.join('');
}

/** Procjena entropije generirane lozinke u bitovima. */
export function estimateEntropyBits(opts: PasswordOptions): number {
  const size = pools(opts).join('').length;
  return size > 0 ? Math.floor(opts.length * Math.log2(size)) : 0;
}
