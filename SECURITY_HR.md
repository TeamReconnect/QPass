# QPass — Sigurnosna politika

**QPass v1.2.2** · Autor: Reconnect Dev · datum revizije: 2026-12-18

Last synced with QPass v1.2.2

Jezici: [English](./SECURITY.md) | Hrvatski

Povezani dokumenti: [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) · [`LICENSE`](./LICENSE) · [`EULA_HR.md`](./EULA_HR.md) · [`HELP_HR.md`](./HELP_HR.md)

---

### 1. Sigurnosni model

QPass je **Zero-Knowledge, Offline-First** upravitelj lozinki za **Windows 10/11 x64**:

- **Zero-Knowledge (lokalno)** — pojam se u ovom dokumentu koristi u praktičnom smislu „samo lokalno”: ne postoji QPass server, račun ni klaud u vlasništvu projekta koji ikad vidi vašu Master lozinku, DEK ili dekriptirane zapise; šifriranje i dešifriranje odvijaju se isključivo na vašem uređaju. To nije kriptografski protokol dokazivanja bez znanja i ne tvrdi ništa o drugom softveru na vašem uređaju dok je sef otključan. Sve što napusti uređaj (npr. ručni backup na GitHub ili WebDAV) već je šifrirana `.qpass` datoteka.
- **Offline-First** — čitanje, pisanje, pretraga, pohrana TOTP tajni i Auto-Type rade bez mrežne veze. Mreža se koristi isključivo za ručni backup koji korisnik izričito pokrene.
- **Otvoreni kod** — cijeli izvorni kod dostupan je na službenom GitHub repozitoriju pod **MIT licencom** (`LICENSE`). Kriptografija namjerno koristi renomirane, javno revidirane biblioteke; "security by obscurity" nije dio modela.
- **Platforma** — službeni buildovi namijenjeni su isključivo **Windowsu 10/11 x64**; macOS i Linux buildovi nisu dostupni ni podržani.
- **Status sigurnosnog pregleda:** neovisna sigurnosna revizija QPassa **nije obavljena**. Kod je pregledan internim pregledom uz pomoć AI alata; to je interni pregled, nije neovisna revizija i ne predstavlja jamstvo sigurnosti.
- **Integritet izdanja:** svakom GitHub izdanju prilaže se `SHA256SUMS.txt` sa SHA-256 sažetcima artefakata (format kompatibilan s `sha256sum -c`; provjera u PowerShellu opisana je u `README.md`, odjeljak 4). Sažetak štiti od oštećenog ili nepotpunog preuzimanja, ali **ne dokazuje autentičnost**: datoteka sa sažecima nije potpisana, a binarne datoteke QPassa trenutačno **nisu potpisane** (Windows SmartScreen može prikazati upozorenje). Dok binarne datoteke ne budu potpisane, preuzimajte samo sa službenog repozitorija.

### 2. Kriptografija i format datoteke

| Sloj | Mehanizam | Detalji |
|---|---|---|
| Master lozinka → ključ | **Argon2id** (`hash-wasm`) | Zadano 128 MiB / 3 iteracije / paralelizam 1; Master lozinka se prije Argon2ida normalizira NFKC-om (vidi u nastavku); parametri se provjeravaju unutar sigurnih granica pri svakom otključavanju. |
| ML-KEM-768 omatanje ključa | **ML-KEM-768** (`@noble/post-quantum`) | Povjerljivost sefa ovisi o Master lozinci i Argon2idu. Tajni KEM ključ omotan je ključem izvedenim iz Master lozinke i pohranjen u istoj datoteci; DEK je omotan hibridnim KEK-om (ključ iz lozinke + ML-KEM shared secret). Napadač koji ima datoteku i pogodi Master lozinku dobiva i tajni KEM ključ. |
| Šifriranje podataka | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-bitni ključ, 192-bitni nonce, AEAD tag; svako spremanje koristi novi nasumični nonce. |
| Vezivanje datoteke | **`RECDAT` AAD** | Magični potpis, verzija, duljina i cijelo JSON zaglavlje ulaze u dodatne autentificirane podatke. Izmjena zaglavlja ili zamjena ključeva poništava autentifikaciju. |
| Zaprečivanje ključeva | **HKDF-SHA256** | Zasebne domenske oznake za `kek-password`, `mlkem-sk-wrap` i `kek-hybrid`. |
| Zapis na disk | atomski `tmp → fsync → rename` | Privremene datoteke stvaraju se s pravima `0600` (POSIX stil; na Windowsu datoteke ovise o ACL-ovima mape korisničkog profila), `.bak` kopija i brisanje privremenih tajnih bajtova u `finally` blokovima. |

