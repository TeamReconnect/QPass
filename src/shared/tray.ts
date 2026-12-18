/**
 * N17 — tray ikona i izbornik (main proces) + oznake u 5 jezika.
 *
 * Modul je čist (bez Electron importa) da bi bio testabilan u Node testovima.
 * Oznake su iste kao u renderer i18n rječniku (DICTS) — renderer ih uvozi i
 * ugrađuje u svoj rječnik, pa su svi jezici i parnost pokriveni na jednom mjestu.
 */
import type { UiLang } from './context-menu.js';

export const TRAY_TOOLTIP = 'QPass';

export type TrayLabelKey = 'tray.open' | 'tray.lock' | 'tray.quit';

export const TRAY_LABELS: Record<UiLang, Record<TrayLabelKey, string>> = {
  hr: {
    'tray.open': 'Otvori QPass',
    'tray.lock': 'Zaključaj sef',
    'tray.quit': 'Izlaz',
  },
  en: {
    'tray.open': 'Open QPass',
    'tray.lock': 'Lock vault',
    'tray.quit': 'Exit',
  },
  de: {
    'tray.open': 'QPass öffnen',
    'tray.lock': 'Tresor sperren',
    'tray.quit': 'Beenden',
  },
  fr: {
    'tray.open': 'Ouvrir QPass',
    'tray.lock': 'Verrouiller le coffre',
    'tray.quit': 'Quitter',
  },
  it: {
    'tray.open': 'Apri QPass',
    'tray.lock': 'Blocca cassaforte',
    'tray.quit': 'Esci',
  },
};

export type TrayAction = 'open' | 'lock' | 'quit';

export interface TrayMenuHandlers {
  open: () => void;
  lock: () => void;
  quit: () => void;
}

export interface TrayMenuItem {
  id: TrayAction;
  label: string;
  click: () => void;
}

/** Gradi izbornik trayja s točno tri stavke: Otvori QPass, Zaključaj sef, Izlaz. */
export function buildTrayMenuTemplate(
  labels: Record<TrayLabelKey, string>,
  handlers: TrayMenuHandlers,
): TrayMenuItem[] {
  return [
    { id: 'open', label: labels['tray.open'], click: handlers.open },
    { id: 'lock', label: labels['tray.lock'], click: handlers.lock },
    { id: 'quit', label: labels['tray.quit'], click: handlers.quit },
  ];
}
