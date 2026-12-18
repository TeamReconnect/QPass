<div align="center">

# 🔐 QPass

**Offline-first post-kvantni upravitelj lozinkama za Windows**

*Zero-Knowledge · ML-KEM-768 · Argon2id · XChaCha20-Poly1305*

**Verzija 1.2.2** · **Autor: Reconnect Dev** · Copyright © 2026 Reconnect Dev

[![Verzija](https://img.shields.io/badge/verzija-v1.2.2-2563EB?style=for-the-badge&logo=git&logoColor=white)](https://github.com/TeamReconnect/QPass/releases)
[![Licenca](https://img.shields.io/badge/licenca-MIT-22C55E?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](../LICENSE)
[![Kriptografija](https://img.shields.io/badge/kriptografija-ML--KEM--768%20%2B%20Argon2id%20%2B%20XChaCha20--Poly1305-7C3AED?style=for-the-badge&logo=letsencrypt&logoColor=white)](#2-hibridna-post-kvantna-arhitektura)
[![Jezici](https://img.shields.io/badge/jezici-EN%20%7C%20HR-F59E0B?style=for-the-badge&logo=googletranslate&logoColor=white)](#5-indeks-dokumentacije)
[![Platforma](https://img.shields.io/badge/platforma-Windows-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#5-samostalno-kompajliranje-iz-izvornog-koda)

**🌐 Jezici:**

[🇬🇧 English](../README.md) | 🇭🇷 **Hrvatski**

</div>

---

QPass je desktop aplikacija za lokalno pohranjivanje i upravljanje lozinkama, TOTP tajnama i povezanim unosima na vašem uređaju. Sef se šifrira na računalu korisnika hibridnim post-kvantnim stackom — ML-KEM-768, memorijski intenzivnim Argon2id i autentificiranim XChaCha20-Poly1305 — uz vezivanje zaglavlja datoteke (`RECDAT`) kroz dodatne autentificirane podatke (AAD).

## Sadržaj

1. [Otvoreni kod i MIT licenca](#1-otvoreni-kod-i-mit-licenca)
2. [Hibridna post-kvantna arhitektura](#2-hibridna-post-kvantna-arhitektura)
3. [Ključne značajke](#3-ključne-značajke)
4. [Instalacija](#4-instalacija)
5. [Samostalno kompajliranje iz izvornog koda](#5-samostalno-kompajliranje-iz-izvornog-koda)
6. [Indeks dokumentacije](#6-indeks-dokumentacije)
7. [Licenca](#7-licenca)

---

## 1. Otvoreni kod i MIT licenca

QPass je **softver otvorenog koda**. Cijeli izvorni kod, konfiguracija, testovi i dokumentacija javno su dostupni na službenom GitHub repozitoriju pod **MIT licencom** — vidi [`LICENSE`](../LICENSE).

Svatko tko želi koristiti QPass može samostalno kompajlirati aplikaciju iz izvornog koda prema [odjeljku 5](#5-samostalno-kompajliranje-iz-izvornog-koda). Direktoriji `release/` i `build/` namjerno su isključeni iz verziranja (`.gitignore`).

Detalji licenciranja navedeni su u [`EULA_HR.md`](../EULA_HR.md), a puni tekst licence u [`LICENSE`](../LICENSE).

---

## 2. Hibridna post-kvantna arhitektura

| Sloj | Mehanizam | Parametri / napomena |
|---|---|---|
| Derivacija ključa iz Master lozinke | **Argon2id** (`hash-wasm`) | Zadano 128 MiB memorije, 3 iteracije, paralelizam 1. Granice provjere: 64–1024 MiB, 2–20 iteracija, do 16 niti. |
| Post-kvantna zaštita ključa | **ML-KEM-768** (`@noble/post-quantum`) | Omotava DEK; tajni ključ KEM-a dodatno se štiti HKDF-om s domenskom separacijom. |
| Šifriranje podataka | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-bitni ključ, 192-bitni (24-bajtni) nonce, 16-bajtni AEAD tag. |
| Vezivanje datoteke | **`RECDAT` AAD** | Magični potpis i format zaglavlja ulaze u AAD; izmjena zaglavlja poništava autentifikaciju. |
| Zaprečivanje ključeva | **HKDF** | Zasebne oznake za password KEK, ML-KEM secret-key wrap i hibridni KEK. |
| Zapisi na disk | Atomski zapis | `tmp → fsync → rename`, uz `.bak` kopiju; privremeni tajni podaci brišu se u `finally` blokovima. |

Format datoteke je `.qpass` (magic `RECDAT`, verzija formata 1; vidi [`docs/VAULT-FORMAT.md`](./VAULT-FORMAT.md)); prihvaćaju se samo `.qpass` datoteke. Kriptografske konstante nalaze se u `src/main/crypto/`, a implementacija sefa u `src/main/vault/`.

---

## 3. Ključne značajke

### 🔑 Stroga politika Master lozinke

Pri stvaranju i rotaciji Master lozinke obavezno je ispuniti **svih pet uvjeta** (provjerava se i u korisničkom sučelju i u backend validaciji):

- najmanje **12 znakova** (najviše 512),
- najmanje jedno **malo slovo** (a–z),
- najmanje jedno **veliko slovo** (A–Z),
- najmanje jedan **broj** (0–9),
- najmanje jedan **specijalni znak** iz skupa `?=*!@#$%^&()-_+[]{}|;:,.<>/~`.

Navedenih pet pravila provjerava se i u korisničkom sučelju i u backend validaciji; zasebna entropijska procjena se ne prikazuje.

### 🪟 Brzo otključavanje (Windows račun)

Brzo otključavanje je **isključeno po defaultu** i omogućuje se izričito u Postavkama nakon otključavanja sefa. Na Windowsu se DEK štiti samo zaštitom vašeg Windows računa putem Electron `safeStorage` mehanizma (DPAPI, opseg korisnika): QPass **ne** poziva Windows Hello ni biometrijsku potvrdu, a svaki proces koji radi kao vaš korisnik može dešifrirati spremljeni ključ. Štiti od slučajnog pristupa (npr. pogleda preko ramena), ali ne od zlonamjernog softvera koji radi kao vaš račun. Na macOS-u se DEK čuva u Keychainu, a otključavanje traži Touch ID. Brzo otključavanje je **onemogućeno u Portable modu** kako se ključ ne bi ostavio na računalu domaćinu.

### 🔌 Portable USB način rada (`portable.flag`)

Portable mod se aktivira **prije pokretanja aplikacije** stvaranjem jednog od sljedećih unosa **pored izvršne datoteke** (`QPass-…-portable.exe`):

```text
portable.flag      # prazna datoteka
```

ili

```text
vault-data\        # mapa
```

Kada je Portable mod aktivan:

- `userData` mapa preusmjerava se u `vault-data` na USB mediju — na host računalu ne ostaju podaci sefa ni postavke;
- spremanje ključa za brzo otključavanje je onemogućeno;
- tajne za backup (GitHub PAT, WebDAV lozinka) ostaju **samo u memoriji sesije** i ne zapisuju se na disk;
- postavke Auto-Typea i token lokalnog mosta spremaju se u preusmjerenu `vault-data` mapu.

Detekcija se provodi prije `app.whenReady()` u modulu `src/main/portable.ts`.

### ☁️ Ručni Cloud Backup

QPass **nema pozadinsku sinkronizaciju**. Prijenos se izvršava isključivo izričitim klikom korisnika na *Pošalji backup*. Šalje se već šifrirana `.qpass` datoteka; main proces pri prijenosu ne rukuje plaintext podacima ni DEK-om.

Dostupna odredišta:

1. **Lokalna mapa** — odaberite lokalnu sinkroniziranu mapu servisa kao što su **Google Drive** ili **OneDrive**. Naziv datoteke oblika je `qpass-backup-YYYY-MM-DD-HHmm.qpass`; kod sudara dodaje se sufiks `-2`, `-3` itd.
2. **Privatni GitHub repozitorij** — koristite **privatni** repozitorij i **fine-grained PAT ograničen na taj jedan repozitorij** s pravom `Contents: read and write` (izbjegavajte klasične tokene sa širokim pristupom). Potrebni su vlasnik repozitorija, naziv i putanja datoteke. Token se šalje kao `Authorization: Bearer …` na GitHub Contents API; kod ažuriranja postojeće datoteke automatski se dohvaća njezin SHA. Svako slanje stvara novi commit, pa starije šifrirane verzije sefa ostaju u povijesti repozitorija: nakon promjene Master lozinke smatrajte da se starije verzije još mogu otvoriti starom lozinkom — koristite novi repozitorij ili očistite povijest ako je to važno.
3. **WebDAV** — potreban je **`https://` URL** (`http://` se odbija pri validaciji i prije slanja) i, opcionalno, korisničko ime i lozinka za Basic autentifikaciju.

Vraćanje iz backupa: kopirajte/preuzmite odabranu `qpass-backup-*.qpass` (ili konfiguriranu datoteku) s odredišta na sigurnu lokalnu lokaciju, pokrenite QPass, odaberite *Otključaj sef* (odaberite postojeću `.qpass` datoteku) i unesite Master lozinku koja je vrijedila u trenutku stvaranja tog backupa. Prije vraćanja sačuvajte kopiju trenutnog sefa; korak-po-korak upute za Local, GitHub i WebDAV nalaze se u [`HELP_HR.md`](../HELP_HR.md) u poglavlju 6.

Izvan Portable moda tajne se čuvaju putem Electron `safeStorage` šifriranog spremnika. U Portable modu vrijede samo za tekuću sesiju. Status zadnjeg slanja i odredište prikazuju se u sučelju, a poruke grešaka nikad ne sadrže token ni lozinku.

### ⌨️ Global Auto-Type

Zadani prečac je **`Ctrl+Alt+A`** (KeePass stil). Moguće je odabrati jednu od ponuđenih kombinacija (`Ctrl+Alt+A`, `Ctrl+Shift+L`, `Ctrl+Alt+P`) ili unijeti vlastitu. Opcija *Automatski pritisni Enter nakon lozinke* zadano je isključena. Na Windowsu se aktivni prozor i odgovarajući unos prepoznaju po naslovu prozora (podudaranje po hostnameu koristi se samo na platformama koje izlažu URL aktivne kartice preglednika). Konfiguracija se sprema u `auto-type.json` unutar `userData` mape. Ako je sef zaključan kad pritisnete prečac, QPass zatraži otključavanje i zatim nastavi Auto-Type u istom prozoru (zahtjev vrijedi 60 sekundi; ako ciljni prozor više nije aktivan ili nijedan zapis ne odgovara, ne upisuje se ništa i prikaže se obavijest).

### 🧩 Browser ekstenzija

Izvor ekstenzije nalazi se u direktoriju [`browser-extension/`](../browser-extension) (Manifest V3, Chromium: Chrome/Edge/Brave). Učita se kao *unpacked extension* iz tog direktorija. Firefox nije podržan (most prihvaća samo `chrome-extension://` izvore).

Postupak povezivanja:

1. Pokrenite QPass — lokalni most se pokreće s aplikacijom, i dok je sef zaključan. Sluša samo na loopback adresi (`127.0.0.1`) i traži token; dok je sef zaključan, valjani zahtjevi vraćaju HTTP 423 i most ne čita podatke sefa.
2. Otvorite **Postavke → Browser ekstenzija** i kopirajte **port** i **token**. Ondje možete postaviti i fiksni port (ako je zauzet, koristi se slučajan port) te rotirati token.
3. U popupu ekstenzije *QPass Bridge* unesite `127.0.0.1`, port i token.

Sigurnosni model mosta (`src/main/bridge.ts`):

- sluša isključivo na `127.0.0.1` (zadano slučajan port, opcionalno fiksni) i prihvaća samo točno zaglavlje `Host: 127.0.0.1:<port>` (zaštita od DNS rebindinga);
- svaki zahtjev mora imati zaglavlje `Authorization: Bearer <token>` (token od 32 bajta generiran CSPRNG-om, pohranjen u `userData/bridge-token` s pravima `0600`; datoteka tokena postoji i dok je sef zaključan); token se može rotirati u Postavkama i stari token odmah prestaje vrijediti;
- CORS je ograničen isključivo na `chrome-extension://` izvore;
- dostupna je samo ruta `POST /match` za dohvat korisničkog imena i lozinke po hostname-u;
- prvi zahtjev za domenu koja ima odgovarajuće zapise otvara dijalog za potvrdu u QPassu (*Dopusti jednom / Uvijek dopusti za ovu domenu / Odbij*); trajna odobrenja spremaju se u `userData/qpass-bridge-approvals.json` i mogu se poništiti u Postavkama; neodgovoreni zahtjevi istječu nakon 30 sekundi;
- sef mora biti otključan za vraćanje podataka; dok je zaključan, valjani zahtjevi dobivaju 423 i most ne čita podatke sefa, potvrde u tijeku otkazuju se pri zaključavanju sefa, a most ne izlaže Master lozinku ni DEK i nema ruta za pisanje ni enumeraciju svih unosa.

### 📲 2FA TOTP tajne i skupni uvoz

QPass **pohranjuje i uvozi TOTP tajne** u šifrirani sef za korištenje u vanjskom autentifikatoru. **Ne generira** TOTP kodove i nema ugrađeni autentifikator. Pohranjena tajna vidi se samo pri uređivanju zapisa i nikada se ne kopira u međuspremnik.

- **Pojedinačni QR kod** (u formi zapisa): odaberite **Učitaj QR sliku** (`.png`, `.jpg`, `.webp`) ili **Zalijepi QR (Ctrl+V)** — npr. snimite QR kod sa zaslona pomoću `Win+Shift+S` i zalijepite ga izravno u QPass; snimka ostaje samo u međuspremniku i ne mora se spremati na disk.
- **Skupni uvoz** (*Postavke → Uvezi 2FA račune*): podržava izvoze iz Google Authenticatora (`otpauth-migration://` QR kodovi), **Aegis Authenticatora** (neenkriptirani `.json`), **2FAS-a** (`.2fas` / `.json`) te JSON/TXT popise `otpauth://totp/...` URI-jeva.
- Sve se dekodira lokalno u memoriji — slike i tajni ključevi ne napuštaju računalo i ne zapisuju se u logove. HOTP zapisi (brojači koji se ne temelje na vremenu) nisu podržani i prilikom uvoza se preskaču.

> **Sigurnosni savjet:** za najkritičnije račune (primarni e-mail, internetsko bankarstvo, administratorske račune) držite drugi faktor odvojeno od lozinki — npr. u zasebnom autentifikatoru na telefonu ili hardverskom FIDO2/WebAuthn ključu — kako isti kompromitirani sef ili otključano računalo ne bi dalo napadaču oba faktora odjednom. QPass može pohraniti TOTP tajnu u šifrirani sef, ali kodove generira vanjski autentifikator.

### 🛡️ Međuspremnik i zaključavanje

- Kopiranje korisničkog imena ili lozinke pokreće automatsko čišćenje međuspremnika nakon **20 sekundi** (zadano). Međuspremnik se briše samo ako u njemu još uvijek stoji kopirana vrijednost — tuđi sadržaj ostaje netaknut. Zaključavanje sefa također briše kopiranu vrijednost ako je još u međuspremniku. TOTP tajne se nikada ne kopiraju u međuspremnik.
- Vrijeme čišćenja moguće je postaviti u rasponu **10–120 sekundi**; gumb **Očisti međuspremnik** u Postavkama odmah briše međuspremnik i otkazuje timer.
- Na Windowsu QPass kopirani unos označava kao izuzet od povijesti međuspremnika (Win+V) i slanja u oblak, pa ga Win+V ne bi trebao prikazati. **Ograničenja:** to ne vrijedi za stavke već spremljene u Win+V, ne utječe na clipboard managere trećih strana i ne vrijedi za macOS/Linux.
- Sef se automatski zaključava nakon **5 minuta** neaktivnosti. Zaključavanje pri mirovanju sustava ili zaključavanju zaslona **zadano je uključeno** i mijenja se isključivo u **Postavkama**.

---

## 4. Instalacija

Unaprijed izgrađene Windows binarne datoteke objavljuju se na stranici [GitHub Releases](https://github.com/TeamReconnect/QPass/releases). Svako izdanje sadrži i `SHA256SUMS.txt` sa SHA-256 sažetcima datoteka iz izdanja.

### Preduvjeti

- **Windows 10 ili Windows 11 (x64)**. Službeni release buildovi izgrađeni su samo za Windows; macOS i Linux buildovi nisu dostupni.
- Za unaprijed izgrađene binarne datoteke nisu potrebni Node.js ni npm (potrebni su samo za samostalno kompajliranje iz izvornog koda, vidi odjeljak 5).

### Mogućnosti instalacije

1. **Portable (`QPass-1.2.2-portable.exe`)** — radi bez instalacije; kopirajte ga bilo gdje (npr. na USB medij). Za Portable USB način rada (`portable.flag` / `vault-data`) vidi odjeljak 3.
2. **Instalater (`QPass-1.2.2-x64.exe`, NSIS)** — instalacija za trenutnog korisnika (`perMachine: false`), omogućuje odabir mape instalacije i stvara prečace na radnoj površini i u izborniku Start.
3. **MSIX (`QPass-1.2.2-x64.msix`)** — Windows paket. Za instalaciju je potreban pouzdan certifikat za potpisivanje koda čiji se subjekt podudara s izdavačem paketa; projekt ne distribuira certifikat za potpisivanje. Ako Windows odbije paket jer nije potpisan ili certifikat nije pouzdan, upotrijebite portable ili instalatersku inačicu.

Pri prvom pokretanju odaberite **Novi sef**, odaberite putanju datoteke (npr. `moj-sef.qpass`) i postavite Master lozinku koja ispunjava svih pet pravila (odjeljak 3); lozinka se ne može obnoviti. Za otvaranje postojećeg sefa odaberite **Otključaj sef** i odaberite `.qpass` datoteku.

### Provjera preuzimanja

Svako izdanje sadrži `SHA256SUMS.txt` s jednim retkom po artefaktu u obliku `<hex>  <ime datoteke>` (sortirano, samo imena datoteka), kompatibilno s `sha256sum -c`.

Na Windowsu (PowerShell), u mapi u koju ste preuzeli datoteke:

```powershell
Get-FileHash -Algorithm SHA256 .\QPass-1.2.2-x64.exe
Get-Content .\SHA256SUMS.txt
```

Usporedite vrijednost `Hash` s retkom za istu datoteku u `SHA256SUMS.txt` (hex usporedba ne razlikuje velika i mala slova). Na Linuxu/macOS-u s `sha256sum` pokrenite `sha256sum -c SHA256SUMS.txt` u mapi s preuzetim datotekama.

**Što sažetak dokazuje:** podudaran SHA-256 potvrđuje da datoteka nije oštećena ni skraćena tijekom preuzimanja i da odgovara objavljenom sažetku. **Što ne dokazuje:** `SHA256SUMS.txt` objavljuje se u istom izdanju i nije digitalno potpisan, a QPass binarne datoteke trenutačno **nisu potpisane**. Sažetak zato sam po sebi ne dokazuje autentičnost — ako bi izvor izdanja bio kompromitiran, i binarna datoteka i sažetak mogli bi biti zamijenjeni zajedno. Dok binarne datoteke ne budu potpisane, preuzimajte samo sa službenog repozitorija i tretirajte sažetak kao provjeru integriteta, ne kao dokaz autorstva.

**SmartScreen i antivirus:** budući da binarne datoteke nisu potpisane, Windows Defender SmartScreen može prikazati „Windows protected your PC”. Odaberite **More info → Run anyway** samo nakon što provjerite sažetak i da datoteka dolazi sa službenog izdanja. Neki antivirusni programi mogu označiti Auto-Type (koristi sintetski unos tipkovnice); vidi [`HELP_HR.md`](../HELP_HR.md) odjeljak 7.

**Status sigurnosnog pregleda:** neovisna sigurnosna revizija QPassa nije obavljena; kod je pregledan internim pregledom uz pomoć AI alata, što nije zamjena za neovisnu reviziju. Vidi [`SECURITY.md`](../SECURITY.md).

---

## 5. Samostalno kompajliranje iz izvornog koda

### Preduvjeti

- **Node.js 22 LTS ili noviji** i **npm 10 ili noviji** (provjereno s Node 22.23.4 / npm 10.9.9).
- Windows 10/11 za Windows ciljeve.
- Za MSIX: **Windows 10 SDK** (`makeappx.exe`, `signtool.exe`) i **code-signing certifikat** čiji subjekt odgovara `publisher: CN=Reconnect Dev` iz `electron-builder.yml`. Certifikat se ne commita u repozitorij; postavlja se putem `CSC_LINK` / `CSC_KEY_PASSWORD` ili `certificateFile` / `certificatePassword`.

### Koraci

```bash
# 1. Klonirajte službeni GitHub repozitorij
git clone https://github.com/TeamReconnect/QPass.git
cd QPass

# 2. Instalirajte ovisnosti
npm install

# 3. Provjera tipova
npm run typecheck

# 4. Svi testovi (kripto/sef, Auto-Type, TOTP uvoz)
npm test

# 5. Izgradnja main, preload i renderer procesa
npm run build

# 6a. Windows Portable .exe
npm run dist:portable

# 6b. Windows NSIS setup.exe
npm run dist:nsis

# 6c. Windows MSIX paket (zahtijeva SDK i certifikat)
npm run dist:msix
```

Alternativno, `npm run dist` gradi sve ciljeve iz `electron-builder.yml` odjednom. Rezultati se nalaze u direktoriju `release/`. Nazivi datoteka prate obrazac iz konfiguracije:

- `QPass-1.2.2-portable.exe`
- `QPass-1.2.2-<arhitektura>.exe` (NSIS)
- `QPass-1.2.2-<arhitektura>.msix` (MSIX/AppX)

Za pokretanje nepakirane aplikacije iz izvornog koda koristite `npm start` (ili `npm run dev` za razvojni način s auto-ponovnim učitavanjem).

---

## 6. Indeks dokumentacije

| Dokument | Sadržaj |
|---|---|
| [`HELP_HR.md`](../HELP_HR.md) | Praktični korisnički vodič: prvi koraci, 2FA/TOTP savjeti o tajnama, QR čitač i skupni uvoz, Auto-Type, browser ekstenzija, backup i Portable mod |
| [`SECURITY.md`](../SECURITY.md) | Sigurnosna politika (HR / EN / DE / FR / IT): zero-knowledge model, kriptografija, granice povjerenja, Electron hardening i odgovorna prijava ranjivosti |
| [`docs/VAULT-FORMAT.md`](./VAULT-FORMAT.md) | Specifikacija formata datoteke sefa: raspored `RECDAT` zaglavlja, verzija, AAD, granice KDF-a, omotani ključevi, noncevi i pravila ekstenzije `.qpass` |
| [`CHANGELOG.md`](../CHANGELOG.md) | Povijest izdanja u Keep a Changelog formatu |
| [`PRIVACY.md`](../PRIVACY.md) | Politika privatnosti: bez telemetrije, bez QPass servera, svi podaci sefa ostaju na vašem uređaju |
| [`EULA_HR.md`](../EULA_HR.md) | Uvjeti licenciranja: MIT licenca |
| [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) | Cjelovit popis ovisnosti trećih strana, verzija i tekstova licenci |
| [`LICENSE`](../LICENSE) | Tekst MIT licence — Copyright (c) 2026 Reconnect Dev |

**Lokalizirani HELP i EULA (EN / HR):** [English](../HELP.md) · [Hrvatski](../HELP_HR.md) — EULA: [EN](../EULA.md) · [HR](../EULA_HR.md)

---

## 7. Licenca

Izvorni kod: **MIT**, Copyright (c) 2026 Reconnect Dev — vidi [`LICENSE`](../LICENSE).

Detalji licenciranja: [`EULA_HR.md`](../EULA_HR.md).

<div align="center">

**QPass — Autor: Reconnect Dev**

</div>