DEK se pri svakoj promjeni Master lozinke **rotira** — stara lozinka i stara kopija datoteke ne otključavaju novu verziju sefa.

**Normalizacija Master lozinke:** prije Argon2ida Master lozinka se normalizira **NFKC-om** (`passwordToBytes` u `src/main/crypto/memory.ts:34-35`, koristi se pri stvaranju, otključavanju i promjeni lozinke u `src/main/index.ts:322,330,383`). Ta se normalizacija **ne smije mijenjati ni uklanjati**: mijenja ulazne bajtove KDF-a i zaključala bi postojeće sefove. Posljedica za lozinke s Unicode znakovima: kanonski i kompatibilno ekvivalentni oblici normaliziraju se u isti ulaz (npr. sastavljeno `č` i `c` + kombinirani znak kvačice, ili znakovi pune širine i njihovi ASCII ekvivalenti), pa je lozinka određena svojim NFKC oblikom, a ne točno onim kodnim točkama koje su upisane.

### 3. Granice povjerenja u aplikaciji

- **Electron izolacija:** oba prozora (glavni i Quick-Picker) imaju `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`; navigacija i otvaranje novih prozora su zabranjeni.
- **CSP:** oba HTML dokumenta imaju strogi `Content-Security-Policy` — bez `eval`, inline skripti, plugina, frejmova i vanjskih izvora. Jedina iznimka je `'unsafe-inline'` u `style-src`, potreban za Reactova inline `style` svojstva; stilovi ne izvršavaju kod. U produkcijskom buildanom paketu `connect-src` je isključivo `'self'`; Vite HMR `ws:` izuzetak dodaje se samo u razvojnom načinu (`vite.config.ts`, `apply: 'serve'`).
- **IPC:** svaki kanal main procesa validira strogu `zod` shemu; renderer komunicira samo kroz tipizirani `contextBridge` i nema izravan pristup Node API-ju. Tajne se nikad ne vraćaju rendereru osim eksplicitno zatraženog zapisa (kopiranje u međuspremnik / prikaz uređivača).
- **Memorija i logovi:** Master lozinka upisuje se u rendereru i kroz IPC prelazi u main proces kao JavaScript string; JavaScript stringovi se ne mogu pouzdano obrisati iz memorije. QPass je odmah pretvara u `Uint8Array` (NFKC normalizirani UTF-8), koji se nulira `.fill(0)` u `finally` blokovima. Derivirani ključevi, ML-KEM tajni ključ i DEK drže se u `Uint8Array` i brišu `.fill(0)` na isti način; `VaultSession.lock()` nulira DEK i uklanja zapise iz memorije. Nikakve lozinke, ključevi ni dekriptirani zapisi ne ispisuju se u konzolu ni u porukama grešaka.
- **Međuspremnik:** automatsko čišćenje nakon 10–120 s (zadano 20 s) briše sadržaj samo ako je u međuspremniku još uvijek vrijednost koju je QPass kopirao (pamti se samo SHA-256 hash, ne i vrijednost, i nulira se nakon brisanja/otkazivanja); ručno brisanje i zaključavanje sefa otkazuju timer i brišu kopirani sadržaj, a timer ne dira sef niti resetira idle auto-lock. Na Windowsu se kopirani unos označava formatima za izuzeće od Win+V povijesti i slanja u oblak; ako upis tih formata ne uspije, QPass se vraća na običan tekstualni upis kako kopija ne bi bila izgubljena — u tom slučaju izuzeće od Win+V/oblaka nije primijenjeno. Izuzeće ne pokriva već spremljene Win+V stavke i ne utječe na clipboard managere trećih strana.
- **Automatsko zaključavanje:** sef se zaključava nakon 5 minuta neaktivnosti (podesivo u Postavkama); zaključavanje pri mirovanju sustava ili zaključavanju zaslona zadano je uključeno i može se isključiti isključivo u Postavkama.
- **Skrivanje u tray i postavke aplikacije na ekranu za otključavanje:** minimiziranje, Escape (kad nema otvorenog modala, forme zapisa ni aktivnog unosa) i opcionalno zatvaranje (`X`, isključeno po defaultu) skrivaju prozor u tray. „Zaključaj sef pri skrivanju u tray” uključeno je po defaultu i koristi istu `VaultSession.lock('manual')` putanju kao ručno zaključavanje; skrivanje već skrivenog prozora ne zaključava dvaput, a automatsko skrivanje tijekom Auto-Type resumea nikad ne zaključava sef. Odjeljak *Postavke aplikacije* na ekranu za otključavanje (jezik, Auto-Type prečac, tray opcije) čita i piše samo postavke bez tajni spremljene izvan sefa u `userData` (`app-settings.json`, `auto-type.json`); ne čita sigurnosne postavke sefa (auto-lock, brisanje međuspremnika, zaključavanje pri mirovanju / zaključavanju zaslona), koje ostaju unutar šifriranog sefa. Promjena prečaca validira se (barem jedan modifikator, `Ctrl+Alt+Delete` odbijen) i provjerava kroz `globalShortcut.register`; ako je novi prečac zauzet, prethodni ostaje registriran i prikazuje se status/poruka (pri pokretanju i obavijest).
- **Lokalni most za ekstenziju:** HTTP poslužitelj sluša **isključivo na `127.0.0.1`** (slučajan port ili korisnikom odabrani fiksni port), prihvaća samo točan `Host: 127.0.0.1:<port>` (zaštita od DNS rebindinga) i traži `Authorization: Bearer <token>` (token od 32 bajta, CSPRNG, `timingSafeEqual`, CORS samo za `chrome-extension://`; Firefox nije podržan). Dostupna je samo ruta `POST /match`; nema pisanja, enumeracije ni izlaganja Master lozinke/DEK-a. Most se pokreće s aplikacijom; dok je sef zaključan, valjani zahtjevi vraćaju HTTP 423 i most ne čita podatke sefa, potvrde u tijeku otkazuju se pri zaključavanju sefa, a datoteka tokena postoji i dok je sef zaključan. Prvi zahtjev za domenu s odgovarajućim zapisima traži potvrdu korisnika u QPass prozoru (jednom / uvijek za domenu / odbij, timeout 30 s); trajna odobrenja spremaju se u `userData/qpass-bridge-approvals.json` i mogu se poništiti u Postavkama. Token se može rotirati u Postavkama (stari odmah nevažeći), čuva se u ekstenziji u `chrome.storage.local`, a u QPassu u `userData/bridge-token` sa zatraženim pravima `0600` (na Windowsu datoteka ovisi o ACL-ovima mape korisničkog profila, ne o POSIX pravima). CORS/Origin nije autentifikacija: bilo koji lokalni proces istog korisnika koji može pročitati token može upućivati zahtjeve mostu dok je sef otključan (bez prethodno odobrene domene i dalje mora proći potvrdu u QPass prozoru).
- **Brzo otključavanje:** na Windowsu DEK štiti samo DPAPI (Electron `safeStorage`, opseg korisnika) — nema Windows Hello ni biometrijske potvrde, pa ga svaki proces istog korisnika može dešifrirati. Značajka je isključena po defaultu i u Portable modu.
- **Backup:** samo ručni prijenos već šifrirane datoteke; GitHub PAT i WebDAV lozinka čuvaju se putem `safeStorage`, a u Portable modu samo u memoriji sesije. WebDAV prihvaća **isključivo `https://`** (`http://` se odbija pri validaciji i prije slanja) jer se Basic autentifikacija šalje u zaglavlju zahtjeva. Za GitHub koristite **privatni repozitorij** i **fine-grained PAT ograničen na taj repozitorij**; svako slanje na istu putanju stvara novi commit pa **starije šifrirane verzije sefa ostaju u Git povijesti** — nakon promjene Master lozinke stare verzije mogu se i dalje otvoriti starom lozinkom (koristite novi repozitorij ili očistite povijest).

