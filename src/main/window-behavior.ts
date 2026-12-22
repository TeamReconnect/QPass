/**
 * N21 — čista odluka o ponašanju prozora i trayja (bez Electrona).
 *
 * - minimize: uvijek skriva u tray (uklanja iz taskbara).
 * - escape: skriva u tray (renderer šalje zahtjev samo kad nema modala/forme/unosa).
 * - close: X zatvara aplikaciju, osim ako je uključena opcija closeToTray.
 * - autotype-resume: skriva u tray, ali NIKAD ne zaključava sef (N10).
 * - lockOnHideToTray vrijedi samo za korisničko skrivanje; već skriven prozor
 *   se ignorira kako skrivanje ne bi dvaput zaključalo sef.
 */
export type WindowActionTrigger = 'minimize' | 'escape' | 'close' | 'autotype-resume';

export interface WindowBehaviorSettings {
  closeToTray: boolean;
  lockOnHideToTray: boolean;
}

export type WindowAction = 'hide' | 'close' | 'ignore';

export interface WindowActionDecision {
  action: WindowAction;
  lock: boolean;
}

export function decideWindowAction(
  trigger: WindowActionTrigger,
  settings: WindowBehaviorSettings,
  opts: { hidden?: boolean } = {},
): WindowActionDecision {
  if (trigger === 'close' && !settings.closeToTray) {
    return { action: 'close', lock: false };
  }
  if (trigger === 'autotype-resume') {
    return { action: 'hide', lock: false };
  }
  if (opts.hidden) {
    return { action: 'ignore', lock: false };
  }
  return { action: 'hide', lock: settings.lockOnHideToTray };
}
