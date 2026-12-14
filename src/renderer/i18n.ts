/**
 * QPass — lokalizacija TOTP / 2FA uvoza (hr, en, de, fr, it).
 * Autor: Reconnect Dev
 *
 * Jezik se određuje iz spremljene postavke (localStorage) ili iz jezika
 * sustava (navigator.language), uz hrvatski kao zadani.
 * Modul je siguran za uvoz u Node testovima (nema DOM pristupa na vrhu modula).
 */
import type { TotpImportErrorCode } from '../shared/totp-import.js';

export type Lang = 'hr' | 'en' | 'de' | 'fr' | 'it';

export const LANGS: readonly Lang[] = ['hr', 'en', 'de', 'fr', 'it'] as const;

export const LANG_LABELS: Record<Lang, string> = {
  hr: 'Hrvatski',
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  it: 'Italiano',
};

const hr = {
  'entry.loadQr': 'Učitaj QR sliku',
  'entry.pasteQr': 'Zalijepi QR (Ctrl+V)',
  'entry.pasteHint': 'Snimite QR kod (Win+Shift+S) i pritisnite Ctrl+V u ovom prozoru.',
  'entry.qrFilled': 'QR kod je očitan — TOTP tajna je popunjena.',
  'entry.qrReading': 'Očitavanje QR koda…',

  'import.title': 'Uvezi 2FA račune (Google Authenticator QR / JSON / TXT)',
  'import.desc':
    'Podržani su Google Authenticator QR izvoz (slika ili Ctrl+V), Aegis .json, 2FAS .2fas/.json te tekstualne ili JSON datoteke s otpauth:// URI-jevima. Dekodiranje je 100 % lokalno.',
  'import.loadQr': 'Učitaj QR sliku',
  'import.pasteQr': 'Zalijepi QR (Ctrl+V)',
  'import.loadFile': 'Učitaj JSON / TXT datoteku',
  'import.pasteHint': 'Snimite QR kod (Win+Shift+S) i pritisnite Ctrl+V u ovom prozoru.',
  'import.awaitingPaste': 'Čekam sliku iz međuspremnika — pritisnite Ctrl+V.',
  'import.loading': 'Obrađujem…',

  'modal.title': 'Skupni uvoz 2FA računa',
  'modal.found': 'Pronađeno 2FA računa: {count}',
  'modal.skipped': 'Preskočeno (HOTP ili nepodržano): {count}',
  'modal.selectAll': 'Odaberi sve',
  'modal.deselectAll': 'Odznači sve',
  'modal.service': 'Servis',
  'modal.username': 'Korisničko ime',
  'modal.secret': 'TOTP tajna',
  'modal.importSelected': 'Uvezi odabrano ({count})',
  'modal.cancel': 'Odustani',
  'modal.close': 'Zatvori',
  'modal.importing': 'Uvoz u tijeku…',
  'modal.success': 'Uvezeno zapisa: {count}.',
  'modal.partial': 'Uvezeno zapisa: {count}, neuspjelo: {failed}.',
  'modal.noneSelected': 'Odaberite barem jedan račun.',
  'modal.importedNote': 'Tajne se obrađuju samo u memoriji i ne zapisuju se u logove.',

  'error.UNSUPPORTED_QR': 'QR kod ne sadrži podržani TOTP zapis (otpauth://totp/... ili Google Authenticator izvoz).',
  'error.INVALID_QR': 'Na slici nije pronađen čitljiv QR kod.',
  'error.UNSUPPORTED_IMAGE': 'Nepodržani format slike. Dopušteni su PNG, JPEG i WebP.',
  'error.IMAGE_LOAD_FAILED': 'Sliku nije moguće učitati.',
  'error.CLIPBOARD_UNAVAILABLE': 'Međuspremnik nije dostupan. Snimite QR kod (Win+Shift+S) i pritisnite Ctrl+V.',
  'error.NO_IMAGE_IN_CLIPBOARD': 'U međuspremniku nema slike. Snimite QR kod (Win+Shift+S) i pritisnite Ctrl+V.',
  'error.INVALID_OTPAUTH': 'Neispravan otpauth:// URI (nedostaje ispravna Base32 tajna).',
  'error.INVALID_MIGRATION': 'Neispravan Google Authenticator izvozni QR kod.',
  'error.NO_ACCOUNTS': 'Nije pronađen nijedan podržani TOTP račun.',
  'error.UNSUPPORTED_FILE': 'Nepodržani ili enkriptirani format datoteke.',
  'error.IMPORT_FAILED': 'Uvoz nije uspio.',
} as const;