### 4. Poznati nalazi revizije ovisnosti

`npm audit --omit=dev` (2026-12-18) prijavljuje **1 visoku ranjivost** (paket `tar@7.5.24`, koji obuhvaća više advisoryja za `tar <= 8.0.1`):

- `get-windows@10.0.0` → `@mapbox/node-pre-gyp@2.0.3` → `tar@7.5.24` (visoka; ispravljena verzija je `tar@8.1.8`; sve 7.x verzije su ranjive, uključujući zadnju 7.5.24).

Ovo je isključivo *instalacijska* ovisnost: `@mapbox/node-pre-gyp` izvršava se samo u `install` skripti paketa `get-windows` tijekom `npm install`, za preuzimanje i raspakiranje prebuilt nativnog modula. Aplikacija ga u radu ne učitava niti njime raspakirava nepouzdane arhive; `tar` se ne izvršava u runtimeu. `npm audit --omit=dev` ga ipak prijavljuje jer se nalazi u produkcijskom stablu ovisnosti. Automatski ispravak nije primijenjen: `overrides` na `tar@8.1.8` lomi `node-pre-gyp@2.0.3` (`dest.on is not a function` / `extract needs input or file`) i `get-windows` postinstall ne uspije, a 7.x ispravak ne postoji. Kriptografske i mrežne ovisnosti koje se izvršavaju u produkciji (`@noble/*`, `hash-wasm`, `zod`, `react`) te Auto-Type ovisnosti (`get-windows` nativni modul, `@nut-tree-fork/libnut-win32`, `koffi`) **nemaju prijavljenih ranjivosti**. Nalaz se prati i ponovno procjenjuje pri svakom ažuriranju ovisnosti.

