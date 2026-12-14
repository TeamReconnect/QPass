<div align="center">

# 🔐 QPass

**Lokalni post-kvantni upravitelj lozinkama za Windows**

*Zero-Knowledge · ML-KEM-768 · Argon2id · XChaCha20-Poly1305*

**Verzija 1.2.2** · **Autor: Reconnect Dev** · Copyright © 2026 Reconnect Dev

[![Verzija](https://img.shields.io/badge/verzija-v1.2.2-2563EB?style=for-the-badge&logo=git&logoColor=white)](https://github.com/TeamReconnect/QPass/releases)
[![Licenca](https://img.shields.io/badge/licenca-MIT-22C55E?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](../LICENSE)
[![Kriptografija](https://img.shields.io/badge/kriptografija-ML--KEM--768%20%2B%20Argon2id%20%2B%20XChaCha20--Poly1305-7C3AED?style=for-the-badge&logo=letsencrypt&logoColor=white)](#2-hibridna-post-kvantna-arhitektura)
[![Jezici](https://img.shields.io/badge/jezici-EN%20%7C%20HR%20%7C%20DE%20%7C%20FR%20%7C%20IT-F59E0B?style=for-the-badge&logo=googletranslate&logoColor=white)](#5-indeks-dokumentacije)
[![Platforma](https://img.shields.io/badge/platforma-Windows-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#4-samostalno-kompajliranje-iz-izvornog-koda)

**🌐 Jezici:**

[🇬🇧 English](../README.md) | 🇭🇷 **Hrvatski** | 🇩🇪 [Deutsch](README.de.md) | 🇫🇷 [Français](README.fr.md) | 🇮🇹 [Italiano](README.it.md)

</div>

---

QPass je desktop aplikacija za lokalno pohranjivanje i upravljanje lozinkama, TOTP kodovima i povezanim unosima na vašem uređaju. Sef se šifrira na računalu korisnika hibridnim post-kvantnim stackom — ML-KEM-768, memorijski intenzivnim Argon2id i autentificiranim XChaCha20-Poly1305 — uz vezivanje zaglavlja datoteke (`RECDAT`) kroz dodatne autentificirane podatke (AAD).

## Sadržaj

1. [Otvoreni kod i distribucija (MIT + Store)](#1-otvoreni-kod-i-distribucija-mit--store)
2. [Hibridna post-kvantna arhitektura](#2-hibridna-post-kvantna-arhitektura)
3. [Ključne značajke](#3-ključne-značajke)
4. [Samostalno kompajliranje iz izvornog koda](#4-samostalno-kompajliranje-iz-izvornog-koda)
5. [Indeks dokumentacije](#5-indeks-dokumentacije)
6. [Licenca](#6-licenca)

---

## 1. Otvoreni kod i distribucija (MIT + Store)

QPass ima **dva jasno odvojena kanala distribucije**:

| Kanal | Što sadrži | Uvjeti |
|---|---|---|
| **GitHub repozitorij** | Cijeli izvorni kod, konfiguracija, testovi i dokumentacija | MIT licenca, besplatno |
| **Službena trgovina (Store)** | Gotova, zapakirana i za distribuciju pripremljena aplikacija (Portable `.exe`, NSIS `setup.exe`, MSIX) | **5 €** jednokratno, kao podrška daljnjem razvoju |

**Važno:** u GitHub repozitoriju **ne nalaze se gotovi binarni buildovi**. Tko želi aplikaciju iz izvornog koda, može je besplatno samostalno kompajlirati prema [odjeljku 4](#4-samostalno-kompajliranje-iz-izvornog-koda). Direktoriji `release/` i `build/` namjerno su isključeni iz verziranja (`.gitignore`).

Cijena gotovog paketa odnosi se isključivo na pripremu, pakiranje, potpisivanje, objavu i održavanje Store izdanja. Ona ne ograničava MIT prava nad izvornim kodom. Detalji su navedeni u [`EULA_HR.md`](../EULA_HR.md), a puni tekst licence u [`LICENSE`](../LICENSE).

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

Format datoteke je `.qpass`, uz kompatibilnost pri čitanju starijih `.qvault` i `.recdat` datoteka. Kriptografske konstante nalaze se u `src/main/crypto/`, a implementacija sefa u `src/main/vault/`.

---

## 3. Ključne značajke

### 🔑 Stroga politika Master lozinke

Pri stvaranju i rotaciji Master lozinke obavezno je ispuniti **svih pet uvjeta** (provjerava se i u korisničkom sučelju i u backend validaciji):

- najmanje **12 znakova** (najviše 512),
- najmanje jedno **malo slovo** (a–z),
- najmanje jedno **veliko slovo** (A–Z),
- najmanje jedan **broj** (0–9),
- najmanje jedan **specijalni znak** iz skupa `?=*!@#$%^&()-_+[]{}|;:,.<>/~`.

Entropijska procjena (`@zxcvbn-ts/core`) prikazuje se kao dodatna informacija i ne može zamijeniti navedena pravila.

### 🪟 Windows Hello biometrija

Otključavanje je dostupno putem **Windows Hello** (i **macOS Touch ID** na macOS-u), pri čemu se DEK štiti Electron `safeStorage` mehanizmom (DPAPI na Windowsu, Keychain na macOS-u). Biometrija je **onemogućena u Portable modu** kako se ključ ne bi ostavio na računalu domaćinu.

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
- biometrijsko spremanje ključa je onemogućeno;
- tajne za backup (GitHub PAT, WebDAV lozinka) ostaju **samo u memoriji sesije** i ne zapisuju se na disk;
- postavke Auto-Typea i token lokalnog mosta spremaju se u preusmjerenu `vault-data` mapu.

Detekcija se provodi prije `app.whenReady()` u modulu `src/main/portable.ts`.

### ☁️ Ručni Cloud Backup

QPass **nema pozadinsku sinkronizaciju**. Prijenos se izvršava isključivo izričitim klikom korisnika na *Pošalji backup*. Šalje se već šifrirana `.qpass` datoteka; main proces pri prijenosu ne rukuje plaintext podacima ni DEK-om.

Dostupna odredišta:

1. **Lokalna mapa** — odaberite lokalnu sinkroniziranu mapu servisa kao što su **Google Drive** ili **OneDrive**. Naziv datoteke oblika je `qpass-backup-GGGG-MM-DD-HHmm.qpass`; kod sudara dodaje se sufiks `-2`, `-3` itd.
2. **Privatni GitHub repozitorij** — potrebni su vlasnik repozitorija, naziv, putanja datoteke i **fine-grained PAT** s pravom zapisa sadržaja (`Contents: read and write`). Token se šalje kao `Authorization: Bearer …` na GitHub Contents API; kod ažuriranja postojeće datoteke automatski se dohvaća njezin SHA.
3. **WebDAV** — potrebni su URL i, opcionalno, korisničko ime i lozinka za Basic autentifikaciju.

Izvan Portable moda tajne se čuvaju putem Electron `safeStorage` šifriranog spremnika. U Portable modu vrijede samo za tekuću sesiju. Status zadnjeg slanja i odredište prikazuju se u sučelju, a poruke grešaka nikad ne sadrže token ni lozinku.

### ⌨️ Global Auto-Type

Zadani prečac je **`Ctrl+Alt+A`** (KeePass stil). Moguće je odabrati jednu od ponuđenih kombinacija (`Ctrl+Alt+A`, `Ctrl+Shift+L`, `Ctrl+Alt+P`) ili unijeti vlastitu. Opcija *Automatski pritisni Enter nakon lozinke* uključena je zadano. Aktivni prozor i odgovarajući unos prepoznaju se na temelju naziva procesa odnosno hostname-a. Konfiguracija se sprema u `auto-type.json` unutar `userData` mape.

### 🧩 Browser ekstenzija

Izvor ekstenzije nalazi se u direktoriju [`browser-extension/`](../browser-extension) (Manifest V3, Chrome/Edge/Brave). Učita se kao *unpacked extension* iz tog direktorija.

Postupak povezivanja:

1. Pokrenite QPass i **otključajte sef** — lokalni most tada pokreće poslužitelj.
2. Otvorite **Postavke → Browser ekstenzija** i kopirajte **port** i **token**.
3. U popupu ekstenzije *QPass Bridge* unesite `127.0.0.1`, port i token.

Sigurnosni model mosta (`src/main/bridge.ts`):

- sluša isključivo na `127.0.0.1`, na nasumično odabranom portu;
- svaki zahtjev mora imati zaglavlje `Authorization: Bearer <token>` (token od 32 bajta generiran CSPRNG-om, pohranjen u `userData/bridge-token` s pravima `0600`);
- CORS je ograničen isključivo na `chrome-extension://` i `moz-extension://` origine;
- dostupna je samo ruta `POST /match` za dohvat korisničkog imena i lozinke po hostname-u;
- sef mora biti otključan; most ne izlaže Master lozinku ni DEK i nema ruta za pisanje ni enumeraciju svih unosa.

### 📲 2FA TOTP i skupni uvoz

QPass ima **ugrađeni TOTP autentifikator**: kodovi se generiraju iz tajnog ključa pohranjenog u šifriranom sefu, kopiraju se jednim klikom i rade potpuno offline.

- **Pojedinačni QR kod** (u formi zapisa): odaberite **Učitaj QR sliku** (`.png`, `.jpg`, `.webp`) ili **Zalijepi QR (Ctrl+V)** — npr. snimite QR kod sa zaslona pomoću `Win+Shift+S` i zalijepite ga izravno u QPass; snimka ostaje samo u međuspremniku i ne mora se spremati na disk.
- **Skupni uvoz** (*Postavke → Uvezi 2FA račune*): podržava izvoze iz Google Authenticatora (`otpauth-migration://` QR kodovi), **Aegis Authenticatora** (neenkriptirani `.json`), **2FAS-a** (`.2fas` / `.json`) te JSON/TXT popise `otpauth://totp/...` URI-jeva.
- Sve se dekodira lokalno u memoriji — slike i tajni ključevi ne napuštaju računalo i ne zapisuju se u logove. HOTP zapisi (brojači koji se ne temelje na vremenu) nisu podržani i prilikom uvoza se preskaču.

> **Sigurnosni savjet:** za najkritičnije račune (primarni e-mail, internetsko bankarstvo, administratorske račune) razmislite o odvajanju drugog faktora od lozinki — npr. u zasebnom autentifikatoru na telefonu ili hardverskom FIDO2/WebAuthn ključu — kako isti kompromitirani sef ili otključano računalo ne bi dalo napadaču oba faktora odjednom. Za svakodnevne račune ugrađeni TOTP obično je najpraktičniji izbor.

### 🛡️ Međuspremnik i zaključavanje

- Kopiranje korisničkog imena, lozinke ili TOTP koda pokreće automatsko čišćenje međuspremnika nakon **20 sekundi** (zadano).
- Vrijeme čišćenja moguće je postaviti u rasponu **10–120 sekundi**; dostupna je i ručna naredba čišćenja.
- Sef se automatski zaključava nakon **5 minuta** neaktivnosti i pri prelasku sustava u stanje mirovanja ili zaključavanja zaslona.

---

## 4. Samostalno kompajliranje iz izvornog koda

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

# 6c. Windows MSIX paket (za Store; zahtijeva SDK i certifikat)
npm run dist:msix
```

Alternativno, `npm run dist` gradi sve ciljeve iz `electron-builder.yml` odjednom. Rezultati se nalaze u direktoriju `release/`. Nazivi datoteka prate obrazac iz konfiguracije:

- `QPass-1.2.2-portable.exe`
- `QPass-1.2.2-<arhitektura>.exe` (NSIS)
- `QPass-1.2.2-<arhitektura>.msix` (MSIX/AppX)

Za pokretanje nepakirane aplikacije iz izvornog koda koristite `npm start` (ili `npm run dev` za razvojni način s auto-ponovnim učitavanjem).

---

## 5. Indeks dokumentacije

| Dokument | Sadržaj |
|---|---|
| [`HELP_HR.md`](../HELP_HR.md) | Praktični korisnički vodič: prvi koraci, 2FA/TOTP savjeti, QR čitač i skupni uvoz, Auto-Type, browser ekstenzija, backup i Portable mod |
| [`SECURITY.md`](../SECURITY.md) | Sigurnosna politika (HR / EN / DE / FR / IT): zero-knowledge model, kriptografija, granice povjerenja, Electron hardening i odgovorna prijava ranjivosti |
| [`PRIVACY.md`](../PRIVACY.md) | Politika privatnosti: bez telemetrije, bez QPass servera, svi podaci sefa ostaju na vašem uređaju |
| [`EULA_HR.md`](../EULA_HR.md) | Uvjeti licenciranja: MIT izvorni kod i Store paketi (5 €) |
| [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) | Cjelovit popis ovisnosti trećih strana, verzija i tekstova licenci |
| [`LICENSE`](../LICENSE) | Tekst MIT licence — Copyright (c) 2026 Reconnect Dev |

---

## 6. Licenca

Izvorni kod: **MIT**, Copyright (c) 2026 Reconnect Dev — vidi [`LICENSE`](../LICENSE).

Gotovi zapakirani binarni paketi: **službena trgovina (Store), 5 €** — vidi [`EULA_HR.md`](../EULA_HR.md).

<div align="center">

**QPass — Autor: Reconnect Dev**

</div>