export type I18nKey = keyof typeof hr;
type Dict = Record<I18nKey, string>;

const en: Dict = {
  'entry.loadQr': 'Load QR image',
  'entry.pasteQr': 'Paste QR (Ctrl+V)',
  'entry.pasteHint': 'Take a screenshot of the QR code (Win+Shift+S) and press Ctrl+V in this window.',
  'entry.qrFilled': 'QR code decoded — TOTP secret has been filled in.',
  'entry.qrReading': 'Reading QR code…',

  'import.title': 'Import 2FA accounts (Google Authenticator QR / JSON / TXT)',
  'import.desc':
    'Supports Google Authenticator export QR (image or Ctrl+V), Aegis .json, 2FAS .2fas/.json, and text or JSON files containing otpauth:// URIs. Decoding is 100% local.',
  'import.loadQr': 'Load QR image',
  'import.pasteQr': 'Paste QR (Ctrl+V)',
  'import.loadFile': 'Load JSON / TXT file',
  'import.pasteHint': 'Take a screenshot of the QR code (Win+Shift+S) and press Ctrl+V in this window.',
  'import.awaitingPaste': 'Waiting for an image from the clipboard — press Ctrl+V.',
  'import.loading': 'Processing…',

  'modal.title': 'Bulk 2FA account import',
  'modal.found': '2FA accounts found: {count}',
  'modal.skipped': 'Skipped (HOTP or unsupported): {count}',
  'modal.selectAll': 'Select all',
  'modal.deselectAll': 'Deselect all',
  'modal.service': 'Service',
  'modal.username': 'Username',
  'modal.secret': 'TOTP secret',
  'modal.importSelected': 'Import selected ({count})',
  'modal.cancel': 'Cancel',
  'modal.close': 'Close',
  'modal.importing': 'Importing…',
  'modal.success': 'Entries imported: {count}.',
  'modal.partial': 'Entries imported: {count}, failed: {failed}.',
  'modal.noneSelected': 'Select at least one account.',
  'modal.importedNote': 'Secrets are processed in memory only and are never written to logs.',

  'error.UNSUPPORTED_QR': 'The QR code does not contain a supported TOTP record (otpauth://totp/... or a Google Authenticator export).',
  'error.INVALID_QR': 'No readable QR code was found in the image.',
  'error.UNSUPPORTED_IMAGE': 'Unsupported image format. PNG, JPEG and WebP are allowed.',
  'error.IMAGE_LOAD_FAILED': 'The image could not be loaded.',
  'error.CLIPBOARD_UNAVAILABLE': 'Clipboard is not available. Take a screenshot of the QR code (Win+Shift+S) and press Ctrl+V.',
  'error.NO_IMAGE_IN_CLIPBOARD': 'There is no image in the clipboard. Take a screenshot (Win+Shift+S) and press Ctrl+V.',
  'error.INVALID_OTPAUTH': 'Invalid otpauth:// URI (missing a valid Base32 secret).',
  'error.INVALID_MIGRATION': 'Invalid Google Authenticator export QR code.',
  'error.NO_ACCOUNTS': 'No supported TOTP account was found.',
  'error.UNSUPPORTED_FILE': 'Unsupported or encrypted file format.',
  'error.IMPORT_FAILED': 'Import failed.',
};

