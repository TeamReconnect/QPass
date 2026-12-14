/**
 * Upravljanje osjetljivom memorijom.
 *
 * Napomena: JavaScript stringovi su nepromjenjivi i ne mogu se pouzdano obrisati.
 * Zato se tajne (ključevi, lozinka) drže u Uint8Array spremnicima što kraće i
 * eksplicitno nuliraju odmah nakon upotrebe.
 */

type MaybeBytes = Uint8Array | null | undefined;

/** Prepisuje sadržaj spremnika nulama. */
export function wipe(...buffers: MaybeBytes[]): void {
  for (const b of buffers) {
    if (b && b.byteLength > 0) b.fill(0);
  }
}

/** Izvršava funkciju nad tajnom i nulira je bez obzira na ishod. */
export async function withSecret<T>(
  secret: Uint8Array,
  fn: (s: Uint8Array) => Promise<T> | T,
): Promise<T> {
  try {
    return await fn(secret);
  } finally {
    wipe(secret);
  }
}

/**
 * Pretvara lozinku u bajtove. NFKC normalizacija osigurava da ista lozinka
 * upisana na različitim OS-ovima/tipkovnicama (npr. č, ć, ž) daje iste bajtove.
 */
export function passwordToBytes(password: string): Uint8Array {
  return new TextEncoder().encode(password.normalize('NFKC'));
}
