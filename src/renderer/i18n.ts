/**
 * QPass — lokalizacija TOTP / 2FA uvoza (hr, en, de, fr, it).
 * Autor: Reconnect Dev
 *
 * Jezik se određuje iz spremljene postavke (localStorage) ili iz jezika
 * sustava (navigator.language), uz hrvatski kao zadani.
 * Modul je siguran za uvoz u Node testovima (nema DOM pristupa na vrhu modula).
 */
import type { TotpImportErrorCode } from '../shared/totp-import.js';
import { CONTEXT_MENU_LABELS } from '../shared/context-menu.js';
import { TRAY_LABELS } from '../shared/tray.js';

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
  ...CONTEXT_MENU_LABELS.hr,
  ...TRAY_LABELS.hr,
  'entry.loadQr': 'Učitaj QR sliku',
  'entry.pasteQr': 'Zalijepi QR (Ctrl+V)',
  'entry.pasteHint': 'Snimite QR kod (Win+Shift+S) i pritisnite Ctrl+V u ovom prozoru.',
  'entry.qrFilled': 'QR kod je očitan — TOTP tajna je popunjena.',
  'entry.showPassword': 'Prikaži lozinku',
  'entry.hidePassword': 'Sakrij lozinku',
  'entry.qrReading': 'Očitavanje QR koda…',

  'about.tabAbout': 'O aplikaciji',
  'about.tabHelp': 'Pomoć',
  'about.tabEula': 'EULA',
  'about.tagline': 'Lokalni post-kvantni sef lozinki.',
  'about.crypto': 'Kriptografija: Argon2id + ML-KEM-768 (PQC) + XChaCha20-Poly1305.',
  'about.formatPrefix': 'Format datoteke:',
  'about.formatCompat': '(kompatibilno sa starim',
  'about.and': 'i',
  'about.versionPrefix': 'Verzija:',
  'about.portableOn': 'Portable mod: DA',
  'about.autotypePrefix': 'Auto-Type: globalni prečac',
  'about.autotypeSuffix': '(KeePass stil).',
  'about.biometrics':
    'Brzo otključavanje: zaštita Windows računom (DPAPI) na Windowsu / Touch ID na macOS-u; isključeno po defaultu i u portable modu.',

  'quickUnlock.titleWin': 'Brzo otključavanje (Windows račun)',
  'quickUnlock.titleMac': 'Brzo otključavanje (Touch ID)',
  'quickUnlock.titleOther': 'Brzo otključavanje',
  'quickUnlock.descWin':
    'Isključeno je po defaultu. Ključ sefa čuva se zaštitom vašeg Windows računa (DPAPI putem Electron safeStorage). Ne traži Windows Hello ni biometrijsku potvrdu: svaki proces koji radi pod vašim računom može ga dešifrirati. Prikladno je za zaštitu od slučajnog pristupa (npr. pogleda preko ramena), ali ne štiti od zlonamjernog softvera koji radi kao vi.',
  'quickUnlock.descMac':
    'Isključeno je po defaultu. Ključ sefa čuva se u Keychainu, a otključavanje traži Touch ID potvrdu. U Portable modu je onemogućeno.',
  'quickUnlock.descOther':
    'Isključeno je po defaultu. Ključ sefa čuva se u sigurnosnom spremniku operativnog sustava (Electron safeStorage) bez dodatne korisničke potvrde.',
  'quickUnlock.enabled': 'Omogućeno',
  'quickUnlock.disabled': 'Isključeno',
  'quickUnlock.enable': 'Omogući',
  'quickUnlock.disable': 'Isključi',
  'quickUnlock.unavailable': 'Brzo otključavanje nije dostupno na ovom računalu.',
  'quickUnlock.portable': 'Portable mod: brzo otključavanje je onemogućeno (bez tragova na host računalu).',
  'quickUnlock.button': 'Brzo otključavanje',
  'quickUnlock.buttonMac': 'Touch ID',
  'quickUnlock.unlocking': 'Brzo otključavanje…',
  'quickUnlock.unlockFailed': 'Brzo otključavanje nije uspjelo. Unesite Master lozinku.',
  'about.licensePrefix': 'Licenca: izvorni kod je otvoren pod',
  'about.licenseSuffix': 'licencom.',
  'about.buildPrefix': 'Aplikaciju možete besplatno samostalno kompajlirati iz izvornog koda (vidi',
  'about.tipTitle': 'Sigurnosni savjet — 2FA (TOTP)',
  'about.tipBody':
    'QPass ne generira TOTP kodove i nema ugrađeni autentifikator. TOTP tajnu može pohraniti i uvesti u šifrirani sef (vidljiva je samo pri uređivanju zapisa i ne kopira se u međuspremnik) — za 2FA kodove koristite zasebni autentifikator na telefonu ili hardverski ključ. Za najkritičnije račune (primarni e-mail, internetsko bankarstvo) držite drugi faktor odvojeno od lozinki kako isti sef ne bi otkrio oba faktora odjednom. TOTP tajnu nikada ne spremajte u običnu tekstualnu datoteku, e-mail ili bilješku u oblaku izvan šifriranog sefa.',
  'about.detailsPrefix': 'Detalji:',
  'about.securityModel': 'Sigurnosni model i prijava ranjivosti:',
  'about.language': 'Jezik aplikacije',
  'about.loading': 'Učitavanje dokumenta…',
  'about.loadError': 'Dokument nije moguće učitati.',
  'about.back': 'Natrag',
  'about.lockLinksLabel': 'O aplikaciji, pomoć i licenca',

  'backup.githubHistoryWarning':
    'Svaki backup na GitHub stvara novi commit i stara verzija sefa ostaje u povijesti repozitorija — otvorljiva je starom master lozinkom. Nakon promjene lozinke koristite novi privatni repozitorij ili obrišite stari.',

  'changePassword.title': 'Promjena master lozinke',
  'changePassword.desc': 'Sef se ponovno šifrira novim ključem (novi DEK, sol i ML-KEM par).',
  'changePassword.current': 'Trenutna master lozinka',
  'changePassword.new': 'Nova master lozinka',
  'changePassword.confirm': 'Potvrda nove master lozinke',
  'changePassword.rulesLabel': 'Obavezni uvjeti jake master lozinke',
  'changePassword.ruleMet': 'ispunjeno',
  'changePassword.ruleUnmet': 'nije ispunjeno',
  'changePassword.rule.length': 'Najmanje 12 znakova',
  'changePassword.rule.lowercase': 'Malo slovo (a–z)',
  'changePassword.rule.uppercase': 'Veliko slovo (A–Z)',
  'changePassword.rule.digit': 'Broj (0–9)',
  'changePassword.rule.special': 'Specijalni znak (npr. ? = * ! @ #)',
  'changePassword.mismatch': 'Lozinke se ne podudaraju.',
  'changePassword.submit': 'Promijeni lozinku',
  'changePassword.busy': 'Mijenjam lozinku…',
  'changePassword.success': 'Master lozinka je promijenjena. Sef je ponovno šifriran novim ključevima.',
  'changePassword.quickUnlockResealed': 'Brzo otključavanje je ažurirano novim ključem.',
  'changePassword.quickUnlockDisabled':
    'Brzo otključavanje nije moglo biti ažurirano i onemogućeno je. Ponovno ga omogućite u Postavkama nakon provjere nove lozinke.',
  'changePassword.oldCopiesWarning':
    'Stare kopije sefa (lokalna mapa, GitHub, WebDAV) ostaju otvorljive starom master lozinkom. Nakon promjene pošaljite novi backup i obrišite stare kopije; na GitHubu stara verzija ostaje u povijesti repozitorija.',
  'changePassword.error.CHANGE_PASSWORD_INVALID_CURRENT': 'Trenutna lozinka nije ispravna.',
  'changePassword.error.CHANGE_PASSWORD_WEAK_NEW': 'Nova lozinka ne ispunjava sva pravila jake master lozinke.',
  'changePassword.error.CHANGE_PASSWORD_LOCKED': 'Sef je zaključan. Otključajte sef i pokušajte ponovno.',
  'changePassword.error.CHANGE_PASSWORD_FAILED': 'Promjena lozinke nije uspjela. Sef nije promijenjen.',

  'clipboard.clearManual': 'Očisti međuspremnik',
  'clipboard.cleared': 'Međuspremnik je obrisan.',
  'bridge.confirmTitle': 'Potvrda pristupa mostu',
  'bridge.confirmBody': 'Stranica {hostname} traži podatke za prijavu iz QPassa. Dopustiti slanje ovih zapisa?',
  'bridge.confirmService': 'Zapis',
  'bridge.confirmUsername': 'Korisničko ime',
  'bridge.confirmHint': 'Ako ne prepoznajete ovaj zahtjev, odbijte ga.',
  'bridge.confirmDeny': 'Odbij',
  'bridge.confirmAllowOnce': 'Dopusti jednom',
  'bridge.confirmAllowAlways': 'Uvijek dopusti za ovu domenu',
  'bridge.rotateToken': 'Rotiraj token',
  'bridge.rotateDone': 'Token je rotiran. Unesite novi token u ekstenziji.',
  'bridge.portLabel': 'Fiksni port mosta (prazno = slučajan port)',
  'bridge.portHint': 'Ako je odabrani port zauzet, koristi se slučajan port.',
  'bridge.savePort': 'Spremi port',
  'bridge.portSaved': 'Port je spremljen.',
  'bridge.portInvalid': 'Unesite port između 1024 i 65535 ili ostavite prazno.',
  'bridge.approvalsCount': 'Odobrene domene: {count}',
  'bridge.clearApprovals': 'Poništi odobrenja domena',
  'bridge.approvalsCleared': 'Odobrenja domena su poništena.',
  'bridge.notRunning':
    'Lokalni most trenutno nije pokrenut. Most se inače pokreće s aplikacijom, sluša samo na loopback adresi (127.0.0.1) i traži token; dok je sef zaključan vraća 423 i ne čita podatke, potvrde se otkazuju pri zaključavanju sefa, a datoteka tokena postoji i dok je sef zaključan.',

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
  ...CONTEXT_MENU_LABELS.en,
  ...TRAY_LABELS.en,
  'entry.loadQr': 'Load QR image',
  'entry.pasteQr': 'Paste QR (Ctrl+V)',
  'entry.pasteHint': 'Take a screenshot of the QR code (Win+Shift+S) and press Ctrl+V in this window.',
  'entry.qrFilled': 'QR code decoded — TOTP secret has been filled in.',
  'entry.showPassword': 'Show password',
  'entry.hidePassword': 'Hide password',
  'entry.qrReading': 'Reading QR code…',

  'about.tabAbout': 'About',
  'about.tabHelp': 'Help',
  'about.tabEula': 'EULA',
  'about.tagline': 'Local post-quantum password vault.',
  'about.crypto': 'Cryptography: Argon2id + ML-KEM-768 (PQC) + XChaCha20-Poly1305.',
  'about.formatPrefix': 'File format:',
  'about.formatCompat': '(compatible with legacy',
  'about.and': 'and',
  'about.versionPrefix': 'Version:',
  'about.portableOn': 'Portable mode: YES',
  'about.autotypePrefix': 'Auto-Type: global shortcut',
  'about.autotypeSuffix': '(KeePass style).',
  'about.biometrics':
    'Quick unlock: Windows account protection (DPAPI) on Windows / Touch ID on macOS; off by default and in portable mode.',

  'quickUnlock.titleWin': 'Quick unlock (Windows account)',
  'quickUnlock.titleMac': 'Quick unlock (Touch ID)',
  'quickUnlock.titleOther': 'Quick unlock',
  'quickUnlock.descWin':
    'Off by default. The vault key is protected by your Windows account (DPAPI via Electron safeStorage). It does not ask for Windows Hello or biometric confirmation: any process running as your user can decrypt it. It protects against casual access (e.g. shoulder-surfing), not against malware running as you.',
  'quickUnlock.descMac':
    'Off by default. The vault key is stored in Keychain and unlocking requires Touch ID confirmation. Disabled in Portable mode.',
  'quickUnlock.descOther':
    'Off by default. The vault key is stored in the operating system secure store (Electron safeStorage) without an additional user prompt.',
  'quickUnlock.enabled': 'Enabled',
  'quickUnlock.disabled': 'Disabled',
  'quickUnlock.enable': 'Enable',
  'quickUnlock.disable': 'Disable',
  'quickUnlock.unavailable': 'Quick unlock is not available on this computer.',
  'quickUnlock.portable': 'Portable mode: quick unlock is disabled (no traces left on the host computer).',
  'quickUnlock.button': 'Quick unlock',
  'quickUnlock.buttonMac': 'Touch ID',
  'quickUnlock.unlocking': 'Quick unlocking…',
  'quickUnlock.unlockFailed': 'Quick unlock failed. Enter the Master password.',
  'about.licensePrefix': 'License: source code is open under the',
  'about.licenseSuffix': 'license.',
  'about.buildPrefix': 'You can compile the application yourself for free from the source code (see',
  'about.tipTitle': 'Security tip — 2FA (TOTP)',
  'about.tipBody':
    'QPass does not generate TOTP codes and has no built-in authenticator. It can store and import a TOTP secret in the encrypted vault (visible only when editing an entry and never copied to the clipboard) — use a separate authenticator app on your phone or a hardware key for 2FA codes. For the most critical accounts (primary email, online banking), keep the second factor separate from passwords so that a single vault does not reveal both factors at once. Never store a TOTP secret in a plain text file, email or cloud note outside the encrypted vault.',
  'about.detailsPrefix': 'Details:',
  'about.securityModel': 'Security model and vulnerability disclosure:',
  'about.language': 'Application language',
  'about.loading': 'Loading document…',
  'about.loadError': 'The document could not be loaded.',
  'about.back': 'Back',
  'about.lockLinksLabel': 'About, help and license',

  'backup.githubHistoryWarning':
    'Each GitHub backup creates a new commit, and the previous vault version remains in the repository history — it can still be opened with the old master password. After changing the password, use a new private repository or delete the old one.',

  'changePassword.title': 'Change master password',
  'changePassword.desc': 'The vault is re-encrypted with new keys (new DEK, salt and ML-KEM key pair).',
  'changePassword.current': 'Current master password',
  'changePassword.new': 'New master password',
  'changePassword.confirm': 'Confirm new master password',
  'changePassword.rulesLabel': 'Mandatory strong master password rules',
  'changePassword.ruleMet': 'met',
  'changePassword.ruleUnmet': 'not met',
  'changePassword.rule.length': 'At least 12 characters',
  'changePassword.rule.lowercase': 'Lowercase letter (a–z)',
  'changePassword.rule.uppercase': 'Uppercase letter (A–Z)',
  'changePassword.rule.digit': 'Digit (0–9)',
  'changePassword.rule.special': 'Special character (e.g. ? = * ! @ #)',
  'changePassword.mismatch': 'Passwords do not match.',
  'changePassword.submit': 'Change password',
  'changePassword.busy': 'Changing password…',
  'changePassword.success': 'Master password changed. The vault has been re-encrypted with new keys.',
  'changePassword.quickUnlockResealed': 'Quick unlock has been updated with the new key.',
  'changePassword.quickUnlockDisabled':
    'Quick unlock could not be updated and has been disabled. Re-enable it in Settings after verifying the new password.',
  'changePassword.oldCopiesWarning':
    'Old vault copies (local folder, GitHub, WebDAV) remain openable with the old master password. After the change, send a new backup and delete the old copies; on GitHub the old version stays in the repository history.',
  'changePassword.error.CHANGE_PASSWORD_INVALID_CURRENT': 'The current password is incorrect.',
  'changePassword.error.CHANGE_PASSWORD_WEAK_NEW': 'The new password does not meet all strong master password rules.',
  'changePassword.error.CHANGE_PASSWORD_LOCKED': 'The vault is locked. Unlock the vault and try again.',
  'changePassword.error.CHANGE_PASSWORD_FAILED': 'Password change failed. The vault has not been changed.',

  'clipboard.clearManual': 'Clear clipboard',
  'clipboard.cleared': 'Clipboard cleared.',
  'bridge.confirmTitle': 'Bridge access confirmation',
  'bridge.confirmBody': 'The page {hostname} is requesting login data from QPass. Allow sending these entries?',
  'bridge.confirmService': 'Entry',
  'bridge.confirmUsername': 'Username',
  'bridge.confirmHint': 'If you do not recognize this request, deny it.',
  'bridge.confirmDeny': 'Deny',
  'bridge.confirmAllowOnce': 'Allow once',
  'bridge.confirmAllowAlways': 'Always allow for this domain',
  'bridge.rotateToken': 'Rotate token',
  'bridge.rotateDone': 'Token rotated. Enter the new token in the extension.',
  'bridge.portLabel': 'Fixed bridge port (empty = random port)',
  'bridge.portHint': 'If the chosen port is busy, a random port is used.',
  'bridge.savePort': 'Save port',
  'bridge.portSaved': 'Port saved.',
  'bridge.portInvalid': 'Enter a port between 1024 and 65535 or leave empty.',
  'bridge.approvalsCount': 'Approved domains: {count}',
  'bridge.clearApprovals': 'Revoke domain approvals',
  'bridge.approvalsCleared': 'Domain approvals revoked.',
  'bridge.notRunning':
    'The local bridge is not running. The bridge normally starts with the app, listens only on the loopback address (127.0.0.1) and requires a token; while the vault is locked it returns 423 and does not read data, pending confirmations are cancelled on lock, and the token file exists even while the vault is locked.',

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
  ...CONTEXT_MENU_LABELS.de,
  ...TRAY_LABELS.de,
  'entry.loadQr': 'QR-Bild laden',
  'entry.pasteQr': 'QR einfügen (Strg+V)',
  'entry.pasteHint': 'QR-Code aufnehmen (Win+Umschalt+S) und in diesem Fenster Strg+V drücken.',
  'entry.qrFilled': 'QR-Code gelesen — TOTP-Geheimnis wurde eingetragen.',
  'entry.showPassword': 'Passwort anzeigen',
  'entry.hidePassword': 'Passwort ausblenden',
  'entry.qrReading': 'QR-Code wird gelesen…',

  'about.tabAbout': 'Über',
  'about.tabHelp': 'Hilfe',
  'about.tabEula': 'EULA',
  'about.tagline': 'Lokaler Post-Quanten-Passworttresor.',
  'about.crypto': 'Kryptografie: Argon2id + ML-KEM-768 (PQC) + XChaCha20-Poly1305.',
  'about.formatPrefix': 'Dateiformat:',
  'about.formatCompat': '(kompatibel mit älteren',
  'about.and': 'und',
  'about.versionPrefix': 'Version:',
  'about.portableOn': 'Portable-Modus: JA',
  'about.autotypePrefix': 'Auto-Type: globaler Kurzbefehl',
  'about.autotypeSuffix': '(KeePass-Stil).',
  'about.biometrics':
    'Schnellentsperrung: Windows-Kontoschutz (DPAPI) unter Windows / Touch ID unter macOS; standardmäßig und im Portable-Modus deaktiviert.',

  'quickUnlock.titleWin': 'Schnellentsperrung (Windows-Konto)',
  'quickUnlock.titleMac': 'Schnellentsperrung (Touch ID)',
  'quickUnlock.titleOther': 'Schnellentsperrung',
  'quickUnlock.descWin':
    'Standardmäßig deaktiviert. Der Tresorschlüssel wird durch Ihr Windows-Konto geschützt (DPAPI über Electron safeStorage). Es wird weder Windows Hello noch eine biometrische Bestätigung abgefragt: Jeder Prozess, der unter Ihrem Benutzerkonto läuft, kann ihn entschlüsseln. Das schützt vor beiläufigem Zugriff (z. B. Mitlesen), nicht vor Schadsoftware, die als Sie läuft.',
  'quickUnlock.descMac':
    'Standardmäßig deaktiviert. Der Tresorschlüssel liegt im Keychain, und die Entsperrung erfordert eine Touch-ID-Bestätigung. Im Portable-Modus deaktiviert.',
  'quickUnlock.descOther':
    'Standardmäßig deaktiviert. Der Tresorschlüssel wird im Sicherheitsspeicher des Betriebssystems (Electron safeStorage) ohne zusätzliche Benutzerbestätigung gespeichert.',
  'quickUnlock.enabled': 'Aktiviert',
  'quickUnlock.disabled': 'Deaktiviert',
  'quickUnlock.enable': 'Aktivieren',
  'quickUnlock.disable': 'Deaktivieren',
  'quickUnlock.unavailable': 'Schnellentsperrung ist auf diesem Computer nicht verfügbar.',
  'quickUnlock.portable': 'Portable-Modus: Schnellentsperrung ist deaktiviert (keine Spuren auf dem Host-Rechner).',
  'quickUnlock.button': 'Schnellentsperrung',
  'quickUnlock.buttonMac': 'Touch ID',
  'quickUnlock.unlocking': 'Schnellentsperrung…',
  'quickUnlock.unlockFailed': 'Schnellentsperrung fehlgeschlagen. Geben Sie das Master-Passwort ein.',
  'about.licensePrefix': 'Lizenz: Der Quellcode ist quelloffen unter der',
  'about.licenseSuffix': 'Lizenz.',
  'about.buildPrefix': 'Sie können die Anwendung kostenlos selbst aus dem Quellcode kompilieren (siehe',
  'about.tipTitle': 'Sicherheitstipp — 2FA (TOTP)',
  'about.tipBody':
    'QPass erzeugt keine TOTP-Codes und hat keinen integrierten Authentifikator. Ein TOTP-Geheimnis kann im verschlüsselten Tresor gespeichert und importiert werden (sichtbar nur beim Bearbeiten eines Eintrags und wird nicht in die Zwischenablage kopiert) — für 2FA-Codes verwenden Sie eine separate Authentifikator-App auf dem Smartphone oder einen Hardware-Schlüssel. Für die kritischsten Konten (primäre E-Mail-Adresse, Online-Banking) sollten Sie den zweiten Faktor getrennt von den Passwörtern aufbewahren, damit derselbe Tresor nicht beide Faktoren gleichzeitig preisgibt. Speichern Sie ein TOTP-Geheimnis niemals in einer einfachen Textdatei, E-Mail oder Cloud-Notiz außerhalb des verschlüsselten Tresors.',
  'about.detailsPrefix': 'Details:',
  'about.securityModel': 'Sicherheitsmodell und Meldung von Sicherheitslücken:',
  'about.language': 'Anwendungssprache',
  'about.loading': 'Dokument wird geladen…',
  'about.loadError': 'Das Dokument konnte nicht geladen werden.',
  'about.back': 'Zurück',
  'about.lockLinksLabel': 'Über, Hilfe und Lizenz',

  'backup.githubHistoryWarning':
    'Jede Sicherung auf GitHub erstellt einen neuen Commit, und die vorherige Version des Tresors bleibt in der Repository-Historie — sie lässt sich weiterhin mit dem alten Master-Passwort öffnen. Verwenden Sie nach einer Passwortänderung ein neues privates Repository oder löschen Sie das alte.',

  'changePassword.title': 'Master-Passwort ändern',
  'changePassword.desc': 'Der Tresor wird mit neuen Schlüsseln neu verschlüsselt (neuer DEK, Salt und ML-KEM-Schlüsselpaar).',
  'changePassword.current': 'Aktuelles Master-Passwort',
  'changePassword.new': 'Neues Master-Passwort',
  'changePassword.confirm': 'Neues Master-Passwort bestätigen',
  'changePassword.rulesLabel': 'Verpflichtende Regeln für ein starkes Master-Passwort',
  'changePassword.ruleMet': 'erfüllt',
  'changePassword.ruleUnmet': 'nicht erfüllt',
  'changePassword.rule.length': 'Mindestens 12 Zeichen',
  'changePassword.rule.lowercase': 'Kleinbuchstabe (a–z)',
  'changePassword.rule.uppercase': 'Großbuchstabe (A–Z)',
  'changePassword.rule.digit': 'Ziffer (0–9)',
  'changePassword.rule.special': 'Sonderzeichen (z. B. ? = * ! @ #)',
  'changePassword.mismatch': 'Die Passwörter stimmen nicht überein.',
  'changePassword.submit': 'Passwort ändern',
  'changePassword.busy': 'Passwort wird geändert…',
  'changePassword.success': 'Master-Passwort geändert. Der Tresor wurde mit neuen Schlüsseln neu verschlüsselt.',
  'changePassword.quickUnlockResealed': 'Die Schnellentsperrung wurde mit dem neuen Schlüssel aktualisiert.',
  'changePassword.quickUnlockDisabled':
    'Die Schnellentsperrung konnte nicht aktualisiert werden und wurde deaktiviert. Aktivieren Sie sie in den Einstellungen erneut, nachdem Sie das neue Passwort überprüft haben.',
  'changePassword.oldCopiesWarning':
    'Alte Tresorkopien (lokaler Ordner, GitHub, WebDAV) bleiben mit dem alten Master-Passwort öffnenbar. Senden Sie nach der Änderung eine neue Sicherung und löschen Sie die alten Kopien; auf GitHub bleibt die alte Version in der Repository-Historie erhalten.',
  'changePassword.error.CHANGE_PASSWORD_INVALID_CURRENT': 'Das aktuelle Passwort ist falsch.',
  'changePassword.error.CHANGE_PASSWORD_WEAK_NEW': 'Das neue Passwort erfüllt nicht alle Regeln für ein starkes Master-Passwort.',
  'changePassword.error.CHANGE_PASSWORD_LOCKED': 'Der Tresor ist gesperrt. Entsperren Sie den Tresor und versuchen Sie es erneut.',
  'changePassword.error.CHANGE_PASSWORD_FAILED': 'Die Passwortänderung ist fehlgeschlagen. Der Tresor wurde nicht geändert.',

  'clipboard.clearManual': 'Zwischenablage leeren',
  'clipboard.cleared': 'Zwischenablage geleert.',
  'bridge.confirmTitle': 'Bestätigung des Bridge-Zugriffs',
  'bridge.confirmBody': 'Die Seite {hostname} fordert Anmeldedaten aus QPass an. Das Senden dieser Einträge erlauben?',
  'bridge.confirmService': 'Eintrag',
  'bridge.confirmUsername': 'Benutzername',
  'bridge.confirmHint': 'Wenn Sie diese Anfrage nicht kennen, lehnen Sie sie ab.',
  'bridge.confirmDeny': 'Ablehnen',
  'bridge.confirmAllowOnce': 'Einmal erlauben',
  'bridge.confirmAllowAlways': 'Für diese Domain immer erlauben',
  'bridge.rotateToken': 'Token rotieren',
  'bridge.rotateDone': 'Token rotiert. Geben Sie den neuen Token in der Erweiterung ein.',
  'bridge.portLabel': 'Fester Bridge-Port (leer = zufälliger Port)',
  'bridge.portHint': 'Ist der gewählte Port belegt, wird ein zufälliger Port verwendet.',
  'bridge.savePort': 'Port speichern',
  'bridge.portSaved': 'Port gespeichert.',
  'bridge.portInvalid': 'Geben Sie einen Port zwischen 1024 und 65535 ein oder lassen Sie das Feld leer.',
  'bridge.approvalsCount': 'Genehmigte Domains: {count}',
  'bridge.clearApprovals': 'Domain-Genehmigungen widerrufen',
  'bridge.approvalsCleared': 'Domain-Genehmigungen widerrufen.',
  'bridge.notRunning':
    'Die lokale Bridge läuft derzeit nicht. Die Bridge startet normalerweise mit der Anwendung, lauscht nur auf der Loopback-Adresse (127.0.0.1) und verlangt einen Token; solange der Tresor gesperrt ist, antwortet sie mit 423 und liest keine Daten, ausstehende Bestätigungen werden beim Sperren abgebrochen, und die Token-Datei existiert auch bei gesperrtem Tresor.',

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
  ...CONTEXT_MENU_LABELS.fr,
  ...TRAY_LABELS.fr,
  'entry.loadQr': 'Charger une image QR',
  'entry.pasteQr': 'Coller le QR (Ctrl+V)',
  'entry.pasteHint': 'Faites une capture du QR code (Win+Maj+S) puis appuyez sur Ctrl+V dans cette fenêtre.',
  'entry.qrFilled': 'QR code lu — le secret TOTP a été renseigné.',
  'entry.showPassword': 'Afficher le mot de passe',
  'entry.hidePassword': 'Masquer le mot de passe',
  'entry.qrReading': 'Lecture du QR code…',

  'about.tabAbout': 'À propos',
  'about.tabHelp': 'Aide',
  'about.tabEula': 'EULA',
  'about.tagline': 'Coffre de mots de passe local post-quantique.',
  'about.crypto': 'Cryptographie : Argon2id + ML-KEM-768 (PQC) + XChaCha20-Poly1305.',
  'about.formatPrefix': 'Format de fichier :',
  'about.formatCompat': '(compatible avec les anciens',
  'about.and': 'et',
  'about.versionPrefix': 'Version :',
  'about.portableOn': 'Mode Portable : OUI',
  'about.autotypePrefix': 'Auto-Type : raccourci global',
  'about.autotypeSuffix': '(style KeePass).',
  'about.biometrics':
    'Déverrouillage rapide : protection par le compte Windows (DPAPI) sous Windows / Touch ID sous macOS ; désactivé par défaut et en mode Portable.',

  'quickUnlock.titleWin': 'Déverrouillage rapide (compte Windows)',
  'quickUnlock.titleMac': 'Déverrouillage rapide (Touch ID)',
  'quickUnlock.titleOther': 'Déverrouillage rapide',
  'quickUnlock.descWin':
    'Désactivé par défaut. La clé du coffre est protégée par votre compte Windows (DPAPI via Electron safeStorage). Aucune demande Windows Hello ni confirmation biométrique n’est affichée : tout processus s’exécutant sous votre compte peut la déchiffrer. Cela protège contre un accès occasionnel (p. ex. regard par-dessus l’épaule), pas contre un logiciel malveillant exécuté sous votre compte.',
  'quickUnlock.descMac':
    'Désactivé par défaut. La clé du coffre est stockée dans le Keychain et le déverrouillage exige une confirmation Touch ID. Désactivé en mode Portable.',
  'quickUnlock.descOther':
    'Désactivé par défaut. La clé du coffre est stockée dans le magasin sécurisé du système (Electron safeStorage) sans confirmation supplémentaire de l’utilisateur.',
  'quickUnlock.enabled': 'Activé',
  'quickUnlock.disabled': 'Désactivé',
  'quickUnlock.enable': 'Activer',
  'quickUnlock.disable': 'Désactiver',
  'quickUnlock.unavailable': 'Le déverrouillage rapide n’est pas disponible sur cet ordinateur.',
  'quickUnlock.portable': 'Mode Portable : le déverrouillage rapide est désactivé (aucune trace sur l’ordinateur hôte).',
  'quickUnlock.button': 'Déverrouillage rapide',
  'quickUnlock.buttonMac': 'Touch ID',
  'quickUnlock.unlocking': 'Déverrouillage rapide…',
  'quickUnlock.unlockFailed': 'Le déverrouillage rapide a échoué. Saisissez le mot de passe maître.',
  'about.licensePrefix': 'Licence : le code source est ouvert sous licence',
  'about.licenseSuffix': '.',
  'about.buildPrefix': 'Vous pouvez compiler gratuitement l\'application vous-même à partir du code source (voir',
  'about.tipTitle': 'Conseil de sécurité — 2FA (TOTP)',
  'about.tipBody':
    'QPass ne génère pas de codes TOTP et n\'intègre pas d\'authentificateur. Il peut stocker et importer un secret TOTP dans le coffre chiffré (visible uniquement lors de la modification d\'une entrée et jamais copié dans le presse-papiers) — pour les codes 2FA, utilisez une application d\'authentification distincte sur votre téléphone ou une clé matérielle. Pour les comptes les plus critiques (messagerie principale, banque en ligne), conservez le second facteur séparé des mots de passe afin qu\'un même coffre ne révèle pas les deux facteurs à la fois. Ne stockez jamais un secret TOTP dans un simple fichier texte, un e-mail ou une note cloud en dehors du coffre chiffré.',
  'about.detailsPrefix': 'Détails :',
  'about.securityModel': 'Modèle de sécurité et signalement des vulnérabilités :',
  'about.language': 'Langue de l\'application',
  'about.loading': 'Chargement du document…',
  'about.loadError': 'Impossible de charger le document.',
  'about.back': 'Retour',
  'about.lockLinksLabel': 'À propos, aide et licence',

  'backup.githubHistoryWarning':
    'Chaque sauvegarde sur GitHub crée un nouveau commit et la version précédente du coffre reste dans l’historique du dépôt — elle peut toujours être ouverte avec l’ancien mot de passe maître. Après avoir changé le mot de passe, utilisez un nouveau dépôt privé ou supprimez l’ancien.',

  'changePassword.title': 'Changer le mot de passe maître',
  'changePassword.desc': 'Le coffre est rechiffré avec de nouvelles clés (nouveau DEK, sel et paire de clés ML-KEM).',
  'changePassword.current': 'Mot de passe maître actuel',
  'changePassword.new': 'Nouveau mot de passe maître',
  'changePassword.confirm': 'Confirmer le nouveau mot de passe maître',
  'changePassword.rulesLabel': 'Règles obligatoires d’un mot de passe maître fort',
  'changePassword.ruleMet': 'respectée',
  'changePassword.ruleUnmet': 'non respectée',
  'changePassword.rule.length': 'Au moins 12 caractères',
  'changePassword.rule.lowercase': 'Lettre minuscule (a–z)',
  'changePassword.rule.uppercase': 'Lettre majuscule (A–Z)',
  'changePassword.rule.digit': 'Chiffre (0–9)',
  'changePassword.rule.special': 'Caractère spécial (p. ex. ? = * ! @ #)',
  'changePassword.mismatch': 'Les mots de passe ne correspondent pas.',
  'changePassword.submit': 'Changer le mot de passe',
  'changePassword.busy': 'Changement du mot de passe…',
  'changePassword.success': 'Mot de passe maître changé. Le coffre a été rechiffré avec de nouvelles clés.',
  'changePassword.quickUnlockResealed': 'Le déverrouillage rapide a été mis à jour avec la nouvelle clé.',
  'changePassword.quickUnlockDisabled':
    'Le déverrouillage rapide n’a pas pu être mis à jour et a été désactivé. Réactivez-le dans les Paramètres après avoir vérifié le nouveau mot de passe.',
  'changePassword.oldCopiesWarning':
    'Les anciennes copies du coffre (dossier local, GitHub, WebDAV) restent ouvrables avec l’ancien mot de passe maître. Après le changement, envoyez une nouvelle sauvegarde et supprimez les anciennes copies ; sur GitHub, l’ancienne version reste dans l’historique du dépôt.',
  'changePassword.error.CHANGE_PASSWORD_INVALID_CURRENT': 'Le mot de passe actuel est incorrect.',
  'changePassword.error.CHANGE_PASSWORD_WEAK_NEW': 'Le nouveau mot de passe ne respecte pas toutes les règles d’un mot de passe maître fort.',
  'changePassword.error.CHANGE_PASSWORD_LOCKED': 'Le coffre est verrouillé. Déverrouillez-le et réessayez.',
  'changePassword.error.CHANGE_PASSWORD_FAILED': 'Le changement de mot de passe a échoué. Le coffre n’a pas été modifié.',

  'clipboard.clearManual': 'Effacer le presse-papiers',
  'clipboard.cleared': 'Presse-papiers effacé.',
  'bridge.confirmTitle': 'Confirmation d’accès au pont',
  'bridge.confirmBody': 'La page {hostname} demande des identifiants depuis QPass. Autoriser l’envoi de ces entrées ?',
  'bridge.confirmService': 'Entrée',
  'bridge.confirmUsername': 'Nom d’utilisateur',
  'bridge.confirmHint': 'Si vous ne reconnaissez pas cette demande, refusez-la.',
  'bridge.confirmDeny': 'Refuser',
  'bridge.confirmAllowOnce': 'Autoriser une fois',
  'bridge.confirmAllowAlways': 'Toujours autoriser pour ce domaine',
  'bridge.rotateToken': 'Renouveler le jeton',
  'bridge.rotateDone': 'Jeton renouvelé. Saisissez le nouveau jeton dans l’extension.',
  'bridge.portLabel': 'Port fixe du pont (vide = port aléatoire)',
  'bridge.portHint': 'Si le port choisi est occupé, un port aléatoire est utilisé.',
  'bridge.savePort': 'Enregistrer le port',
  'bridge.portSaved': 'Port enregistré.',
  'bridge.portInvalid': 'Saisissez un port entre 1024 et 65535 ou laissez vide.',
  'bridge.approvalsCount': 'Domaines approuvés : {count}',
  'bridge.clearApprovals': 'Révoquer les approbations de domaine',
  'bridge.approvalsCleared': 'Approbations de domaine révoquées.',
  'bridge.notRunning':
    'Le pont local n’est pas en cours d’exécution. Le pont démarre normalement avec l’application, écoute uniquement sur l’adresse de bouclage (127.0.0.1) et exige un jeton ; tant que le coffre est verrouillé, il renvoie 423 sans lire de données, les confirmations en attente sont annulées lors du verrouillage et le fichier de jeton existe même lorsque le coffre est verrouillé.',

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
  ...CONTEXT_MENU_LABELS.it,
  ...TRAY_LABELS.it,
  'entry.loadQr': 'Carica immagine QR',
  'entry.pasteQr': 'Incolla QR (Ctrl+V)',
  'entry.pasteHint': 'Cattura il codice QR (Win+Maiusc+S) e premi Ctrl+V in questa finestra.',
  'entry.qrFilled': 'Codice QR letto — il segreto TOTP è stato compilato.',
  'entry.showPassword': 'Mostra password',
  'entry.hidePassword': 'Nascondi password',
  'entry.qrReading': 'Lettura del codice QR…',

  'about.tabAbout': 'Informazioni',
  'about.tabHelp': 'Guida',
  'about.tabEula': 'EULA',
  'about.tagline': 'Cassaforte locale post-quantistica per password.',
  'about.crypto': 'Crittografia: Argon2id + ML-KEM-768 (PQC) + XChaCha20-Poly1305.',
  'about.formatPrefix': 'Formato file:',
  'about.formatCompat': '(compatibile con i vecchi',
  'about.and': 'e',
  'about.versionPrefix': 'Versione:',
  'about.portableOn': 'Modalità Portable: SÌ',
  'about.autotypePrefix': 'Auto-Type: scorciatoia globale',
  'about.autotypeSuffix': '(stile KeePass).',
  'about.biometrics':
    'Sblocco rapido: protezione tramite account Windows (DPAPI) su Windows / Touch ID su macOS; disattivato per impostazione predefinita e in modalità Portable.',

  'quickUnlock.titleWin': 'Sblocco rapido (account Windows)',
  'quickUnlock.titleMac': 'Sblocco rapido (Touch ID)',
  'quickUnlock.titleOther': 'Sblocco rapido',
  'quickUnlock.descWin':
    'Disattivato per impostazione predefinita. La chiave della cassaforte è protetta dal tuo account Windows (DPAPI tramite Electron safeStorage). Non richiede Windows Hello né conferma biometrica: qualsiasi processo in esecuzione con il tuo account può decifrarla. Protegge da accessi occasionali (ad es. sguardo indiscreto), non da malware in esecuzione come te.',
  'quickUnlock.descMac':
    'Disattivato per impostazione predefinita. La chiave della cassaforte è archiviata nel Keychain e lo sblocco richiede la conferma Touch ID. Disattivato in modalità Portable.',
  'quickUnlock.descOther':
    'Disattivato per impostazione predefinita. La chiave della cassaforte è archiviata nell’archivio sicuro del sistema operativo (Electron safeStorage) senza un’ulteriore conferma dell’utente.',
  'quickUnlock.enabled': 'Attivo',
  'quickUnlock.disabled': 'Disattivato',
  'quickUnlock.enable': 'Attiva',
  'quickUnlock.disable': 'Disattiva',
  'quickUnlock.unavailable': 'Lo sblocco rapido non è disponibile su questo computer.',
  'quickUnlock.portable': 'Modalità Portable: lo sblocco rapido è disattivato (nessuna traccia sul computer host).',
  'quickUnlock.button': 'Sblocco rapido',
  'quickUnlock.buttonMac': 'Touch ID',
  'quickUnlock.unlocking': 'Sblocco rapido…',
  'quickUnlock.unlockFailed': 'Sblocco rapido non riuscito. Inserisci la Master password.',
  'about.licensePrefix': 'Licenza: il codice sorgente è aperto con licenza',
  'about.licenseSuffix': '.',
  'about.buildPrefix': 'Puoi compilare gratuitamente l\'applicazione da solo dal codice sorgente (vedi',
  'about.tipTitle': 'Consiglio di sicurezza — 2FA (TOTP)',
  'about.tipBody':
    'QPass non genera codici TOTP e non include un autenticatore integrato. Può archiviare e importare un segreto TOTP nella cassaforte cifrata (visibile solo durante la modifica di una voce e mai copiato negli appunti) — per i codici 2FA usa un\'app di autenticazione separata sul telefono o una chiave hardware. Per gli account più critici (e-mail principale, home banking), tieni il secondo fattore separato dalle password, così che una stessa cassaforte non riveli entrambi i fattori contemporaneamente. Non salvare mai un segreto TOTP in un semplice file di testo, in un\'e-mail o in una nota cloud fuori dalla cassaforte cifrata.',
  'about.detailsPrefix': 'Dettagli:',
  'about.securityModel': 'Modello di sicurezza e segnalazione delle vulnerabilità:',
  'about.language': 'Lingua dell\'applicazione',
  'about.loading': 'Caricamento del documento…',
  'about.loadError': 'Impossibile caricare il documento.',
  'about.back': 'Indietro',
  'about.lockLinksLabel': 'Informazioni, guida e licenza',

  'backup.githubHistoryWarning':
    'Ogni backup su GitHub crea un nuovo commit e la versione precedente della cassaforte resta nella cronologia del repository — può ancora essere aperta con la vecchia password master. Dopo aver cambiato la password, usa un nuovo repository privato o elimina quello vecchio.',

  'changePassword.title': 'Cambia password master',
  'changePassword.desc': 'La cassaforte viene ricifrata con nuove chiavi (nuovo DEK, salt e coppia di chiavi ML-KEM).',
  'changePassword.current': 'Password master attuale',
  'changePassword.new': 'Nuova password master',
  'changePassword.confirm': 'Conferma nuova password master',
  'changePassword.rulesLabel': 'Regole obbligatorie per una password master forte',
  'changePassword.ruleMet': 'soddisfatta',
  'changePassword.ruleUnmet': 'non soddisfatta',
  'changePassword.rule.length': 'Almeno 12 caratteri',
  'changePassword.rule.lowercase': 'Lettera minuscola (a–z)',
  'changePassword.rule.uppercase': 'Lettera maiuscola (A–Z)',
  'changePassword.rule.digit': 'Cifra (0–9)',
  'changePassword.rule.special': 'Carattere speciale (es. ? = * ! @ #)',
  'changePassword.mismatch': 'Le password non coincidono.',
  'changePassword.submit': 'Cambia password',
  'changePassword.busy': 'Cambio password…',
  'changePassword.success': 'Password master cambiata. La cassaforte è stata ricifrata con nuove chiavi.',
  'changePassword.quickUnlockResealed': 'Lo sblocco rapido è stato aggiornato con la nuova chiave.',
  'changePassword.quickUnlockDisabled':
    'Lo sblocco rapido non può essere aggiornato ed è stato disabilitato. Riabilitalo nelle Impostazioni dopo aver verificato la nuova password.',
  'changePassword.oldCopiesWarning':
    'Le vecchie copie della cassaforte (cartella locale, GitHub, WebDAV) restano apribili con la vecchia password master. Dopo la modifica invia un nuovo backup ed elimina le vecchie copie; su GitHub la vecchia versione resta nella cronologia del repository.',
  'changePassword.error.CHANGE_PASSWORD_INVALID_CURRENT': 'La password attuale non è corretta.',
  'changePassword.error.CHANGE_PASSWORD_WEAK_NEW': 'La nuova password non soddisfa tutte le regole per una password master forte.',
  'changePassword.error.CHANGE_PASSWORD_LOCKED': 'La cassaforte è bloccata. Sbloccala e riprova.',
  'changePassword.error.CHANGE_PASSWORD_FAILED': 'Cambio password non riuscito. La cassaforte non è stata modificata.',

  'clipboard.clearManual': 'Svuota appunti',
  'clipboard.cleared': 'Appunti svuotati.',
  'bridge.confirmTitle': 'Conferma accesso al bridge',
  'bridge.confirmBody': 'La pagina {hostname} richiede i dati di accesso da QPass. Consentire l’invio di queste voci?',
  'bridge.confirmService': 'Voce',
  'bridge.confirmUsername': 'Nome utente',
  'bridge.confirmHint': 'Se non riconosci questa richiesta, rifiutala.',
  'bridge.confirmDeny': 'Rifiuta',
  'bridge.confirmAllowOnce': 'Consenti una volta',
  'bridge.confirmAllowAlways': 'Consenti sempre per questo dominio',
  'bridge.rotateToken': 'Ruota token',
  'bridge.rotateDone': 'Token ruotato. Inserisci il nuovo token nell’estensione.',
  'bridge.portLabel': 'Porta fissa del bridge (vuoto = porta casuale)',
  'bridge.portHint': 'Se la porta scelta è occupata, viene usata una porta casuale.',
  'bridge.savePort': 'Salva porta',
  'bridge.portSaved': 'Porta salvata.',
  'bridge.portInvalid': 'Inserisci una porta tra 1024 e 65535 o lascia vuoto.',
  'bridge.approvalsCount': 'Domini approvati: {count}',
  'bridge.clearApprovals': 'Revoca approvazioni domini',
  'bridge.approvalsCleared': 'Approvazioni domini revocate.',
  'bridge.notRunning':
    'Il ponte locale non è in esecuzione. Il ponte normalmente si avvia con l’applicazione, ascolta solo sull’indirizzo di loopback (127.0.0.1) e richiede un token; mentre la cassaforte è bloccata restituisce 423 e non legge dati, le conferme in sospeso vengono annullate al blocco e il file del token esiste anche con la cassaforte bloccata.',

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

/** Prevod stabilnog koda greške promjene lozinke; nepoznat kod → opća greška. */
export function translateChangePasswordError(lang: Lang, code: string): string {
  const key = `changePassword.error.${code}` as I18nKey;
  if (key in DICTS[lang]) return DICTS[lang][key];
  return DICTS[lang]['changePassword.error.CHANGE_PASSWORD_FAILED'];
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