const de: Dict = {
  'entry.loadQr': 'QR-Bild laden',
  'entry.pasteQr': 'QR einfügen (Strg+V)',
  'entry.pasteHint': 'QR-Code aufnehmen (Win+Umschalt+S) und in diesem Fenster Strg+V drücken.',
  'entry.qrFilled': 'QR-Code gelesen — TOTP-Geheimnis wurde eingetragen.',
  'entry.qrReading': 'QR-Code wird gelesen…',

  'import.title': '2FA-Konten importieren (Google Authenticator QR / JSON / TXT)',
  'import.desc':
    'Unterstützt Google-Authenticator-Export-QR (Bild oder Strg+V), Aegis .json, 2FAS .2fas/.json sowie Text- oder JSON-Dateien mit otpauth://-URIs. Die Dekodierung erfolgt zu 100 % lokal.',
  'import.loadQr': 'QR-Bild laden',
  'import.pasteQr': 'QR einfügen (Strg+V)',
  'import.loadFile': 'JSON-/TXT-Datei laden',
  'import.pasteHint': 'QR-Code aufnehmen (Win+Umschalt+S) und in diesem Fenster Strg+V drücken.',
  'import.awaitingPaste': 'Warte auf ein Bild aus der Zwischenablage — Strg+V drücken.',
  'import.loading': 'Verarbeitung…',

  'modal.title': 'Sammelimport von 2FA-Konten',
  'modal.found': 'Gefundene 2FA-Konten: {count}',
  'modal.skipped': 'Übersprungen (HOTP oder nicht unterstützt): {count}',
  'modal.selectAll': 'Alle auswählen',
  'modal.deselectAll': 'Auswahl aufheben',
  'modal.service': 'Dienst',
  'modal.username': 'Benutzername',
  'modal.secret': 'TOTP-Geheimnis',
  'modal.importSelected': 'Ausgewählte importieren ({count})',
  'modal.cancel': 'Abbrechen',
  'modal.close': 'Schließen',
  'modal.importing': 'Import läuft…',
  'modal.success': 'Importierte Einträge: {count}.',
  'modal.partial': 'Importierte Einträge: {count}, fehlgeschlagen: {failed}.',
  'modal.noneSelected': 'Wählen Sie mindestens ein Konto aus.',
  'modal.importedNote': 'Geheimnisse werden nur im Speicher verarbeitet und nie protokolliert.',

  'error.UNSUPPORTED_QR': 'Der QR-Code enthält keinen unterstützten TOTP-Eintrag (otpauth://totp/... oder Google-Authenticator-Export).',
  'error.INVALID_QR': 'Im Bild wurde kein lesbarer QR-Code gefunden.',
  'error.UNSUPPORTED_IMAGE': 'Nicht unterstütztes Bildformat. Zulässig sind PNG, JPEG und WebP.',
  'error.IMAGE_LOAD_FAILED': 'Das Bild konnte nicht geladen werden.',
  'error.CLIPBOARD_UNAVAILABLE': 'Die Zwischenablage ist nicht verfügbar. QR-Code aufnehmen (Win+Umschalt+S) und Strg+V drücken.',
  'error.NO_IMAGE_IN_CLIPBOARD': 'In der Zwischenablage befindet sich kein Bild. Screenshot aufnehmen (Win+Umschalt+S) und Strg+V drücken.',
  'error.INVALID_OTPAUTH': 'Ungültige otpauth://-URI (gültiges Base32-Geheimnis fehlt).',
  'error.INVALID_MIGRATION': 'Ungültiger Google-Authenticator-Export-QR-Code.',
  'error.NO_ACCOUNTS': 'Kein unterstütztes TOTP-Konto gefunden.',
  'error.UNSUPPORTED_FILE': 'Nicht unterstütztes oder verschlüsseltes Dateiformat.',
  'error.IMPORT_FAILED': 'Import fehlgeschlagen.',
};

