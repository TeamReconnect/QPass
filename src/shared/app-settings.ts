/**
 * N21/N22 — oznake za postavke aplikacije (tray ponašanje, prečac) u 5 jezika.
 *
 * Modul je čist (bez Electrona i Node API-ja) da bi bio testabilan i da ga
 * renderer može uvesti u svoj rječnik (DICTS) kao i TRAY_LABELS.
 */
import type { UiLang } from './context-menu.js';

export interface AppSettingsValues {
  closeToTray: boolean;
  lockOnHideToTray: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettingsValues = {
  closeToTray: false,
  lockOnHideToTray: true,
};

export type AppSettingsLabelKey =
  | 'appSettings.title'
  | 'appSettings.outsideVaultNote'
  | 'appSettings.shortcutLabel'
  | 'appSettings.shortcutHint'
  | 'appSettings.apply'
  | 'appSettings.saved'
  | 'appSettings.statusActive'
  | 'appSettings.statusTaken'
  | 'appSettings.statusError'
  | 'appSettings.shortcutActive'
  | 'appSettings.shortcutTakenStatus'
  | 'appSettings.shortcutTaken'
  | 'appSettings.shortcutError'
  | 'appSettings.shortcutModifierRequired'
  | 'appSettings.shortcutCtrlAltDelete'
  | 'appSettings.shortcutInvalid'
  | 'appSettings.closeToTray'
  | 'appSettings.lockOnHideToTray'
  | 'appSettings.notifyTitle';

export const APP_SETTINGS_LABELS: Record<UiLang, Record<AppSettingsLabelKey, string>> = {
  hr: {
    'appSettings.title': 'Postavke aplikacije',
    'appSettings.outsideVaultNote':
      'Ove se postavke spremaju izvan sefa i dostupne su i dok je sef zaključan.',
    'appSettings.shortcutLabel': 'Auto-Type prečac',
    'appSettings.shortcutHint':
      'Barem jedan modifikator (Ctrl, Alt, Shift); Ctrl+Alt+Delete nije dopušten.',
    'appSettings.apply': 'Primijeni',
    'appSettings.saved': 'Spremljeno.',
    'appSettings.statusActive': 'Aktivan',
    'appSettings.statusTaken': 'Zauzet',
    'appSettings.statusError': 'Greška',
    'appSettings.shortcutActive': 'Prečac {shortcut} je aktivan.',
    'appSettings.shortcutTakenStatus':
      'Prečac {shortcut} je zauzet drugom aplikacijom — odaberite drugu kombinaciju.',
    'appSettings.shortcutTaken': 'Prečac je zauzet drugom aplikacijom.',
    'appSettings.shortcutError': 'Registracija prečaca nije uspjela.',
    'appSettings.shortcutModifierRequired':
      'Prečac mora imati barem jedan modifikator (Ctrl, Alt, Shift).',
    'appSettings.shortcutCtrlAltDelete': 'Prečac Ctrl+Alt+Delete nije dopušten.',
    'appSettings.shortcutInvalid': 'Neispravan format prečaca (npr. Ctrl+Alt+A).',
    'appSettings.closeToTray': 'Zatvaranje (X) skriva u tray',
    'appSettings.lockOnHideToTray': 'Zaključaj sef pri skrivanju u tray',
    'appSettings.notifyTitle': 'QPass — Auto-Type',
  },
  en: {
    'appSettings.title': 'Application settings',
    'appSettings.outsideVaultNote':
      'These settings are stored outside the vault and are available even while the vault is locked.',
    'appSettings.shortcutLabel': 'Auto-Type shortcut',
    'appSettings.shortcutHint':
      'At least one modifier (Ctrl, Alt, Shift); Ctrl+Alt+Delete is not allowed.',
    'appSettings.apply': 'Apply',
    'appSettings.saved': 'Saved.',
    'appSettings.statusActive': 'Active',
    'appSettings.statusTaken': 'In use',
    'appSettings.statusError': 'Error',
    'appSettings.shortcutActive': 'Shortcut {shortcut} is active.',
    'appSettings.shortcutTakenStatus':
      'Shortcut {shortcut} is already in use by another application — choose another combination.',
    'appSettings.shortcutTaken': 'The shortcut is already in use by another application.',
    'appSettings.shortcutError': 'Shortcut registration failed.',
    'appSettings.shortcutModifierRequired':
      'The shortcut must include at least one modifier (Ctrl, Alt, Shift).',
    'appSettings.shortcutCtrlAltDelete': 'Ctrl+Alt+Delete is not allowed as a shortcut.',
    'appSettings.shortcutInvalid': 'Invalid shortcut format (e.g. Ctrl+Alt+A).',
    'appSettings.closeToTray': 'Closing (X) hides to tray',
    'appSettings.lockOnHideToTray': 'Lock vault when hiding to tray',
    'appSettings.notifyTitle': 'QPass — Auto-Type',
  },
  de: {
    'appSettings.title': 'Anwendungseinstellungen',
    'appSettings.outsideVaultNote':
      'Diese Einstellungen werden außerhalb des Tresors gespeichert und sind auch bei gesperrtem Tresor verfügbar.',
    'appSettings.shortcutLabel': 'Auto-Type-Kurzbefehl',
    'appSettings.shortcutHint':
      'Mindestens ein Modifikator (Strg, Alt, Umschalt); Strg+Alt+Entf ist nicht erlaubt.',
    'appSettings.apply': 'Anwenden',
    'appSettings.saved': 'Gespeichert.',
    'appSettings.statusActive': 'Aktiv',
    'appSettings.statusTaken': 'Belegt',
    'appSettings.statusError': 'Fehler',
    'appSettings.shortcutActive': 'Kurzbefehl {shortcut} ist aktiv.',
    'appSettings.shortcutTakenStatus':
      'Kurzbefehl {shortcut} ist bereits von einer anderen Anwendung belegt — wählen Sie eine andere Kombination.',
    'appSettings.shortcutTaken': 'Der Kurzbefehl ist bereits von einer anderen Anwendung belegt.',
    'appSettings.shortcutError': 'Registrierung des Kurzbefehls fehlgeschlagen.',
    'appSettings.shortcutModifierRequired':
      'Der Kurzbefehl muss mindestens einen Modifikator (Strg, Alt, Umschalt) enthalten.',
    'appSettings.shortcutCtrlAltDelete': 'Strg+Alt+Entf ist als Kurzbefehl nicht erlaubt.',
    'appSettings.shortcutInvalid': 'Ungültiges Kurzbefehl-Format (z. B. Strg+Alt+A).',
    'appSettings.closeToTray': 'Schließen (X) blendet in den Tray aus',
    'appSettings.lockOnHideToTray': 'Tresor beim Ausblenden in den Tray sperren',
    'appSettings.notifyTitle': 'QPass — Auto-Type',
  },
  fr: {
    'appSettings.title': 'Paramètres de l’application',
    'appSettings.outsideVaultNote':
      'Ces paramètres sont enregistrés en dehors du coffre et restent disponibles même lorsque le coffre est verrouillé.',
    'appSettings.shortcutLabel': 'Raccourci Auto-Type',
    'appSettings.shortcutHint':
      'Au moins un modificateur (Ctrl, Alt, Maj) ; Ctrl+Alt+Suppr n’est pas autorisé.',
    'appSettings.apply': 'Appliquer',
    'appSettings.saved': 'Enregistré.',
    'appSettings.statusActive': 'Actif',
    'appSettings.statusTaken': 'Occupé',
    'appSettings.statusError': 'Erreur',
    'appSettings.shortcutActive': 'Le raccourci {shortcut} est actif.',
    'appSettings.shortcutTakenStatus':
      'Le raccourci {shortcut} est déjà utilisé par une autre application — choisissez une autre combinaison.',
    'appSettings.shortcutTaken': 'Le raccourci est déjà utilisé par une autre application.',
    'appSettings.shortcutError': 'Échec de l’enregistrement du raccourci.',
    'appSettings.shortcutModifierRequired':
      'Le raccourci doit inclure au moins un modificateur (Ctrl, Alt, Maj).',
    'appSettings.shortcutCtrlAltDelete': 'Ctrl+Alt+Suppr n’est pas autorisé comme raccourci.',
    'appSettings.shortcutInvalid': 'Format de raccourci invalide (p. ex. Ctrl+Alt+A).',
    'appSettings.closeToTray': 'La fermeture (X) masque dans la zone de notification',
    'appSettings.lockOnHideToTray':
      'Verrouiller le coffre lors du masquage dans la zone de notification',
    'appSettings.notifyTitle': 'QPass — Auto-Type',
  },
  it: {
    'appSettings.title': 'Impostazioni applicazione',
    'appSettings.outsideVaultNote':
      'Queste impostazioni sono salvate fuori dalla cassaforte e sono disponibili anche quando la cassaforte è bloccata.',
    'appSettings.shortcutLabel': 'Scorciatoia Auto-Type',
    'appSettings.shortcutHint':
      'Almeno un modificatore (Ctrl, Alt, Maiusc); Ctrl+Alt+Canc non è consentito.',
    'appSettings.apply': 'Applica',
    'appSettings.saved': 'Salvato.',
    'appSettings.statusActive': 'Attivo',
    'appSettings.statusTaken': 'Occupato',
    'appSettings.statusError': 'Errore',
    'appSettings.shortcutActive': 'La scorciatoia {shortcut} è attiva.',
    'appSettings.shortcutTakenStatus':
      'La scorciatoia {shortcut} è già in uso da un’altra applicazione — scegli un’altra combinazione.',
    'appSettings.shortcutTaken': 'La scorciatoia è già in uso da un’altra applicazione.',
    'appSettings.shortcutError': 'Registrazione della scorciatoia non riuscita.',
    'appSettings.shortcutModifierRequired':
      'La scorciatoia deve includere almeno un modificatore (Ctrl, Alt, Maiusc).',
    'appSettings.shortcutCtrlAltDelete': 'Ctrl+Alt+Canc non è consentito come scorciatoia.',
    'appSettings.shortcutInvalid': 'Formato della scorciatoia non valido (es. Ctrl+Alt+A).',
    'appSettings.closeToTray': 'La chiusura (X) nasconde nell’area di notifica',
    'appSettings.lockOnHideToTray':
      'Blocca la cassaforte quando si nasconde nell’area di notifica',
    'appSettings.notifyTitle': 'QPass — Auto-Type',
  },
};

/** Zamjenjuje {param} u oznaci (npr. {shortcut}). */
export function formatAppSettingsLabel(
  lang: UiLang,
  key: AppSettingsLabelKey,
  params?: Record<string, string>,
): string {
  const template = APP_SETTINGS_LABELS[lang][key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? params[name]! : match,
  );
}
