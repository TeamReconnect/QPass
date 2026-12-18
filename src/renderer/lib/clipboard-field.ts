/**
 * N16 — čista odluka što smije li se kopirati/izrezati iz polja forme.
 *
 *  - maskirana lozinka (type=password): kopiranje/izrezivanje je onemogućeno
 *    (Chromium ga ionako blokira, a QPass ne dopušta zaobilazak zaštite)
 *  - prikazana lozinka (type=text): kopiranje/izrezivanje ide kroz clipboardGuard
 *    (hash, auto-brisanje, Win+V izuzeće, brisanje na lock) preko IPC-a
 *  - ostala polja (naslov, URL, korisničko ime, bilješke): nativno ponašanje
 */
export type ClipboardFieldKind = 'password' | 'other';
export type ClipboardAction = 'disabled' | 'guard' | 'native';

export function decideClipboardAction(kind: ClipboardFieldKind, passwordRevealed: boolean): ClipboardAction {
  if (kind !== 'password') return 'native';
  return passwordRevealed ? 'guard' : 'disabled';
}

/** Tekst odabira (selectionStart/selectionEnd) ili prazan string. */
export function selectedText(value: string, start: number | null, end: number | null): string {
  const from = Math.max(0, Math.min(value.length, start ?? 0));
  const to = Math.max(0, Math.min(value.length, end ?? 0));
  return to > from ? value.slice(from, to) : '';
}

/** Vrijednost nakon izrezivanja odabira (brisanje raspona). */
export function cutSelection(value: string, start: number | null, end: number | null): string {
  const from = Math.max(0, Math.min(value.length, start ?? 0));
  const to = Math.max(0, Math.min(value.length, end ?? 0));
  if (to <= from) return value;
  return value.slice(0, from) + value.slice(to);
}
