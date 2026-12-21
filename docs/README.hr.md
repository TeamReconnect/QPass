<div align="center">

# 🔐 QPass

**Offline-first post-kvantni upravitelj lozinkama za Windows**

*Zero-Knowledge · ML-KEM-768 · Argon2id · XChaCha20-Poly1305*

**Verzija 1.2.2** · **Autor: Reconnect Dev** · Copyright © 2026 Reconnect Dev

Last synced with QPass v1.2.2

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

U ovom README-u **Zero-Knowledge** koristi se u praktičnom smislu „samo lokalno”: ne postoji QPass server ni račun, a Master lozinka, DEK i dekriptirani zapisi nikada ne napuštaju vaš uređaj. QPass ne implementira kriptografski protokol dokazivanja bez znanja i ne tvrdi ništa o drugom softveru na vašem uređaju dok je sef otključan.

## Sadržaj

1. [Otvoreni kod i MIT licenca](#1-otvoreni-kod-i-mit-licenca)
2. [Hibridna post-kvantna arhitektura](#2-hibridna-post-kvantna-arhitektura)
3. [Ključne značajke](#3-ključne-značajke)
4. [Instalacija](#4-instalacija)
5. [Samostalno kompajliranje iz izvornog koda](#5-samostalno-kompajliranje-iz-izvornog-koda)
6. [Indeks dokumentacije](#6-indeks-dokumentacije)
7. [Licenca](#7-licenca)

- [Ograničenja](#ograničenja)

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
| ML-KEM-768 omatanje ključa | **ML-KEM-768** (`@noble/post-quantum`) | Povjerljivost sefa ovisi o Master lozinci i Argon2idu. Tajni KEM ključ omotan je ključem izvedenim iz Master lozinke i pohranjen u istoj datoteci; DEK je omotan hibridnim KEK-om (ključ iz lozinke + ML-KEM shared secret). Napadač koji ima datoteku i pogodi Master lozinku dobiva i tajni KEM ključ. |
| Šifriranje podataka | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-bitni ključ, 192-bitni (24-bajtni) nonce, 16-bajtni AEAD tag. |
| Vezivanje datoteke | **`RECDAT` AAD** | Magični potpis i format zaglavlja ulaze u AAD; izmjena zaglavlja poništava autentifikaciju. |
| Zaprečivanje ključeva | **HKDF** | Zasebne oznake za password KEK, ML-KEM secret-key wrap i hibridni KEK. |
| Zapisi na disk | Atomski zapis | `tmp → fsync → rename`, uz `.bak` kopiju; privremeni tajni podaci brišu se u `finally` blokovima. Privremene datoteke traže prava `0600` (POSIX stil; na Windowsu datoteke ovise o ACL-ovima mape korisničkog profila). |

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

Brzo otključavanje je **isključeno po defaultu** i omogućuje se izričito u Postavkama nakon otključavanja sefa. Na Windowsu se DEK štiti samo zaštitom vašeg Windows računa putem Electron `safeStorage` mehanizma (DPAPI, opseg korisnika): QPass **ne** poziva Windows Hello ni biometrijsku potvrdu, a svaki proces koji radi kao vaš korisnik može dešifrirati spremljeni ključ. Štiti od slučajnog pristupa (npr. pogleda preko ramena), ali ne od zlonamjernog softvera koji radi kao vaš račun. Brzo otključavanje je **onemogućeno u Portable modu** kako se ključ ne bi ostavio na računalu domaćinu.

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

- `userData` mapa preusmjerava se u `vault-data` na USB mediju — podaci sefa i postavke spremaju se na USB medij umjesto na host računalo. Portable mod **smanjuje** tragove na host računalu, ali ne može jamčiti da ih nema: Windows izvan aplikacije može i dalje zabilježiti tragove kao što su Prefetch unosi, Recent items/jump liste, crash dumpovi ili povijest međuspremnika;
- spremanje ključa za brzo otključavanje je onemogućeno;
- tajne za backup (GitHub PAT, WebDAV lozinka) ostaju **samo u memoriji sesije** i ne zapisuju se na disk;
- postavke Auto-Typea, postavke aplikacije (`app-settings.json`) i token lokalnog mosta spremaju se u preusmjerenu `vault-data` mapu.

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

Zadani prečac je **`Ctrl+Alt+A`** (KeePass stil). Moguće je odabrati jednu od ponuđenih kombinacija (`Ctrl+Alt+A`, `Ctrl+Shift+L`, `Ctrl+Alt+P`) ili unijeti vlastitu (u Postavkama ili na ekranu za otključavanje u odjeljku *Postavke aplikacije*; promjena vrijedi bez restarta, prečac mora imati barem jedan modifikator i `Ctrl+Alt+Delete` nije dopušten; ako ga već koristi druga aplikacija, prethodni prečac ostaje aktivan i prikaže se poruka). Opcija *Automatski pritisni Enter nakon lozinke* zadano je isključena. Na Windowsu se podudaranje temelji na naslovu aktivnog prozora (bez obzira na velika i mala slova, podniz u oba smjera prema naslovu zapisa ili hostnameu iz URL-a zapisa koji se pojavljuje u naslovu prozora); hostname URL-a kartice preglednika koristi se samo kad ga platforma izloži, a naziv procesa se ne koristi za podudaranje. Konfiguracija se sprema u `auto-type.json` unutar `userData` mape. Ako je sef zaključan kad pritisnete prečac, QPass zatraži otključavanje, zatim se skriva u tray (bez zaključavanja sefa) i nastavi Auto-Type u istom prozoru (zahtjev vrijedi 60 sekundi; ako ciljni prozor više nije aktivan ili nijedan zapis ne odgovara, ne upisuje se ništa i prikaže se obavijest).

### 🪟 Prozor i tray

- Minimiziranje (`-`) skriva prozor u tray (uklanja ga iz taskbara); klik ili dvoklik na tray ikonu vraća i fokusira prozor. Pritisak Auto-Type prečaca dok je sef zaključan također prikazuje QPass u prednjem planu radi otključavanja; dok je sef otključan, prečac pokreće Auto-Type u aktivnom prozoru.
- Zatvaranje (`X`) po defaultu zatvara aplikaciju. Opcija *Zatvaranje (X) skriva u tray* isključena je po defaultu; *Zaključaj sef pri skrivanju u tray* uključeno je po defaultu i vrijedi samo za skrivanje koje pokrene korisnik (minimize, Escape i `X` kad je uključeno skrivanje u tray), ne za automatsko skrivanje tijekom Auto-Type resumea.
- `Escape` skriva prozor u tray samo kad nema otvorenog modala, forme zapisa ni aktivnog unosa u tekstualno polje.
- Na ekranu za otključavanje nalazi se sklopivi odjeljak *Postavke aplikacije* (jezik, Auto-Type prečac, tray opcije). Te postavke spremaju se izvan sefa (`userData/app-settings.json`, `userData/auto-type.json`; u Portable modu unutar `vault-data`) i dostupne su i dok je sef zaključan; sigurnosne postavke sefa (auto-lock, brisanje međuspremnika, zaključavanje pri mirovanju / zaključavanju zaslona) ostaju unutar šifriranog sefa. Ako je spremljeni prečac zauzet pri pokretanju, QPass prikaže obavijest, a status je vidljiv u postavkama.

### 🧩 Browser ekstenzija

Izvor ekstenzije nalazi se u direktoriju [`browser-extension/`](../browser-extension) (Manifest V3, Chromium: Chrome/Edge/Brave). Učita se kao *unpacked extension* iz tog direktorija. Firefox nije podržan (most prihvaća samo `chrome-extension://` izvore).

Postupak povezivanja:

1. Pokrenite QPass — lokalni most se pokreće s aplikacijom, i dok je sef zaključan. Sluša samo na loopback adresi (`127.0.0.1`) i traži token; dok je sef zaključan, valjani zahtjevi vraćaju HTTP 423 i most ne čita podatke sefa.
2. Otvorite **Postavke → Browser ekstenzija** i kopirajte **port** i **token**. Ondje možete postaviti i fiksni port (ako je zauzet, koristi se slučajan port) te rotirati token.
3. U popupu ekstenzije *QPass Bridge* unesite `127.0.0.1`, port i token.

Sigurnosni model mosta (`src/main/bridge.ts`):

- sluša isključivo na `127.0.0.1` (zadano slučajan port, opcionalno fiksni) i prihvaća samo točno zaglavlje `Host: 127.0.0.1:<port>` (zaštita od DNS rebindinga);
- svaki zahtjev mora imati zaglavlje `Authorization: Bearer <token>` (token od 32 bajta generiran CSPRNG-om, pohranjen u `userData/bridge-token` sa zatraženim pravima `0600` — na Windowsu datoteka ovisi o ACL-ovima mape korisničkog profila; datoteka tokena postoji i dok je sef zaključan); token se može rotirati u Postavkama i stari token odmah prestaje vrijediti;
- CORS je ograničen isključivo na `chrome-extension://` izvore;
- dostupna je samo ruta `POST /match` za dohvat korisničkog imena i lozinke po hostname-u;
- prvi zahtjev za domenu koja ima odgovarajuće zapise otvara dijalog za potvrdu u QPassu (*Dopusti jednom / Uvijek dopusti za ovu domenu / Odbij*); trajna odobrenja spremaju se u `userData/qpass-bridge-approvals.json` i mogu se poništiti u Postavkama; neodgovoreni zahtjevi istječu nakon 30 sekundi;
- sef mora biti otključan za vraćanje podataka; dok je zaključan, valjani zahtjevi dobivaju 423 i most ne čita podatke sefa, potvrde u tijeku otkazuju se pri zaključavanju sefa, a most ne izlaže Master lozinku ni DEK i nema ruta za pisanje ni enumeraciju svih unosa.

### 📲 2FA TOTP tajne i skupni uvoz

QPass **pohranjuje i uvozi TOTP tajne** u šifrirani sef za korištenje u vanjskom autentifikatoru. **Ne generira** TOTP kodove i nema ugrađeni autentifikator. Pohranjena tajna vidi se samo pri uređivanju zapisa i nikada se ne kopira u međuspremnik.

- **Pojedinačni QR kod** (u formi zapisa): odaberite **Učitaj QR sliku** (`.png`, `.jpg`, `.webp`) ili **Zalijepi QR (Ctrl+V)** — npr. snimite QR kod sa zaslona pomoću `Win+Shift+S` i zalijepite ga izravno u QPass. Sliku QPass ne mora spremati na disk. **Upozorenje:** Snipping Tool može automatski spremati snimke zaslona (zadano u `Pictures\Screenshots`), ovisno o postavkama, a povijest međuspremnika (Win+V) može zadržati kopiju slike. Da smanjite tragove, isključite *Automatically save my changes* u postavkama Snipping Toola, očistite ili isključite povijest međuspremnika (Postavke → Sustav → Međuspremnik) i obrišite spremljenu snimku nakon upotrebe.
- **Skupni uvoz** (*Postavke → Uvezi 2FA račune*): podržava izvoze iz Google Authenticatora (`otpauth-migration://` QR kodovi), **Aegis Authenticatora** (neenkriptirani `.json`), **2FAS-a** (`.2fas` / `.json`) te JSON/TXT popise `otpauth://totp/...` URI-jeva.
- Sve se dekodira lokalno u memoriji — slike i tajni ključevi ne napuštaju računalo i ne zapisuju se u logove. HOTP zapisi (brojači koji se ne temelje na vremenu) nisu podržani i prilikom uvoza se preskaču.
- **Što se pohranjuje:** uz zapis se sprema samo **Base32 TOTP tajna**. Uvoznik za pregled parsira algoritam (SHA1/SHA256/SHA512), broj znamenki (6–8) i period (1–300 s), ali se ti parametri **ne pohranjuju**; kako QPass ne generira kodove, vanjski autentifikator koristi vlastite postavke. Popis za čišćenje nakon uvoza (brisanje izvoznih datoteka i snimki, pražnjenje Koša, brisanje povijesti međuspremnika, isključivanje automatskog spremanja snimki) nalazi se u [`HELP_HR.md`](../HELP_HR.md) u poglavlju 3.

> **Sigurnosni savjet:** za najkritičnije račune (primarni e-mail, internetsko bankarstvo, administratorske račune) držite drugi faktor odvojeno od lozinki — npr. u zasebnom autentifikatoru na telefonu ili hardverskom FIDO2/WebAuthn ključu — kako isti kompromitirani sef ili otključano računalo ne bi dalo napadaču oba faktora odjednom. QPass može pohraniti TOTP tajnu u šifrirani sef, ali kodove generira vanjski autentifikator.

### 🛡️ Međuspremnik i zaključavanje

- Kopiranje korisničkog imena ili lozinke pokreće automatsko čišćenje međuspremnika nakon **20 sekundi** (zadano). Međuspremnik se briše samo ako u njemu još uvijek stoji kopirana vrijednost — tuđi sadržaj ostaje netaknut. Zaključavanje sefa također briše kopiranu vrijednost ako je još u međuspremniku. TOTP tajne se nikada ne kopiraju u međuspremnik.
- Vrijeme čišćenja moguće je postaviti u rasponu **10–120 sekundi**; gumb **Očisti međuspremnik** u Postavkama odmah briše međuspremnik i otkazuje timer.
- Na Windowsu QPass kopirani unos označava kao izuzet od povijesti međuspremnika (Win+V) i slanja u oblak, pa ga Win+V ne bi trebao prikazati. Ako upis tih formata izuzeća ne uspije, QPass se vraća na običan tekstualni upis kako kopija ne bi bila izgubljena; u tom slučaju izuzeće od Win+V/oblaka nije primijenjeno. **Ograničenja:** to ne vrijedi za stavke već spremljene u Win+V i ne utječe na clipboard managere trećih strana.
- Sef se automatski zaključava nakon **5 minuta** neaktivnosti. Zaključavanje pri mirovanju sustava ili zaključavanju zaslona **zadano je uključeno** i mijenja se isključivo u **Postavkama**.

## Ograničenja

QPass je lokalni desktop sef za Windows. Poznata ograničenja trenutnog izdanja (v1.2.2):

- **Platforma:** samo Windows 10/11 x64; nema macOS, Linux ni mobilne aplikacije.
- **Nema automatske sinkronizacije:** backup je samo ručni (lokalna mapa, GitHub, WebDAV); nema pozadinske sinkronizacije ni spajanja više uređaja.
- **Nema ugrađenog generiranja TOTP kodova:** QPass pohranjuje i uvozi samo Base32 TOTP tajnu; kodove generira vanjski autentifikator.
- **Nema Windows Hello / biometrijske potvrde:** brzo otključavanje na Windowsu oslanja se samo na zaštitu Windows računa (DPAPI) i isključeno je po defaultu.
- **Master lozinka se ne može obnoviti:** nema stražnjih vrata ni reseta; bez lozinke (ili backupa stvorenog starom lozinkom) sef se ne može dešifrirati.
- **Brisanje memorije je najbolji mogući pokušaj:** Master lozinka prolazi kroz JavaScript stringove koji se ne mogu pouzdano obrisati; ključni materijal drži se u `Uint8Array` spremnicima koji se nuliraju.
- **Izuzeće od međuspremnika je najbolji mogući pokušaj:** već spremljene Win+V stavke, clipboard manageri trećih strana i put običnog tekstualnog upisa nisu pokriveni.
- **Portable mod smanjuje, ali ne uklanja tragove na hostu:** Windows može zadržati Prefetch, Recent items/jump liste, crash dumpove ili povijest međuspremnika.
- **Izloženost na razini OS-a je izvan opsega:** swap/hibernacijske datoteke, dumpovi memorije, snimanje zaslona, keyloggeri, zlonamjerni softver koji radi kao vaš korisnik (vidi [`SECURITY_HR.md`](../SECURITY_HR.md) odjeljak 7).
- **Nije revidirano i nije potpisano:** neovisna sigurnosna revizija nije obavljena; binarne datoteke izdanja nisu potpisane (SmartScreen može upozoriti), a `SHA256SUMS.txt` dokazuje integritet, ne autentičnost.
- **Browser ekstenzija:** samo Chromium (Chrome/Edge/Brave); Firefox nije podržan.

---

## 4. Instalacija

Unaprijed izgrađene Windows binarne datoteke objavljuju se na stranici [GitHub Releases](https://github.com/TeamReconnect/QPass/releases). Svako izdanje sadrži i `SHA256SUMS.txt` sa SHA-256 sažetcima datoteka iz izdanja.

### Preduvjeti

- **Windows 10 ili Windows 11 (x64)**. Službeni release buildovi izgrađeni su samo za Windows; macOS i Linux buildovi nisu dostupni.
- Za unaprijed izgrađene binarne datoteke nisu potrebni Node.js ni npm (potrebni su samo za samostalno kompajliranje iz izvornog koda, vidi odjeljak 5).

### Mogućnosti instalacije

1. **Portable (`QPass-1.2.2-portable.exe`)** — radi bez instalacije; kopirajte ga bilo gdje (npr. na USB medij). Za Portable USB način rada (`portable.flag` / `vault-data`) vidi odjeljak 3.
2. **Instalater (`QPass-1.2.2-x64.exe`, NSIS)** — instalacija za trenutnog korisnika (`perMachine: false`), omogućuje odabir mape instalacije i stvara prečace na radnoj površini i u izborniku Start.
3. **MSIX (`QPass-1.2.2-x64.msix`)** — Windows paket. **Sve release binarne datoteke, uključujući MSIX paket, trenutačno su nepotpisane.** Za instalaciju nepotpisanog MSIX-a mora u Windowsu biti omogućen Developer Mode / sideloading (Postavke → Sustav → Za programere → Developer Mode); bez toga Windows odbija paket. Potpisani MSIX dodatno bi zahtijevao pouzdan certifikat za potpisivanje koda čiji se subjekt podudara s izdavačem paketa; projekt ne distribuira certifikat za potpisivanje. Ako Windows odbije paket, upotrijebite portable ili instalatersku inačicu.

Pri prvom pokretanju odaberite **Novi sef**, odaberite putanju datoteke (npr. `moj-sef.qpass`) i postavite Master lozinku koja ispunjava svih pet pravila (odjeljak 3); lozinka se ne može obnoviti. Za otvaranje postojećeg sefa odaberite **Otključaj sef** i odaberite `.qpass` datoteku.

### Provjera preuzimanja

Svako izdanje sadrži `SHA256SUMS.txt` s jednim retkom po artefaktu u obliku `<hex>  <ime datoteke>` (sortirano, samo imena datoteka), kompatibilno s `sha256sum -c`.

Na Windowsu (PowerShell), u mapi u koju ste preuzeli datoteke:

```powershell
Get-FileHash -Algorithm SHA256 .\QPass-1.2.2-x64.exe
Get-Content .\SHA256SUMS.txt
```

Usporedite vrijednost `Hash` s retkom za istu datoteku u `SHA256SUMS.txt` (hex usporedba ne razlikuje velika i mala slova). Datoteka je kompatibilna i s naredbom `sha256sum -c SHA256SUMS.txt`.

**Što sažetak dokazuje:** podudaran SHA-256 potvrđuje da datoteka nije oštećena ni skraćena tijekom preuzimanja i da odgovara objavljenom sažetku. **Što ne dokazuje:** `SHA256SUMS.txt` objavljuje se u istom izdanju i nije digitalno potpisan, a QPass binarne datoteke trenutačno **nisu potpisane**. Sažetak zato sam po sebi ne dokazuje autentičnost — ako bi izvor izdanja bio kompromitiran, i binarna datoteka i sažetak mogli bi biti zamijenjeni zajedno. Dok binarne datoteke ne budu potpisane, preuzimajte samo sa službenog repozitorija i tretirajte sažetak kao provjeru integriteta, ne kao dokaz autorstva.

**SmartScreen i antivirus:** budući da binarne datoteke nisu potpisane, Windows Defender SmartScreen može prikazati „Windows protected your PC”. Odaberite **More info → Run anyway** samo nakon što provjerite sažetak i da datoteka dolazi sa službenog izdanja. Neki antivirusni programi mogu označiti Auto-Type (koristi sintetski unos tipkovnice); vidi [`HELP_HR.md`](../HELP_HR.md) odjeljak 7.

**Status sigurnosnog pregleda:** neovisna sigurnosna revizija QPassa nije obavljena; kod je pregledan internim pregledom uz pomoć AI alata, što nije zamjena za neovisnu reviziju. Vidi [`SECURITY_HR.md`](../SECURITY_HR.md).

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
| [`SECURITY_HR.md`](../SECURITY_HR.md) | Sigurnosna politika (hrvatski; engleski u [`SECURITY.md`](../SECURITY.md)): sigurnosni model, kriptografija, granice povjerenja, Electron hardening i odgovorna prijava ranjivosti |
| [`docs/VAULT-FORMAT.md`](./VAULT-FORMAT.md) | Specifikacija formata datoteke sefa: raspored `RECDAT` zaglavlja, verzija, AAD, granice KDF-a, omotani ključevi, noncevi i pravila ekstenzije `.qpass` |
| [`CHANGELOG.md`](../CHANGELOG.md) | Povijest izdanja u Keep a Changelog formatu |
| [`PRIVACY.md`](../PRIVACY.md) | Politika privatnosti: bez telemetrije, bez QPass servera, svi podaci sefa ostaju na vašem uređaju |
| [`EULA_HR.md`](../EULA_HR.md) | Obavijest o licenci i odricanje odgovornosti (ne mijenja MIT licencu) |
| [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) | Cjelovit popis ovisnosti trećih strana, verzija i tekstova licenci |
| [`LICENSE`](../LICENSE) | Tekst MIT licence — Copyright (c) 2026 Reconnect Dev |

**Lokalizirani HELP, EULA i SECURITY (EN / HR):** [HELP EN](../HELP.md) · [HELP HR](../HELP_HR.md) — [EULA EN](../EULA.md) · [EULA HR](../EULA_HR.md) — [SECURITY EN](../SECURITY.md) · [SECURITY HR](../SECURITY_HR.md)

---

## 7. Licenca

Izvorni kod: **MIT**, Copyright (c) 2026 Reconnect Dev — vidi [`LICENSE`](../LICENSE).

Detalji licenciranja: [`EULA_HR.md`](../EULA_HR.md) (obavijest o licenci i odricanje odgovornosti — ne mijenja MIT licencu).

<div align="center">

**QPass — Autor: Reconnect Dev**

</div>
