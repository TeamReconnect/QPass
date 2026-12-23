# QPass — Politika privatnosti / Privacy Policy

**QPass v1.2.2** · Autor: Reconnect Dev · datum revizije: 2026-12-18

Jezici / Languages: [Hrvatski](#hrvatski) · [English](#english)

Povezani dokumenti: [`SECURITY_HR.md`](./SECURITY_HR.md) · [`SECURITY.md`](./SECURITY.md) · [`EULA_HR.md`](./EULA_HR.md) · [`HELP_HR.md`](./HELP_HR.md) · [`LICENSE`](./LICENSE)

---

## Hrvatski

Last synced with QPass v1.2.2

### 1. Sažetak

QPass je **offline-first, zero-knowledge (lokalno)** upravitelj lozinkama. Pojam „zero-knowledge” ovdje znači da aplikacija ne posjeduje poslužitelj, ne stvara korisničke račune i ne prikuplja telemetriju, analitiku ni podatke o korištenju, pa Master lozinka, DEK ni dekriptirani podaci nikada ne napuštaju vaš uređaj; to nije kriptografski protokol dokazivanja bez znanja. Svi podaci sefa ostaju na vašem uređaju, šifrirani vašom Master lozinkom, osim ako vi izričito ne pokrenete ručni backup na odredište koje sami odaberete.

### 2. Podaci koje QPass obrađuje lokalno

| Podatak | Gdje se nalazi | Svrha |
|---|---|---|
| Šifrirani sef (`.qpass`) | Datoteka koju odaberete pri stvaranju sefa | Pohrana lozinki, TOTP tajni i povezanih zapisa |
| Sigurnosne postavke (auto-lock, brisanje međuspremnika, zaključavanje pri mirovanju / zaključavanju zaslona) | Šifrirani sef (`.qpass`) | Pohrana sigurnosnih postavki zajedno sa sefom |
| Jezik sučelja | Mapa `userData` (ili `vault-data` u Portable modu) | Odabrani jezik aplikacije |
| Konfiguracija Auto-Typea | `auto-type.json` u mapi `userData` | Prečac i ponašanje automatskog upisa |
| Postavke aplikacije (tray ponašanje) | `app-settings.json` u mapi `userData` | Zatvaranje (X) u tray i zaključavanje pri skrivanju u tray (dostupno i pri zaključanom sefu) |
| Token lokalnog mosta | `userData/bridge-token` (zatražena prava `0600`; na Windowsu vrijede ACL-ovi mape korisničkog profila) | Autentifikacija browser ekstenzije prema `127.0.0.1` |
| Konfiguracija i odobrenja mosta | `userData/qpass-bridge.json`, `userData/qpass-bridge-approvals.json` | Fiksni port i domene kojima je korisnik trajno dopustio pristup |
| Tajne za backup (GitHub PAT, WebDAV lozinka) | Šifrirani spremnik Electron `safeStorage`; u Portable modu samo memorija sesije | Pristup odabranom backup odredištu |
| DEK i dekriptirani zapisi | Samo radna memorija procesa dok je sef otključan | Rad aplikacije; brišu se pri zaključavanju sefa |

Svi navedeni podaci pohranjuju se isključivo na vašem računalu odnosno na USB mediju u Portable modu. U Portable modu Windows izvan aplikacije može i dalje zadržati tragove (npr. Prefetch unose, Recent items/jump liste, crash dumpove ili povijest međuspremnika).

### 3. Što QPass ne prikuplja

- **Nema telemetrije, analitike ni izvještaja o padovima.**
- **Nema QPass korisničkih računa, poslužitelja ni oblačne sinkronizacije.**
- **Ne prikupljaju se** Master lozinka, DEK, dekriptirani zapisi, TOTP tajne, povijest međuspremnika, popis instaliranih aplikacija ni podaci o lokaciji.
- Aplikacija ne sadrži oglašivačke niti partnerske SDK-ove.

### 4. Mrežna komunikacija

QPass koristi mrežu isključivo u sljedećim slučajevima:

1. **Ručni Cloud Backup** — samo kada korisnik izričito klikne *Pošalji backup*. Šalje se već šifrirana `.qpass` datoteka na odredište koje odabere korisnik: lokalna sinkronizirana mapa (npr. Google Drive ili OneDrive), privatni GitHub repozitorij ili WebDAV poslužitelj. Na tim odredištima vrijede pravila privatnosti odgovarajućeg pružatelja usluge.
2. **Lokalni most za browser ekstenziju** — sluša isključivo na `127.0.0.1`, prihvaća samo točan `Host: 127.0.0.1:<port>`, prima zahtjeve samo od ekstenzija podrijetla `chrome-extension://` uz Bearer token i za novu domenu traži potvrdu u QPass prozoru. Most se pokreće s aplikacijom; dok je sef zaključan, valjani zahtjevi vraćaju HTTP 423 i ne čitaju podatke, potvrde u tijeku otkazuju se pri zaključavanju sefa, a datoteka tokena postoji i dok je sef zaključan. Promet ne napušta računalo.

Nema pozadinske sinkronizacije, automatskog slanja podataka ni provjere ažurnosti putem vanjskih servisa.

### 5. Brzo otključavanje i zaštita operativnog sustava

Brzo otključavanje je isključeno po defaultu. Ako ga omogućite, na Windowsu se DEK štiti Electron `safeStorage` mehanizmom (DPAPI, opseg korisnika) — bez Windows Hello ni biometrijske potvrde. QPass ne pristupa biometrijskim uzorcima. U Portable modu spremanje ključa je onemogućeno.

### 6. Međuspremnik i lokalne datoteke

Kopirani korisničko ime ili lozinka automatski se brišu iz međuspremnika nakon 20 sekundi (podesivo 10–120 sekundi). TOTP tajna se ne kopira u međuspremnik. Brisanje se izvršava samo ako je u međuspremniku još uvijek kopirana vrijednost (pamti se samo SHA-256 hash); ručno brisanje i zaključavanje sefa također brišu kopirani sadržaj. Na Windowsu QPass kopirani unos označava kao izuzet od Win+V povijesti i slanja u oblak; ako upis tih formata izuzeća ne uspije, QPass se vraća na običan tekstualni upis kako kopija ne bi bila izgubljena (tada izuzeće nije primijenjeno). To ne vrijedi za već spremljene Win+V stavke i ne utječe na clipboard managere trećih strana. Sef se automatski zaključava nakon 5 minuta neaktivnosti (podesivo u Postavkama); zaključavanje pri mirovanju ili zaključavanju zaslona zadano je uključeno i može se isključiti isključivo u Postavkama. QPass ne zapisuje sadržaj sefa ni tajne u datoteke dnevnika (logove).

### 7. Vaša prava i brisanje podataka

Budući da Autor ne obrađuje niti pohranjuje vaše osobne podatke na svojim sustavima, sva prava iz Opće uredbe o zaštiti podataka (GDPR) ostvarujete izravno na svom uređaju:

- **Pristup i prijenosnost** — datoteka `.qpass` sadrži vaše podatke i možete je sigurnosno kopirati ili izvesti u svakom trenutku.
- **Brisanje** — brisanjem datoteke sefa, mape `userData` (odnosno `vault-data`) i eventualnih kopija u oblaku uklanjate sve podatke povezane s QPassom.
- **Ispravak** — izmjene zapisa i Master lozinke dostupne su izravno u aplikaciji.

### 8. Djeca

QPass nije namijenjen osobama mlađima od 16 godina i svjesno ne prikuplja podatke od djece.

### 9. Izmjene politike privatnosti

Ova politika opisuje stanje u verziji QPass v1.2.2. Buduće izmjene bit će objavljene u službenom GitHub repozitoriju uz odgovarajuću oznaku verzije.

### 10. Kontakt

Pitanja o privatnosti mogu se uputiti putem službenog GitHub repozitorija projekta (Autor: Reconnect Dev) ili e-mailom na **teamreconnected@gmail.com**. Sigurnosne ranjivosti prijavljuju se privatno kroz GitHub Security Advisories (<https://github.com/TeamReconnect/QPass/security/advisories/new>); e-mail s naslovom `[QPass security] ...` služi kao rezerva (vidi [`SECURITY_HR.md`](./SECURITY_HR.md)).

---

## English

### 1. Summary

QPass is an **offline-first, zero-knowledge (local-only)** password manager. Here "zero-knowledge" means that the application has no server, creates no user accounts and collects no telemetry, analytics or usage data, so the Master password, DEK and decrypted data never leave your device; it is not a cryptographic zero-knowledge proof protocol. All vault data stays on your device, encrypted with your Master password, unless you explicitly trigger a manual backup to a destination of your choice.

### 2. Data processed locally

QPass processes only the data required for its operation, stored locally on your device:

- the encrypted vault file (`.qpass`) you choose when creating the vault — it also contains the security settings (auto-lock timeout, clipboard clearing time, lock on system sleep / screen lock);
- the UI language and Auto-Type configuration (`auto-type.json`) in the `userData` folder (or `vault-data` in Portable mode), plus application settings (`app-settings.json`: hide to tray / lock on hide, available while the vault is locked);
- local bridge files: the token (`userData/bridge-token`, mode `0600` requested; on Windows the file relies on the ACLs of the user profile folder), configuration (`userData/qpass-bridge.json` — fixed port) and permanently approved bridge domains (`userData/qpass-bridge-approvals.json`);
- backup credentials (GitHub PAT, WebDAV password), stored in the Electron `safeStorage` encrypted store — or in session memory only in Portable mode;
- the DEK and decrypted records in process memory only while the vault is unlocked; they are wiped on lock.

All of this data is stored only on your computer, or on the USB medium in Portable mode. In Portable mode, Windows outside the application may still keep traces (e.g. Prefetch entries, Recent items/jump lists, crash dumps or clipboard history).

### 3. What QPass does not collect

No telemetry, analytics or crash reports. No user accounts, servers or cloud synchronization. Master password, DEK, decrypted records, TOTP secrets, clipboard history, installed-application lists and location data are never collected. The application contains no advertising or partner SDKs.

### 4. Network communication

QPass uses the network only for:

1. **Manual Cloud Backup** — only when the user explicitly clicks *Send backup*; the already-encrypted `.qpass` file is sent to a destination chosen by the user (local synced folder such as Google Drive or OneDrive, private GitHub repository or WebDAV server). The privacy policy of the respective provider applies at that destination.
2. **Local bridge for the browser extension** — listens only on `127.0.0.1`, accepts only the exact `Host: 127.0.0.1:<port>` header, accepts requests only from `chrome-extension://` origins with a Bearer token and asks for confirmation in the QPass window for a new domain. The bridge starts with the app; while the vault is locked, valid requests return HTTP 423 and do not read vault data, pending confirmations are cancelled on vault lock, and the token file exists even while the vault is locked. Traffic never leaves the computer.

There is no background synchronization, automatic data transfer or update check against external services.

### 5. Quick unlock and operating-system protection

Quick unlock is off by default. If you enable it, on Windows the DEK is protected by Electron `safeStorage` (DPAPI, user scope) — without Windows Hello or biometric confirmation. QPass does not access biometric samples. In Portable mode key storage is disabled.

### 6. Clipboard and local files

Copied usernames and passwords are automatically cleared from the clipboard after 20 seconds (configurable 10–120 seconds). TOTP secrets are not copied to the clipboard. The clipboard is cleared only if it still holds the copied value (only a SHA-256 hash is kept); manual clear and vault lock also wipe the copied value. On Windows, QPass marks the copied value as excluded from Win+V history and cloud clipboard upload; if writing those exclusion formats fails, QPass falls back to a plain-text clipboard write so the copy is never lost (the exclusion is then not applied). This does not cover entries already saved in Win+V and does not affect third-party clipboard managers. The vault locks automatically after 5 minutes of inactivity (configurable in Settings); locking on system sleep or screen lock is enabled by default and can be disabled only in Settings. QPass never writes vault contents or secrets to log files.

### 7. Your rights and data deletion

Because the author does not process or store your personal data on any of his systems, you exercise all GDPR rights directly on your device: access and portability via the `.qpass` file, erasure by deleting the vault file, the `userData` (or `vault-data`) folder and any cloud backups, and rectification directly in the application.

### 8. Children

QPass is not intended for persons under 16 years of age and does not knowingly collect data from children.

### 9. Changes to this policy

This policy describes QPass v1.2.2. Future changes will be published in the official GitHub repository with the corresponding version tag.

### 10. Contact

Privacy questions can be submitted through the project's official GitHub repository (Author: Reconnect Dev) or by email to **teamreconnected@gmail.com**. Security vulnerabilities are reported privately through GitHub Security Advisories (<https://github.com/TeamReconnect/QPass/security/advisories/new>); email with the subject `[QPass security] ...` is a fallback (see [`SECURITY.md`](./SECURITY.md)).

---

**QPass — Author: Reconnect Dev**
