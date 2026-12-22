/**
 * N14 — stanje prikaza lozinke u formi zapisa (Novi zapis / Uredi zapis).
 * Čista funkcija bez DOM-a i bez perzistencije: prikaz vrijedi samo dok je forma otvorena.
 */
export type PasswordVisibilityEvent = 'toggle' | 'generate' | 'close' | 'lock' | 'blur';

/** Lozinka je po defaultu sakrivena. */
export const INITIAL_PASSWORD_VISIBLE = false;

export function reducePasswordVisibility(visible: boolean, event: PasswordVisibilityEvent): boolean {
  switch (event) {
    case 'toggle':
      return !visible;
    case 'generate':
      // Generirana lozinka se odmah prikaže da je korisnik može provjeriti.
      return true;
    case 'close':
    case 'lock':
    case 'blur':
      return false;
  }
}