### 5. Podržane verzije

Podržano je samo najnovije izdanje:

| Verzija | Podržano |
|---|---|
| 1.2.2 (trenutno izdanje) | Da |
| Starije verzije | Ne |

### 6. Odgovorna prijava ranjivosti

Molimo **ne otvarajte javni GitHub issue** za sigurnosne nedostatke. Prijavite ih privatno:

1. **Preferirano:** podnesite privatnu prijavu putem GitHub Security Advisories na <https://github.com/TeamReconnect/QPass/security/advisories/new> (repozitorij: [TeamReconnect/QPass](https://github.com/TeamReconnect/QPass), **Security → Report a vulnerability**). Ako GitHub prijava nije dostupna, pošaljite e-mail na **teamreconnected@gmail.com** s naslovom `[QPass security] kratki opis`.
2. U prijavi navedite: verziju QPassa, platformu, korake za reprodukciju, dokaz koncepta i procijenjeni utjecaj.
3. **Ne šaljite** sefove, lozinke ni tajne — ne uključujte stvarne lozinke, TOTP tajne ni podatke iz vlastitog sefa u prijavu.
4. Nastojimo potvrditi prijavu u roku od **7 dana**; koordinirano otkrivanje detalja javnosti provodi se nakon dostupnosti ispravka (standardno **90 dana**, uz mogućnost produženja).
5. Prijave u dobroj vjeri koje ne krše privatnost drugih korisnika neće biti predmet pravnih postupaka.

### 7. Izvan opsega modela

QPass ne može zaštititi od: kompromitiranog operacijskog sustava ili antivirusa s pristupom memoriji procesa, dumpova memorije, swap/hibernacijskih datoteka, snimanja zaslona ili softvera za čitanje zaslona, slabe ili ponovno korištene Master lozinke, fizičkog pristupa otključanom uređaju, keyloggera ni zlonamjernih proširenja preglednika kojima ste sami dali token mosta.
