# Sigurnosna politika / Security Policy / Sicherheitsrichtlinie / Politique de sécurité / Politica di sicurezza

**QPass v1.2.2** · Autor: Reconnect Dev · datum revizije: 2026-12-14

Jezici / Languages: [Hrvatski](#dio-1--hrvatski) · [English](#part-2--english) · [Deutsch](#teil-3--deutsch) · [Français](#partie-4--français) · [Italiano](#parte-5--italiano)

Povezani dokumenti: [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) · [`LICENSE`](./LICENSE) · [`EULA.md`](./EULA.md) · [`HELP.md`](./HELP.md)

---

## Dio 1 — Hrvatski

### 1. Sigurnosni model

QPass je **Zero-Knowledge, Offline-First** upravitelj lozinki:

- **Zero-Knowledge** — ne postoji QPass server, račun ni klaud u vlasništvu projekta koji ikad vidi vašu Master lozinku, DEK ili dekriptirane zapise. Sve što napusti uređaj (npr. ručni backup na GitHub ili WebDAV) već je šifrirana `.qpass` datoteka.
- **Offline-First** — čitanje, pisanje, pretraga, pohrana TOTP tajni i Auto-Type rade bez mrežne veze. Mreža se koristi isključivo za ručni backup koji korisnik izričito pokrene.
- **Otvoreni kod** — cijeli izvorni kod dostupan je na službenom GitHub repozitoriju pod **MIT licencom** (`LICENSE`). Kriptografija namjerno koristi renomirane, javno revidirane biblioteke; "security by obscurity" nije dio modela.
- **Status sigurnosnog pregleda:** neovisna sigurnosna revizija QPassa **nije obavljena**. Kod je pregledan internim pregledom uz pomoć AI alata; to je interni pregled, nije neovisna revizija i ne predstavlja jamstvo sigurnosti.
- **Integritet izdanja:** svakom GitHub izdanju prilaže se `SHA256SUMS.txt` sa SHA-256 sažetcima artefakata (format kompatibilan s `sha256sum -c`; provjera u PowerShellu opisana je u `README.md`, odjeljak 4). Sažetak štiti od oštećenog ili nepotpunog preuzimanja, ali **ne dokazuje autentičnost**: datoteka sa sažecima nije potpisana, a binarne datoteke QPassa trenutačno **nisu potpisane** (Windows SmartScreen može prikazati upozorenje). Dok binarne datoteke ne budu potpisane, preuzimajte samo sa službenog repozitorija.

### 2. Kriptografija i format datoteke

| Sloj | Mehanizam | Detalji |
|---|---|---|
| Master lozinka → ključ | **Argon2id** (`hash-wasm`) | Zadano 128 MiB / 3 iteracije / paralelizam 1; parametri se provjeravaju unutar sigurnih granica pri svakom otključavanju. |
| Post-kvantna zaštita | **ML-KEM-768** (`@noble/post-quantum`) | Tajni KEM ključ omotan je HKDF-ključem izvedenim iz Master lozinke; DEK je omotan hibridnim KEK-om (password + KEM shared secret). |
| Šifriranje podataka | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-bitni ključ, 192-bitni nonce, AEAD tag; svako spremanje koristi novi nasumični nonce. |
| Vezivanje datoteke | **`RECDAT` AAD** | Magični potpis, verzija, duljina i cijelo JSON zaglavlje ulaze u dodatne autentificirane podatke. Izmjena zaglavlja ili zamjena ključeva poništava autentifikaciju. |
| Zaprečivanje ključeva | **HKDF-SHA256** | Zasebne domenske oznake za `kek-password`, `mlkem-sk-wrap` i `kek-hybrid`. |
| Zapis na disk | atomski `tmp → fsync → rename` | Privremene datoteke s pravima `0600`, `.bak` kopija i brisanje privremenih tajnih bajtova u `finally` blokovima. |

DEK se pri svakoj promjeni Master lozinke **rotira** — stara lozinka i stara kopija datoteke ne otključavaju novu verziju sefa.

### 3. Granice povjerenja u aplikaciji

- **Electron izolacija:** oba prozora (glavni i Quick-Picker) imaju `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`; navigacija i otvaranje novih prozora su zabranjeni.
- **CSP:** oba HTML documenta imaju strogi `Content-Security-Policy` — bez `eval`, inline skripti, plugina, frejmova i vanjskih izvora. Jedina iznimka je `'unsafe-inline'` u `style-src`, potreban za Reactova inline `style` svojstva; stilovi ne izvršavaju kod. U produkcijskom buildanom paketu `connect-src` je isključivo `'self'`; Vite HMR `ws:` izuzetak dodaje se samo u razvojnom načinu (`vite.config.ts`, `apply: 'serve'`).
- **IPC:** svaki kanal main procesa validira strogu `zod` shemu; renderer komunicira samo kroz tipizirani `contextBridge` i nema izravan pristup Node API-ju. Tajne se nikad ne vraćaju rendereru osim eksplicitno zatraženog zapisa (kopiranje u međuspremnik / prikaz uređivača).
- **Memorija i logovi:** Master lozinke, derivirani ključevi, ML-KEM tajni ključ i DEK drže se u `Uint8Array` i brišu `.fill(0)` u `finally` blokovima; `VaultSession.lock()` nulira DEK i uklanja zapise iz memorije. Nikakve lozinke, ključevi ni dekriptirani zapisi ne ispisuju se u konzolu ni u porukama grešaka.
- **Međuspremnik:** automatsko čišćenje nakon 10–120 s (zadano 20 s) briše sadržaj samo ako je u međuspremniku još uvijek vrijednost koju je QPass kopirao (pamti se samo SHA-256 hash, ne i vrijednost, i nulira se nakon brisanja/otkazivanja); ručno brisanje i zaključavanje sefa otkazuju timer i brišu kopirani sadržaj, a timer ne dira sef niti resetira idle auto-lock. Na Windowsu se kopirani unos označava formatima za izuzeće od Win+V povijesti i slanja u oblak; to ne vrijedi za već spremljene Win+V stavke, ne utječe na clipboard managere trećih strana i ne vrijedi za macOS/Linux.
- **Automatsko zaključavanje:** sef se zaključava nakon 5 minuta neaktivnosti (podesivo u Postavkama); zaključavanje pri mirovanju sustava ili zaključavanju zaslona zadano je uključeno i može se isključiti isključivo u Postavkama.
- **Lokalni most za ekstenziju:** HTTP poslužitelj sluša **isključivo na `127.0.0.1`** (slučajan port ili korisnikom odabrani fiksni port), prihvaća samo točan `Host: 127.0.0.1:<port>` (zaštita od DNS rebindinga) i traži `Authorization: Bearer <token>` (token od 32 bajta, CSPRNG, `timingSafeEqual`, CORS samo za `chrome-extension://`; Firefox nije podržan). Dostupna je samo ruta `POST /match`; nema pisanja, enumeracije ni izlaganja Master lozinke/DEK-a. Most se pokreće s aplikacijom; dok je sef zaključan, valjani zahtjevi vraćaju HTTP 423 i most ne čita podatke sefa, potvrde u tijeku otkazuju se pri zaključavanju sefa, a datoteka tokena postoji i dok je sef zaključan. Prvi zahtjev za domenu s odgovarajućim zapisima traži potvrdu korisnika u QPass prozoru (jednom / uvijek za domenu / odbij, timeout 30 s); trajna odobrenja spremaju se u `userData/qpass-bridge-approvals.json` i mogu se poništiti u Postavkama. Token se može rotirati u Postavkama (stari odmah nevažeći), čuva se u ekstenziji u `chrome.storage.local`, a u QPassu u `userData/bridge-token` s pravima `0600`. CORS/Origin nije autentifikacija: bilo koji lokalni proces istog korisnika koji može pročitati token može upućivati zahtjeve mostu dok je sef otključan (bez prethodno odobrene domene i dalje mora proći potvrdu u QPass prozoru).
- **Brzo otključavanje:** na Windowsu DEK štiti samo DPAPI (Electron `safeStorage`, opseg korisnika) — nema Windows Hello ni biometrijske potvrde, pa ga svaki proces istog korisnika može dešifrirati; na macOS-u ga čuva Keychain uz Touch ID potvrdu. Značajka je isključena po defaultu i u Portable modu.
- **Backup:** samo ručni prijenos već šifrirane datoteke; GitHub PAT i WebDAV lozinka čuvaju se putem `safeStorage`, a u Portable modu samo u memoriji sesije. WebDAV prihvaća **isključivo `https://`** (`http://` se odbija pri validaciji i prije slanja) jer se Basic autentifikacija šalje u zaglavlju zahtjeva. Za GitHub koristite **privatni repozitorij** i **fine-grained PAT ograničen na taj repozitorij**; svako slanje na istu putanju stvara novi commit pa **starije šifrirane verzije sefa ostaju u Git povijesti** — nakon promjene Master lozinke stare verzije mogu se i dalje otvoriti starom lozinkom (koristite novi repozitorij ili očistite povijest).

### 4. Poznati nalazi revizije ovisnosti

`npm audit --omit=dev` (2026-12-15) prijavljuje **1 visoku ranjivost** (paket `tar@7.5.24`, koji obuhvaća više advisoryja za `tar <= 8.0.1`):

- `get-windows@10.0.0` → `@mapbox/node-pre-gyp@2.0.3` → `tar@7.5.24` (visoka; ispravljena verzija je `tar@8.1.8`; sve 7.x verzije su ranjive, uključujući zadnju 7.5.24).

Ovo je isključivo *instalacijska* ovisnost: `@mapbox/node-pre-gyp` izvršava se samo u `install` skripti paketa `get-windows` tijekom `npm install`, za preuzimanje i raspakiranje prebuilt nativnog modula. Aplikacija ga u radu ne učitava niti njime raspakirava nepouzdane arhive; `tar` se ne izvršava u runtimeu. `npm audit --omit=dev` ga ipak prijavljuje jer se nalazi u produkcijskom stablu ovisnosti. Automatski ispravak nije primijenjen: `overrides` na `tar@8.1.8` lomi `node-pre-gyp@2.0.3` (`dest.on is not a function` / `extract needs input or file`) i `get-windows` postinstall ne uspije, a 7.x ispravak ne postoji. Kriptografske i mrežne ovisnosti koje se izvršavaju u produkciji (`@noble/*`, `hash-wasm`, `zod`, `react`) te Auto-Type ovisnosti (`get-windows` nativni modul, `@nut-tree-fork/libnut-win32`, `koffi`) **nemaju prijavljenih ranjivosti**. Nalaz se prati i ponovno procjenjuje pri svakom ažuriranju ovisnosti.

### 5. Podržane verzije

| Verzija | Podržano |
|---|---|
| 1.2.2 (trenutno izdanje) | Da |
| Starije verzije | Ne |

### 6. Odgovorna prijava ranjivosti

Molimo **ne otvarajte javni GitHub issue** za sigurnosne nedostatke. Prijavite ih privatno:

1. Otvorite **Security → Report a vulnerability** (privatna prijava) na službenom GitHub repozitoriju projekta Autora: Reconnect Dev. Ako ta opcija nije dostupna, kontaktirajte Autora privatnom porukom putem GitHub profila.
2. U prijavi navedite: verziju QPassa, platformu, korake za reprodukciju, dokaz koncepta i procijenjeni utjecaj.
3. **Ne uključujte** stvarne lozinke, TOTP tajne ni podatke iz vlastitog sefa u prijavu.
4. Potvrda primitka šalje se u najkraćem mogućem roku; koordinirano otkrivanje detalja javnosti provodi se nakon dostupnosti ispravka (standardno 90 dana, uz mogućnost produženja).
5. Prijave u dobroj vjeri koje ne krše privatnost drugih korisnika neće biti predmet pravnih postupaka.

### 7. Izvan opsega modela

QPass ne može zaštititi od: kompromitiranog operacijskog sustava ili antivirusa s pristupom memoriji procesa, slabe ili ponovno korištene Master lozinke, fizičkog pristupa otključanom uređaju, keyloggera ni zlonamjernih proširenja preglednika kojima ste sami dali token mosta.

---

## Part 2 — English

### 1. Security model

QPass is a **Zero-Knowledge, Offline-First** password manager:

- **Zero-Knowledge** — there is no QPass server, account, or project-controlled cloud that ever sees your Master Password, DEK, or decrypted entries. Anything leaving the device (e.g. manual backup to GitHub or WebDAV) is already an encrypted `.qpass` file.
- **Offline-First** — reading, writing, search, TOTP secret storage and Auto-Type work without network access. The network is used only for a manual backup explicitly triggered by the user.
- **Open source** — the entire codebase is published on the official GitHub repository under the **MIT license** (`LICENSE`). The cryptography intentionally uses well-known, publicly reviewed libraries; security by obscurity is not part of the model.
- **Security review status:** no independent security audit of QPass has been performed. The code has been reviewed internally with the help of AI tools; that internal review is not an independent audit and does not constitute a security guarantee.
- **Release integrity:** every GitHub Release includes `SHA256SUMS.txt` with SHA-256 checksums of the artifacts (format compatible with `sha256sum -c`; PowerShell verification is described in `README.md` Section 4). The checksum protects against a corrupted or incomplete download, but does **not** prove authenticity: the checksum file is not signed and the QPass binaries are currently **not code-signed** (Windows SmartScreen may warn). Until the binaries are code-signed, download only from the official repository.

### 2. Cryptography and file format

| Layer | Mechanism | Details |
|---|---|---|
| Master password → key | **Argon2id** (`hash-wasm`) | 128 MiB / 3 iterations / parallelism 1 by default; parameters validated against safe bounds on every unlock. |
| Post-quantum protection | **ML-KEM-768** (`@noble/post-quantum`) | The KEM secret key is wrapped with an HKDF key derived from the Master Password; the DEK is wrapped with a hybrid KEK (password + KEM shared secret). |
| Data encryption | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-bit key, 192-bit nonce, AEAD tag; a fresh random nonce is used for every save. |
| File binding | **`RECDAT` AAD** | Magic signature, version, length and the full JSON header are authenticated as additional authenticated data. Any header or key substitution invalidates authentication. |
| Key separation | **HKDF-SHA256** | Domain-separated labels for `kek-password`, `mlkem-sk-wrap` and `kek-hybrid`. |
| Disk writes | atomic `tmp → fsync → rename` | `0600` temporary files, a `.bak` copy, and zeroing of temporary secret bytes in `finally` blocks. |

The DEK is **rotated** whenever the Master Password changes — an old password plus an old copy of the file cannot unlock the new vault.

### 3. Trust boundaries in the application

- **Electron isolation:** both windows (main and Quick-Picker) use `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`; navigation and new windows are denied.
- **CSP:** both HTML documents enforce a strict `Content-Security-Policy` — no `eval`, inline scripts, plugins, frames or external sources. The only exception is `'unsafe-inline'` in `style-src`, required for React inline `style` props; styles do not execute code. In the production build `connect-src` is strictly `'self'`; the Vite HMR `ws:` exception is injected only in development mode (`vite.config.ts`, `apply: 'serve'`).
- **IPC:** every main-process channel validates a strict `zod` schema; the renderer only communicates through a typed `contextBridge` and has no direct Node API access. Secrets are not returned to the renderer except for the explicitly requested entry (clipboard copy / editor view).
- **Memory and logs:** Master Passwords, derived keys, the ML-KEM secret key and the DEK are held in `Uint8Array` buffers and zeroed with `.fill(0)` in `finally` blocks; `VaultSession.lock()` wipes the DEK and removes entries from memory. No password, key or decrypted entry is printed to the console or included in error messages.
- **Clipboard:** automatic clearing after 10–120 s (20 s by default) wipes the clipboard only if it still holds the value QPass copied (only a SHA-256 hash is kept, never the value, and it is zeroed after clearing/cancelling); manual clear and vault lock cancel the timer and wipe the copied value, and the timer never touches the vault or resets the idle auto-lock. On Windows the copied value is marked with formats excluding it from Win+V history and cloud clipboard upload; this does not cover entries already saved in Win+V, does not affect third-party clipboard managers, and does not apply to macOS/Linux.
- **Auto-lock:** the vault locks after 5 minutes of inactivity (configurable in Settings); locking on system sleep or screen lock is enabled by default and can be disabled only in Settings.
- **Extension bridge:** the HTTP server listens **only on `127.0.0.1`** (random port or user-selected fixed port), accepts only the exact `Host: 127.0.0.1:<port>` header (DNS rebinding protection) and requires `Authorization: Bearer <token>` (32-byte CSPRNG token, `timingSafeEqual`, CORS restricted to `chrome-extension://`; Firefox is not supported). Only `POST /match` exists; there is no write, enumeration, Master Password or DEK exposure. The bridge starts with the app; while the vault is locked, valid requests return HTTP 423 and the bridge does not read vault data, pending confirmations are cancelled on vault lock, and the token file exists even while the vault is locked. The first request for a domain with matching entries requires user confirmation in the QPass window (allow once / always for this domain / deny, 30 s timeout); persistent approvals are stored in `userData/qpass-bridge-approvals.json` and can be revoked in Settings. The token can be rotated in Settings (the old one stops working immediately), is stored in the extension in `chrome.storage.local`, and in QPass in `userData/bridge-token` with mode `0600`. CORS/Origin is not authentication: any local process of the same user that can read the token can send requests to the bridge while the vault is unlocked (domains not previously approved still require confirmation in the QPass window).
- **Quick unlock:** on Windows the DEK is protected only by DPAPI (Electron `safeStorage`, user scope) — there is no Windows Hello or biometric prompt, so any process of the same user can decrypt it; on macOS it is stored in Keychain with Touch ID confirmation. The feature is off by default and disabled in Portable mode.
- **Backup:** manual transfer of an already encrypted file only; GitHub PAT and WebDAV password are protected with `safeStorage`, or kept in session memory only in Portable mode. WebDAV accepts **`https://` only** (`http://` is rejected at validation and before sending) because Basic authentication is sent in the request header. For GitHub use a **private repository** and a **fine-grained PAT scoped to that repository**; each send to the same path creates a new commit, so **older encrypted vault versions remain in the Git history** — after changing the Master password, old versions can still be opened with the old password (use a new repository or clean the history).

### 4. Known dependency audit findings

`npm audit --omit=dev` (2026-12-15) reports **1 high severity vulnerability** (package `tar@7.5.24`, aggregating multiple advisories for `tar <= 8.0.1`):

- `get-windows@10.0.0` → `@mapbox/node-pre-gyp@2.0.3` → `tar@7.5.24` (high; fixed version is `tar@8.1.8`; all 7.x versions are affected, including the latest 7.5.24).

This is an *install-time-only* dependency: `@mapbox/node-pre-gyp` runs only in `get-windows`'s `install` script during `npm install` to download and extract the prebuilt native module. The running application does not load it or extract untrusted archives with it; `tar` is not executed at runtime. `npm audit --omit=dev` still reports it because it sits in the production dependency tree. No automatic fix is applied: `overrides` to `tar@8.1.8` breaks `node-pre-gyp@2.0.3` (`dest.on is not a function` / `extract needs input or file`) and `get-windows` postinstall fails, and no 7.x fix exists. Production-runtime crypto/network dependencies (`@noble/*`, `hash-wasm`, `zod`, `react`) and Auto-Type dependencies (`get-windows` native module, `@nut-tree-fork/libnut-win32`, `koffi`) have **no reported advisories**. The finding is tracked and re-evaluated on every dependency update.

### 5. Supported versions

| Version | Supported |
|---|---|
| 1.2.2 (current release) | Yes |
| Older versions | No |

### 6. Responsible disclosure

Please **do not open a public GitHub issue** for security flaws. Report privately:

1. Use **Security → Report a vulnerability** (private report) on the project's official GitHub repository by Reconnect Dev. If unavailable, contact the author privately via their GitHub profile.
2. Include: QPass version, platform, reproduction steps, proof of concept, and estimated impact.
3. **Do not include** real passwords, TOTP secrets, or data from your own vault in the report.
4. Receipt is acknowledged as soon as possible; public disclosure is coordinated after a fix is available (90 days by default, extendable where needed).
5. Good-faith reports that respect other users' privacy will not be subject to legal action.

### 7. Out of scope

QPass cannot protect against: a compromised operating system or antivirus with process-memory access, a weak or reused Master Password, physical access to an unlocked device, keyloggers, or malicious browser extensions to which you have given the bridge token yourself.

---

## Teil 3 — Deutsch

### 1. Sicherheitsmodell

QPass ist ein **Zero-Knowledge-, Offline-First-Passwortmanager**:

- **Zero-Knowledge** — es gibt keinen QPass-Server, kein Konto und keine vom Projekt kontrollierte Cloud, die jemals Ihr Master-Passwort, den DEK oder entschlüsselte Einträge sieht. Alles, was das Gerät verlässt (z. B. manuelles Backup auf GitHub oder WebDAV), ist bereits eine verschlüsselte `.qpass`-Datei.
- **Offline-First** — Lesen, Schreiben, Suche, Speicherung von TOTP-Geheimnissen und Auto-Type funktionieren ohne Netzwerkverbindung. Das Netzwerk wird ausschließlich für ein manuelles, vom Benutzer ausdrücklich gestartetes Backup verwendet.
- **Open Source** — der gesamte Quellcode ist im offiziellen GitHub-Repository unter der **MIT-Lizenz** (`LICENSE`) veröffentlicht. Die Kryptografie nutzt bewusst renommierte, öffentlich geprüfte Bibliotheken; Security by Obscurity ist kein Teil des Modells.

### 2. Kryptografie und Dateiformat

| Schicht | Mechanismus | Details |
|---|---|---|
| Master-Passwort → Schlüssel | **Argon2id** (`hash-wasm`) | Standard 128 MiB / 3 Iterationen / Parallelität 1; die Parameter werden bei jedem Entsperren gegen sichere Grenzen geprüft. |
| Post-Quanten-Schutz | **ML-KEM-768** (`@noble/post-quantum`) | Der geheime KEM-Schlüssel wird mit einem aus dem Master-Passwort abgeleiteten HKDF-Schlüssel verpackt; der DEK wird mit einem hybriden KEK (Passwort + KEM-Shared-Secret) verpackt. |
| Datenverschlüsselung | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-Bit-Schlüssel, 192-Bit-Nonce, AEAD-Tag; bei jedem Speichern wird eine neue zufällige Nonce verwendet. |
| Dateibindung | **`RECDAT`-AAD** | Magic-Signatur, Version, Länge und der gesamte JSON-Header werden als zusätzliche authentifizierte Daten gebunden. Jede Änderung am Header oder Schlüsselaustausch invalidiert die Authentifizierung. |
| Schlüsseltrennung | **HKDF-SHA256** | Getrennte Domänen-Labels für `kek-password`, `mlkem-sk-wrap` und `kek-hybrid`. |
| Schreiben auf Datenträger | atomar `tmp → fsync → rename` | Temporäre Dateien mit Rechten `0600`, `.bak`-Kopie und Nullsetzen temporärer geheimer Bytes in `finally`-Blöcken. |

Der DEK wird bei jeder Änderung des Master-Passworts **rotiert** — ein altes Passwort plus eine alte Dateikopie können den neuen Tresor nicht entsperren.

### 3. Vertrauensgrenzen in der Anwendung

- **Electron-Isolation:** beide Fenster (Hauptfenster und Quick-Picker) verwenden `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`; Navigation und neue Fenster sind gesperrt.
- **CSP:** beide HTML-Dokumente erzwingen eine strenge `Content-Security-Policy` — kein `eval`, keine Inline-Skripte, Plugins, Frames oder externen Quellen. Einzige Ausnahme ist `'unsafe-inline'` in `style-src`, erforderlich für React-Inline-`style`-Eigenschaften; Styles führen keinen Code aus. Im Produktions-Build ist `connect-src` strikt `'self'`; die Vite-HMR-`ws:`-Ausnahme wird nur im Entwicklungsmodus injiziert (`vite.config.ts`, `apply: 'serve'`).
- **IPC:** jeder Kanal des Main-Prozesses validiert ein strenges `zod`-Schema; der Renderer kommuniziert nur über eine typisierte `contextBridge` und hat keinen direkten Node-API-Zugriff. Geheimnisse werden nur für den ausdrücklich angeforderten Eintrag (Zwischenablage / Editor) an den Renderer zurückgegeben.
- **Speicher und Logs:** Master-Passwörter, abgeleitete Schlüssel, der geheime ML-KEM-Schlüssel und der DEK liegen in `Uint8Array`-Puffern und werden in `finally`-Blöcken mit `.fill(0)` genullt; `VaultSession.lock()` nullt den DEK und leert die Einträge im Speicher. Keine Passwörter, Schlüssel oder entschlüsselten Einträge werden in die Konsole oder in Fehlermeldungen geschrieben.
- **Zwischenablage:** die automatische Leerung nach 10–120 s (Standard 20 s) leert die Zwischenablage nur, wenn sie noch den von QPass kopierten Wert enthält (gespeichert wird nur ein SHA-256-Hash, nie der Wert, und er wird nach Leerung/Abbruch genullt); manuelles Leeren und Sperren des Tresors brechen den Timer ab und löschen den kopierten Wert; der Timer greift nicht auf den Tresor zu und setzt die automatische Inaktivitätssperre nicht zurück. Unter Windows wird der kopierte Wert mit Formaten markiert, die ihn vom Win+V-Verlauf und vom Cloud-Upload ausschließen; das gilt nicht für bereits in Win+V gespeicherte Einträge, hat keine Auswirkung auf Zwischenablage-Manager von Drittanbietern und gilt nicht für macOS/Linux.
- **Automatische Sperre:** der Tresor sperrt sich nach 5 Minuten Inaktivität (in den Einstellungen konfigurierbar); das Sperren bei Ruhezustand des Systems oder Bildschirmsperre ist standardmäßig aktiviert und kann ausschließlich in den Einstellungen deaktiviert werden.
- **Lokale Bridge für die Browser-Erweiterung:** der HTTP-Server lauscht **ausschließlich auf `127.0.0.1`** (zufälliger Port oder vom Benutzer gewählter fester Port), akzeptiert nur den exakten Header `Host: 127.0.0.1:<port>` (Schutz vor DNS-Rebinding) und verlangt `Authorization: Bearer <token>` (32-Byte-CSPRNG-Token, `timingSafeEqual`, CORS nur für `chrome-extension://`; Firefox wird nicht unterstützt). Es existiert nur `POST /match`; kein Schreiben, keine Enumeration, keine Preisgabe von Master-Passwort oder DEK. Die Bridge startet mit der Anwendung; solange der Tresor gesperrt ist, antworten gültige Anfragen mit HTTP 423 und die Bridge liest keine Tresordaten, ausstehende Bestätigungen werden beim Sperren des Tresors abgebrochen, und die Token-Datei existiert auch bei gesperrtem Tresor. Die erste Anfrage für eine Domain mit passenden Einträgen verlangt eine Bestätigung im QPass-Fenster (einmal / für diese Domain immer / ablehnen, 30 s Timeout); dauerhafte Genehmigungen werden in `userData/qpass-bridge-approvals.json` gespeichert und können in den Einstellungen widerrufen werden. Der Token kann in den Einstellungen rotiert werden (der alte wird sofort ungültig), liegt in der Erweiterung in `chrome.storage.local` und in QPass unter `userData/bridge-token` mit Rechten `0600`. CORS/Origin ist keine Authentifizierung: jeder lokale Prozess desselben Benutzers, der den Token lesen kann, kann Anfragen an die Bridge senden, solange der Tresor entsperrt ist (nicht zuvor genehmigte Domains erfordern weiterhin eine Bestätigung im QPass-Fenster).
- **Schnellentsperrung:** unter Windows schützt den DEK nur DPAPI (Electron `safeStorage`, Benutzerbereich) — es gibt weder Windows Hello noch eine biometrische Bestätigung, daher kann ihn jeder Prozess desselben Benutzers entschlüsseln; unter macOS liegt er im Keychain mit Touch-ID-Bestätigung. Die Funktion ist standardmäßig und im Portable-Modus deaktiviert.
- **Backup:** nur manuelle Übertragung der bereits verschlüsselten Datei; GitHub-PAT und WebDAV-Passwort werden per `safeStorage` geschützt oder im Portable-Modus nur im Sitzungsspeicher gehalten. WebDAV akzeptiert **nur `https://`** (`http://` wird bei der Validierung und vor dem Senden abgelehnt), da die Basic-Authentifizierung im Anfrage-Header übertragen wird. Für GitHub verwenden Sie ein **privates Repository** und ein **auf dieses Repository beschränktes Fine-grained PAT**; jedes Senden an denselben Pfad erzeugt einen neuen Commit, daher **bleiben ältere verschlüsselte Tresorversionen in der Git-Historie** — nach einer Änderung des Master-Passworts lassen sich alte Versionen weiterhin mit dem alten Passwort öffnen (neues Repository verwenden oder Historie bereinigen).

### 4. Bekannte Prüfungsergebnisse der Abhängigkeiten

`npm audit --omit=dev` (2026-12-15) meldet **1 hohe Schwachstelle** (Paket `tar@7.5.24`, das mehrere Advisories für `tar <= 8.0.1` bündelt):

- `get-windows@10.0.0` → `@mapbox/node-pre-gyp@2.0.3` → `tar@7.5.24` (hoch; behobene Version ist `tar@8.1.8`; alle 7.x-Versionen sind betroffen, einschließlich der neuesten 7.5.24).

Dies ist eine reine *Installationszeit*-Abhängigkeit: `@mapbox/node-pre-gyp` wird nur im `install`-Skript von `get-windows` während `npm install` ausgeführt, um das vorgebaute native Modul herunterzuladen und zu entpacken. Die laufende Anwendung lädt es nicht und entpackt damit keine nicht vertrauenswürdigen Archive; `tar` wird zur Laufzeit nicht ausgeführt. `npm audit --omit=dev` meldet es dennoch, weil es sich im Produktionsabhängigkeitsbaum befindet. Keine automatische Korrektur wird angewendet: `overrides` auf `tar@8.1.8` bricht `node-pre-gyp@2.0.3` (`dest.on is not a function` / `extract needs input or file`) und der `get-windows`-Postinstall schlägt fehl; eine 7.x-Korrektur existiert nicht. Die zur Laufzeit eingesetzten Krypto- und Netzwerkabhängigkeiten (`@noble/*`, `hash-wasm`, `zod`, `react`) sowie die Auto-Type-Abhängigkeiten (`get-windows` natives Modul, `@nut-tree-fork/libnut-win32`, `koffi`) haben **keine gemeldeten Schwachstellen**. Der Befund wird bei jeder Aktualisierung der Abhängigkeiten erneut bewertet.

### 5. Verantwortungsvolle Meldung von Schwachstellen

Bitte **öffnen Sie kein öffentliches GitHub-Issue** für Sicherheitsmängel. Melden Sie diese privat:

1. Nutzen Sie **Security → Report a vulnerability** (private Meldung) im offiziellen GitHub-Repository des Autors Reconnect Dev. Ist diese Option nicht verfügbar, kontaktieren Sie den Autor privat über sein GitHub-Profil.
2. Geben Sie an: QPass-Version, Plattform, Reproduktionsschritte, Proof of Concept und geschätzte Auswirkung.
3. **Fügen Sie keine** echten Passwörter, TOTP-Geheimnisse oder Daten aus Ihrem eigenen Tresor bei.
4. Der Eingang wird so schnell wie möglich bestätigt; die öffentliche Offenlegung erfolgt koordiniert nach Verfügbarkeit eines Fixes (standardmäßig 90 Tage, bei Bedarf verlängerbar).
5. Gutgläubige Meldungen, die die Privatsphäre anderer Nutzer nicht verletzen, werden nicht rechtlich verfolgt.

### 6. Außerhalb des Modells

QPass kann nicht schützen vor: kompromittiertem Betriebssystem oder Antivirus mit Prozessspeicher-Zugriff, schwachem oder wiederverwendetem Master-Passwort, physischem Zugriff auf ein entsperrtes Gerät, Keyloggern oder bösartigen Browser-Erweiterungen, denen Sie selbst den Bridge-Token gegeben haben.

---

## Partie 4 — Français

### 1. Modèle de sécurité

QPass est un gestionnaire de mots de passe **Zero-Knowledge et Offline-First** :

- **Zero-Knowledge** — il n'existe aucun serveur QPass, aucun compte ni cloud contrôlé par le projet qui voie jamais votre mot de passe maître, votre DEK ou vos entrées déchiffrées. Tout ce qui quitte l'appareil (par ex. une sauvegarde manuelle vers GitHub ou WebDAV) est déjà un fichier `.qpass` chiffré.
- **Offline-First** — la lecture, l'écriture, la recherche, le stockage des secrets TOTP et l'Auto-Type fonctionnent sans connexion réseau. Le réseau n'est utilisé que pour une sauvegarde manuelle déclenchée explicitement par l'utilisateur.
- **Open source** — tout le code source est publié sur le dépôt GitHub officiel sous **licence MIT** (`LICENSE`). La cryptographie utilise volontairement des bibliothèques reconnues et auditées publiquement ; la sécurité par l'obscurité ne fait pas partie du modèle.

### 2. Cryptographie et format de fichier

| Couche | Mécanisme | Détails |
|---|---|---|
| Mot de passe maître → clé | **Argon2id** (`hash-wasm`) | Par défaut 128 Mio / 3 itérations / parallélisme 1 ; les paramètres sont validés dans des bornes sûres à chaque déverrouillage. |
| Protection post-quantique | **ML-KEM-768** (`@noble/post-quantum`) | La clé secrète KEM est enveloppée par une clé HKDF dérivée du mot de passe maître ; le DEK est enveloppé par un KEK hybride (mot de passe + secret partagé KEM). |
| Chiffrement des données | **XChaCha20-Poly1305** (`@noble/ciphers`) | Clé de 256 bits, nonce de 192 bits, tag AEAD ; un nouveau nonce aléatoire est utilisé à chaque enregistrement. |
| Liaison du fichier | **AAD `RECDAT`** | La signature magique, la version, la longueur et tout l'en-tête JSON entrent dans les données authentifiées additionnelles. Toute modification de l'en-tête ou substitution de clé invalide l'authentification. |
| Séparation des clés | **HKDF-SHA256** | Étiquettes de domaine distinctes pour `kek-password`, `mlkem-sk-wrap` et `kek-hybrid`. |
| Écriture disque | atomique `tmp → fsync → rename` | Fichiers temporaires en `0600`, copie `.bak` et effacement des octets secrets temporaires dans des blocs `finally`. |

Le DEK est **rotaté** à chaque changement du mot de passe maître — un ancien mot de passe et une ancienne copie du fichier ne peuvent pas déverrouiller le nouveau coffre.

### 3. Frontières de confiance dans l'application

- **Isolation Electron :** les deux fenêtres (principale et Quick-Picker) utilisent `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true` ; la navigation et l'ouverture de nouvelles fenêtres sont interdites.
- **CSP :** les deux documents HTML appliquent une `Content-Security-Policy` stricte — pas d'`eval`, de scripts inline, de plugins, de cadres ni de sources externes. Seule exception : `'unsafe-inline'` dans `style-src`, nécessaire aux propriétés `style` inline de React ; les styles n'exécutent pas de code. Dans le build de production, `connect-src` vaut strictement `'self'` ; l'exception `ws:` du HMR Vite n'est injectée qu'en mode développement (`vite.config.ts`, `apply: 'serve'`).
- **IPC :** chaque canal du processus principal valide un schéma `zod` strict ; le renderer communique uniquement via un `contextBridge` typé et n'a aucun accès direct aux API Node. Les secrets ne sont renvoyés au renderer que pour l'entrée explicitement demandée (presse-papiers / éditeur).
- **Mémoire et journaux :** les mots de passe maîtres, clés dérivées, la clé secrète ML-KEM et le DEK sont conservés dans des `Uint8Array` et effacés avec `.fill(0)` dans des blocs `finally` ; `VaultSession.lock()` efface le DEK et vide les entrées de la mémoire. Aucun mot de passe, clé ou entrée déchiffrée n'est écrit dans la console ni dans les messages d'erreur.
- **Presse-papiers :** l'effacement automatique après 10–120 s (20 s par défaut) n'efface le presse-papiers que s'il contient encore la valeur copiée par QPass (seul un hachage SHA-256 est conservé, jamais la valeur, et il est remis à zéro après effacement/annulation) ; l'effacement manuel et le verrouillage du coffre annulent le minuteur et effacent la valeur copiée ; le minuteur n'accède pas au coffre et ne réinitialise pas le verrouillage automatique d'inactivité. Sous Windows, la valeur copiée est marquée par des formats l'excluant de l'historique Win+V et de l'envoi vers le cloud ; cela ne couvre pas les entrées déjà enregistrées dans Win+V, n'affecte pas les gestionnaires de presse-papiers tiers et ne s'applique pas à macOS/Linux.
- **Verrouillage automatique :** le coffre se verrouille après 5 minutes d'inactivité (configurable dans les Paramètres) ; le verrouillage lors de la mise en veille du système ou du verrouillage de l'écran est activé par défaut et ne peut être désactivé que dans les Paramètres.
- **Pont local pour l'extension navigateur :** le serveur HTTP écoute **uniquement sur `127.0.0.1`** (port aléatoire ou port fixe choisi par l'utilisateur), n'accepte que l'en-tête exact `Host: 127.0.0.1:<port>` (protection contre le DNS rebinding) et exige `Authorization: Bearer <token>` (jeton CSPRNG de 32 octets, `timingSafeEqual`, CORS limité à `chrome-extension://` ; Firefox n'est pas pris en charge). Seule la route `POST /match` existe ; pas d'écriture, pas d'énumération, aucune exposition du mot de passe maître ni du DEK. Le pont démarre avec l'application ; tant que le coffre est verrouillé, les requêtes valides renvoient HTTP 423 et le pont ne lit aucune donnée du coffre, les confirmations en attente sont annulées lors du verrouillage du coffre et le fichier de jeton existe même lorsque le coffre est verrouillé. La première requête pour un domaine avec des entrées correspondantes exige une confirmation dans la fenêtre QPass (autoriser une fois / toujours pour ce domaine / refuser, délai 30 s) ; les approbations permanentes sont stockées dans `userData/qpass-bridge-approvals.json` et peuvent être révoquées dans les Paramètres. Le jeton peut être renouvelé dans les Paramètres (l'ancien cesse immédiatement de fonctionner), est stocké dans l'extension dans `chrome.storage.local`, et dans QPass dans `userData/bridge-token` avec les droits `0600`. CORS/Origin n'est pas une authentification : tout processus local du même utilisateur capable de lire le jeton peut envoyer des requêtes au pont tant que le coffre est déverrouillé (les domaines non approuvés auparavant exigent toujours une confirmation dans la fenêtre QPass).
- **Déverrouillage rapide :** sous Windows, le DEK n’est protégé que par DPAPI (Electron `safeStorage`, portée utilisateur) — aucune demande Windows Hello ni confirmation biométrique, donc tout processus du même utilisateur peut le déchiffrer ; sous macOS, il est stocké dans le Keychain avec confirmation Touch ID. La fonction est désactivée par défaut et en mode Portable.
- **Sauvegarde :** transfert manuel du fichier déjà chiffré uniquement ; le PAT GitHub et le mot de passe WebDAV sont protégés par `safeStorage`, ou conservés uniquement en mémoire de session en mode Portable. WebDAV n'accepte que **`https://`** (`http://` est refusé à la validation et avant l'envoi), car l'authentification Basic est envoyée dans l'en-tête de la requête. Pour GitHub, utilisez un **dépôt privé** et un **PAT fine-grained limité à ce dépôt** ; chaque envoi vers le même chemin crée un nouveau commit, donc **les anciennes versions chiffrées du coffre restent dans l'historique Git** — après un changement du mot de passe maître, les anciennes versions restent ouvrables avec l'ancien mot de passe (utilisez un nouveau dépôt ou nettoyez l'historique).

### 4. Constats d'audit des dépendances

`npm audit --omit=dev` (2026-12-15) signale **1 vulnérabilité élevée** (paquet `tar@7.5.24`, regroupant plusieurs avis pour `tar <= 8.0.1`) :

- `get-windows@10.0.0` → `@mapbox/node-pre-gyp@2.0.3` → `tar@7.5.24` (élevée ; la version corrigée est `tar@8.1.8` ; toutes les versions 7.x sont affectées, y compris la dernière 7.5.24).

Il s'agit d'une dépendance *uniquement à l'installation* : `@mapbox/node-pre-gyp` s'exécute seulement dans le script `install` de `get-windows` lors de `npm install`, pour télécharger et extraire le module natif précompilé. L'application en cours d'exécution ne le charge pas et n'extrait pas d'archives non fiables avec lui ; `tar` n'est pas exécuté à l'exécution. `npm audit --omit=dev` le signale néanmoins car il se trouve dans l'arbre des dépendances de production. Aucun correctif automatique n'est appliqué : un `overrides` vers `tar@8.1.8` casse `node-pre-gyp@2.0.3` (`dest.on is not a function` / `extract needs input or file`) et le postinstall de `get-windows` échoue ; il n'existe pas de correctif 7.x. Les dépendances cryptographiques et réseau utilisées en production (`@noble/*`, `hash-wasm`, `zod`, `react`) et les dépendances Auto-Type (module natif `get-windows`, `@nut-tree-fork/libnut-win32`, `koffi`) **ne présentent aucune vulnérabilité signalée**. Le constat est suivi et réévalué à chaque mise à jour des dépendances.

### 5. Divulgation responsable

Merci de **ne pas ouvrir d'issue GitHub publique** pour des failles de sécurité. Signalez-les en privé :

1. Utilisez **Security → Report a vulnerability** (signalement privé) sur le dépôt GitHub officiel de l'auteur Reconnect Dev. Si l'option n'est pas disponible, contactez l'auteur en privé via son profil GitHub.
2. Indiquez : version de QPass, plateforme, étapes de reproduction, preuve de concept et impact estimé.
3. **N'incluez pas** de vrais mots de passe, secrets TOTP ou données de votre propre coffre dans le signalement.
4. L'accusé de réception est envoyé dès que possible ; la divulgation publique est coordonnée après disponibilité d'un correctif (90 jours par défaut, prolongeable si nécessaire).
5. Les signalements de bonne foi qui ne portent pas atteinte à la vie privée d'autres utilisateurs ne feront l'objet d'aucune action en justice.

### 6. Hors périmètre

QPass ne peut pas protéger contre : un système d'exploitation ou un antivirus compromis ayant accès à la mémoire du processus, un mot de passe maître faible ou réutilisé, l'accès physique à un appareil déverrouillé, les keyloggers ou les extensions navigateur malveillantes auxquelles vous avez vous-même fourni le jeton du pont.

---

## Parte 5 — Italiano

### 1. Modello di sicurezza

QPass è un gestore di password **Zero-Knowledge e Offline-First**:

- **Zero-Knowledge** — non esiste alcun server QPass, account o cloud controllato dal progetto che veda mai la tua Master Password, il DEK o le voci decifrate. Tutto ciò che lascia il dispositivo (ad es. backup manuale su GitHub o WebDAV) è già un file `.qpass` cifrato.
- **Offline-First** — lettura, scrittura, ricerca, archiviazione dei segreti TOTP e Auto-Type funzionano senza connessione di rete. La rete viene usata solo per un backup manuale avviato esplicitamente dall'utente.
- **Open source** — l'intero codice sorgente è pubblicato sul repository GitHub ufficiale con **licenza MIT** (`LICENSE`). La crittografia utilizza intenzionalmente librerie note e revisionate pubblicamente; la sicurezza per oscurità non fa parte del modello.

### 2. Crittografia e formato del file

| Livello | Meccanismo | Dettagli |
|---|---|---|
| Master password → chiave | **Argon2id** (`hash-wasm`) | Predefinito 128 MiB / 3 iterazioni / parallelismo 1; i parametri vengono verificati entro limiti sicuri a ogni sblocco. |
| Protezione post-quantistica | **ML-KEM-768** (`@noble/post-quantum`) | La chiave segreta KEM è avvolta con una chiave HKDF derivata dalla Master Password; il DEK è avvolto con un KEK ibrido (password + segreto condiviso KEM). |
| Cifratura dei dati | **XChaCha20-Poly1305** (`@noble/ciphers`) | Chiave a 256 bit, nonce a 192 bit, tag AEAD; a ogni salvataggio viene usato un nuovo nonce casuale. |
| Legame del file | **AAD `RECDAT`** | Firma magica, versione, lunghezza e l'intero header JSON sono autenticati come dati autenticati aggiuntivi. Qualsiasi modifica all'header o sostituzione di chiave invalida l'autenticazione. |
| Separazione delle chiavi | **HKDF-SHA256** | Etichette di dominio distinte per `kek-password`, `mlkem-sk-wrap` e `kek-hybrid`. |
| Scrittura su disco | atomica `tmp → fsync → rename` | File temporanei con permessi `0600`, copia `.bak` e azzeramento dei byte segreti temporanei nei blocchi `finally`. |

Il DEK viene **ruotato** a ogni modifica della Master Password — una vecchia password e una vecchia copia del file non sbloccano la nuova cassaforte.

### 3. Confini di fiducia nell'applicazione

- **Isolamento Electron:** entrambe le finestre (principale e Quick-Picker) usano `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`; navigazione e nuove finestre sono bloccate.
- **CSP:** entrambi i documenti HTML applicano una `Content-Security-Policy` rigorosa — niente `eval`, script inline, plugin, frame o sorgenti esterne. Unica eccezione è `'unsafe-inline'` in `style-src`, necessario per le proprietà `style` inline di React; gli stili non eseguono codice. Nella build di produzione `connect-src` è rigorosamente `'self'`; l'eccezione `ws:` del HMR di Vite viene iniettata solo in modalità sviluppo (`vite.config.ts`, `apply: 'serve'`).
- **IPC:** ogni canale del processo main convalida uno schema `zod` rigoroso; il renderer comunica solo tramite `contextBridge` tipizzato e non ha accesso diretto alle API Node. I segreti non vengono restituiti al renderer se non per la voce esplicitamente richiesta (appunti / editor).
- **Memoria e log:** Master Password, chiavi derivate, chiave segreta ML-KEM e DEK sono mantenuti in `Uint8Array` e azzerati con `.fill(0)` nei blocchi `finally`; `VaultSession.lock()` azzera il DEK e svuota le voci dalla memoria. Nessuna password, chiave o voce decifrata viene scritta nella console o nei messaggi di errore.
- **Appunti:** la cancellazione automatica dopo 10–120 s (predefinito 20 s) svuota gli appunti solo se contengono ancora il valore copiato da QPass (viene conservato solo un hash SHA-256, mai il valore, azzerato dopo cancellazione/annullamento); la cancellazione manuale e il blocco della cassaforte annullano il timer e cancellano il valore copiato; il timer non accede alla cassaforte e non reimposta il blocco automatico per inattività. Su Windows il valore copiato viene contrassegnato con formati che lo escludono dalla cronologia Win+V e dal caricamento nel cloud; questo non vale per le voci già salvate in Win+V, non influisce sui gestori di appunti di terze parti e non si applica a macOS/Linux.
- **Blocco automatico:** la cassaforte si blocca dopo 5 minuti di inattività (configurabile nelle Impostazioni); il blocco in caso di sospensione del sistema o blocco dello schermo è attivo per impostazione predefinita e può essere disattivato solo nelle Impostazioni.
- **Bridge locale per l'estensione del browser:** il server HTTP ascolta **esclusivamente su `127.0.0.1`** (porta casuale o porta fissa scelta dall'utente), accetta solo l'intestazione esatta `Host: 127.0.0.1:<port>` (protezione dal DNS rebinding) e richiede `Authorization: Bearer <token>` (token CSPRNG di 32 byte, `timingSafeEqual`, CORS limitato a `chrome-extension://`; Firefox non è supportato). Esiste solo la rotta `POST /match`; nessuna scrittura, nessuna enumerazione, nessuna esposizione di Master Password o DEK. Il ponte si avvia con l'applicazione; mentre la cassaforte è bloccata, le richieste valide restituiscono HTTP 423 e il ponte non legge dati della cassaforte, le conferme in sospeso vengono annullate al blocco della cassaforte e il file del token esiste anche con la cassaforte bloccata. La prima richiesta per un dominio con voci corrispondenti richiede una conferma nella finestra QPass (consenti una volta / consenti sempre per questo dominio / rifiuta, timeout 30 s); le approvazioni permanenti sono salvate in `userData/qpass-bridge-approvals.json` e possono essere revocate nelle Impostazioni. Il token può essere ruotato nelle Impostazioni (il vecchio smette subito di funzionare), è salvato nell'estensione in `chrome.storage.local`, in QPass in `userData/bridge-token` con permessi `0600`. CORS/Origin non è autenticazione: qualsiasi processo locale dello stesso utente che possa leggere il token può inviare richieste al ponte mentre la cassaforte è sbloccata (i domini non approvati in precedenza richiedono comunque conferma nella finestra QPass).
- **Sblocco rapido:** su Windows il DEK è protetto solo da DPAPI (Electron `safeStorage`, ambito utente) — nessuna richiesta Windows Hello né conferma biometrica, quindi qualsiasi processo dello stesso utente può decifrarlo; su macOS è archiviato nel Keychain con conferma Touch ID. La funzione è disattivata per impostazione predefinita e in modalità Portable.
- **Backup:** solo trasferimento manuale del file già cifrato; il PAT GitHub e la password WebDAV sono protetti con `safeStorage`, oppure mantenuti solo in memoria di sessione in modalità Portable. WebDAV accetta **solo `https://`** (`http://` viene rifiutato in validazione e prima dell'invio), perché l'autenticazione Basic viene inviata nell'intestazione della richiesta. Per GitHub usa un **repository privato** e un **PAT fine-grained limitato a quel repository**; ogni invio allo stesso percorso crea un nuovo commit, quindi **le versioni cifrate precedenti della cassaforte restano nella cronologia Git** — dopo la modifica della Master Password le versioni precedenti restano apribili con la vecchia password (usa un nuovo repository o pulisci la cronologia).

### 4. Risultati noti dell'audit delle dipendenze

`npm audit --omit=dev` (2026-12-15) segnala **1 vulnerabilità alta** (pacchetto `tar@7.5.24`, che raggruppa più advisory per `tar <= 8.0.1`):

- `get-windows@10.0.0` → `@mapbox/node-pre-gyp@2.0.3` → `tar@7.5.24` (alta; la versione corretta è `tar@8.1.8`; tutte le versioni 7.x sono interessate, inclusa l'ultima 7.5.24).

Si tratta di una dipendenza *solo in fase di installazione*: `@mapbox/node-pre-gyp` viene eseguito solo nello script `install` di `get-windows` durante `npm install`, per scaricare ed estrarre il modulo nativo precompilato. L'applicazione in esecuzione non lo carica e non estrae archivi non affidabili con esso; `tar` non viene eseguito a runtime. `npm audit --omit=dev` lo segnala comunque perché si trova nell'albero delle dipendenze di produzione. Non viene applicata alcuna correzione automatica: un `overrides` su `tar@8.1.8` rompe `node-pre-gyp@2.0.3` (`dest.on is not a function` / `extract needs input or file`) e il postinstall di `get-windows` fallisce; non esiste una correzione 7.x. Le dipendenze crittografiche e di rete usate in produzione (`@noble/*`, `hash-wasm`, `zod`, `react`) e le dipendenze Auto-Type (modulo nativo `get-windows`, `@nut-tree-fork/libnut-win32`, `koffi`) **non presentano vulnerabilità segnalate**. Il risultato viene monitorato e rivalutato a ogni aggiornamento delle dipendenze.

### 5. Segnalazione responsabile

Si prega di **non aprire issue GitHub pubbliche** per falle di sicurezza. Segnalale in privato:

1. Usa **Security → Report a vulnerability** (segnalazione privata) sul repository GitHub ufficiale dell'autore Reconnect Dev. Se l'opzione non è disponibile, contatta l'autore in privato tramite il suo profilo GitHub.
2. Indica: versione di QPass, piattaforma, passaggi di riproduzione, proof of concept e impatto stimato.
3. **Non includere** password reali, segreti TOTP o dati della tua cassaforte nella segnalazione.
4. La conferma di ricezione viene inviata il prima possibile; la divulgazione pubblica è coordinata dopo la disponibilità di una correzione (90 giorni per impostazione predefinita, prorogabili se necessario).
5. Le segnalazioni in buona fede che non violano la privacy di altri utenti non saranno oggetto di azioni legali.

### 6. Fuori ambito

QPass non può proteggere da: sistema operativo o antivirus compromesso con accesso alla memoria del processo, Master Password debole o riutilizzata, accesso fisico a un dispositivo sbloccato, keylogger o estensioni del browser malevole a cui hai fornito tu stesso il token del bridge.