const fr: Dict = {
  'entry.loadQr': 'Charger une image QR',
  'entry.pasteQr': 'Coller le QR (Ctrl+V)',
  'entry.pasteHint': 'Faites une capture du QR code (Win+Maj+S) puis appuyez sur Ctrl+V dans cette fenêtre.',
  'entry.qrFilled': 'QR code lu — le secret TOTP a été renseigné.',
  'entry.qrReading': 'Lecture du QR code…',

  'import.title': 'Importer des comptes 2FA (Google Authenticator QR / JSON / TXT)',
  'import.desc':
    'Prend en charge l’export QR de Google Authenticator (image ou Ctrl+V), Aegis .json, 2FAS .2fas/.json ainsi que les fichiers texte ou JSON contenant des URI otpauth://. Le décodage est 100 % local.',
  'import.loadQr': 'Charger une image QR',
  'import.pasteQr': 'Coller le QR (Ctrl+V)',
  'import.loadFile': 'Charger un fichier JSON / TXT',
  'import.pasteHint': 'Faites une capture du QR code (Win+Maj+S) puis appuyez sur Ctrl+V dans cette fenêtre.',
  'import.awaitingPaste': 'En attente d’une image du presse-papiers — appuyez sur Ctrl+V.',
  'import.loading': 'Traitement…',

  'modal.title': 'Import groupé de comptes 2FA',
  'modal.found': 'Comptes 2FA trouvés : {count}',
  'modal.skipped': 'Ignorés (HOTP ou non pris en charge) : {count}',
  'modal.selectAll': 'Tout sélectionner',
  'modal.deselectAll': 'Tout désélectionner',
  'modal.service': 'Service',
  'modal.username': 'Nom d’utilisateur',
  'modal.secret': 'Secret TOTP',
  'modal.importSelected': 'Importer la sélection ({count})',
  'modal.cancel': 'Annuler',
  'modal.close': 'Fermer',
  'modal.importing': 'Import en cours…',
  'modal.success': 'Entrées importées : {count}.',
  'modal.partial': 'Entrées importées : {count}, échecs : {failed}.',
  'modal.noneSelected': 'Sélectionnez au moins un compte.',
  'modal.importedNote': 'Les secrets sont traités uniquement en mémoire et ne sont jamais journalisés.',

  'error.UNSUPPORTED_QR': 'Le QR code ne contient pas d’enregistrement TOTP pris en charge (otpauth://totp/... ou export Google Authenticator).',
  'error.INVALID_QR': 'Aucun QR code lisible n’a été trouvé dans l’image.',
  'error.UNSUPPORTED_IMAGE': 'Format d’image non pris en charge. PNG, JPEG et WebP sont autorisés.',
  'error.IMAGE_LOAD_FAILED': 'Impossible de charger l’image.',
  'error.CLIPBOARD_UNAVAILABLE': 'Le presse-papiers n’est pas disponible. Capturez le QR code (Win+Maj+S) puis appuyez sur Ctrl+V.',
  'error.NO_IMAGE_IN_CLIPBOARD': 'Aucune image dans le presse-papiers. Capturez le QR code (Win+Maj+S) puis appuyez sur Ctrl+V.',
  'error.INVALID_OTPAUTH': 'URI otpauth:// invalide (secret Base32 valide manquant).',
  'error.INVALID_MIGRATION': 'QR code d’export Google Authenticator invalide.',
  'error.NO_ACCOUNTS': 'Aucun compte TOTP pris en charge trouvé.',
  'error.UNSUPPORTED_FILE': 'Format de fichier non pris en charge ou chiffré.',
  'error.IMPORT_FAILED': 'Échec de l’import.',
};

const it: Dict = {
  'entry.loadQr': 'Carica immagine QR',
  'entry.pasteQr': 'Incolla QR (Ctrl+V)',
  'entry.pasteHint': 'Cattura il codice QR (Win+Maiusc+S) e premi Ctrl+V in questa finestra.',
  'entry.qrFilled': 'Codice QR letto — il segreto TOTP è stato compilato.',
  'entry.qrReading': 'Lettura del codice QR…',

  'import.title': 'Importa account 2FA (Google Authenticator QR / JSON / TXT)',
  'import.desc':
    'Supporta l’export QR di Google Authenticator (immagine o Ctrl+V), Aegis .json, 2FAS .2fas/.json e file di testo o JSON con URI otpauth://. La decodifica è 100 % locale.',
  'import.loadQr': 'Carica immagine QR',
  'import.pasteQr': 'Incolla QR (Ctrl+V)',
  'import.loadFile': 'Carica file JSON / TXT',
  'import.pasteHint': 'Cattura il codice QR (Win+Maiusc+S) e premi Ctrl+V in questa finestra.',
  'import.awaitingPaste': 'In attesa di un’immagine dagli appunti — premi Ctrl+V.',
  'import.loading': 'Elaborazione…',

  'modal.title': 'Importazione multipla di account 2FA',
  'modal.found': 'Account 2FA trovati: {count}',
  'modal.skipped': 'Saltati (HOTP o non supportati): {count}',
  'modal.selectAll': 'Seleziona tutto',
  'modal.deselectAll': 'Deseleziona tutto',
  'modal.service': 'Servizio',
  'modal.username': 'Nome utente',
  'modal.secret': 'Segreto TOTP',
  'modal.importSelected': 'Importa selezionati ({count})',
  'modal.cancel': 'Annulla',
  'modal.close': 'Chiudi',
  'modal.importing': 'Importazione in corso…',
  'modal.success': 'Voci importate: {count}.',
  'modal.partial': 'Voci importate: {count}, non riuscite: {failed}.',
  'modal.noneSelected': 'Seleziona almeno un account.',
  'modal.importedNote': 'I segreti vengono elaborati solo in memoria e non vengono mai registrati nei log.',

  'error.UNSUPPORTED_QR': 'Il codice QR non contiene un record TOTP supportato (otpauth://totp/... o export di Google Authenticator).',
  'error.INVALID_QR': 'Nessun codice QR leggibile trovato nell’immagine.',
  'error.UNSUPPORTED_IMAGE': 'Formato immagine non supportato. Sono ammessi PNG, JPEG e WebP.',
  'error.IMAGE_LOAD_FAILED': 'Impossibile caricare l’immagine.',
  'error.CLIPBOARD_UNAVAILABLE': 'Appunti non disponibili. Cattura il codice QR (Win+Maiusc+S) e premi Ctrl+V.',
  'error.NO_IMAGE_IN_CLIPBOARD': 'Nessuna immagine negli appunti. Cattura il codice QR (Win+Maiusc+S) e premi Ctrl+V.',
  'error.INVALID_OTPAUTH': 'URI otpauth:// non valido (manca un segreto Base32 valido).',
  'error.INVALID_MIGRATION': 'Codice QR di export di Google Authenticator non valido.',
  'error.NO_ACCOUNTS': 'Nessun account TOTP supportato trovato.',
  'error.UNSUPPORTED_FILE': 'Formato file non supportato o crittografato.',
  'error.IMPORT_FAILED': 'Importazione non riuscita.',
};

export const DICTS: Record<Lang, Dict> = { hr, en, de, fr, it };

const STORAGE_KEY = 'qpass.lang';

function isLang(value: string | null | undefined): value is Lang {
  return value === 'hr' || value === 'en' || value === 'de' || value === 'fr' || value === 'it';
}

export function detectLang(): Lang {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (isLang(stored)) return stored;
    }
  } catch {
    // localStorage može biti nedostupan (npr. Node testovi)
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
      const prefix = navigator.language.toLowerCase().split('-')[0] ?? '';
      if (isLang(prefix)) return prefix;
    }
  } catch {
    // zanemari
  }
  return 'hr';
}

let currentLang: Lang | null = null;
const listeners = new Set<() => void>();

export function getLang(): Lang {
  if (currentLang === null) currentLang = detectLang();
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // zanemari
  }
  for (const listener of listeners) listener();
}

export function subscribeLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function translate(lang: Lang, key: I18nKey, params?: Record<string, string | number>): string {
  const template = DICTS[lang][key] ?? DICTS.hr[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  );
}

/** Prevod greške prema kodu — nikad ne prikazuje sirovi sadržaj tajne. */
export function translateErrorCode(lang: Lang, code: TotpImportErrorCode | string): string {
  const key = `error.${code}` as I18nKey;
  if (key in DICTS[lang]) return DICTS[lang][key];
  return DICTS[lang]['error.IMPORT_FAILED'];
}

export interface I18n {
  lang: Lang;
  t: (key: I18nKey, params?: Record<string, string | number>) => string;
  errorText: (err: unknown) => string;
}

export function makeI18n(lang: Lang): I18n {
  return {
    lang,
    t: (key, params) => translate(lang, key, params),
    errorText: (err) => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
          ? (err as { code: string }).code
          : 'IMPORT_FAILED';
      return translateErrorCode(lang, code);
    },
  };
}
