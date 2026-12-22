# QPass — Pomoć i sigurnosni savjeti

**QPass v1.2.2** · Autor: Reconnect Dev

Last synced with QPass v1.2.2

Dokument [`README.md`](./README.md) sadrži instalaciju i tehničke detalje, [`SECURITY_HR.md`](./SECURITY_HR.md) (hrvatski; engleski u [`SECURITY.md`](./SECURITY.md)) sigurnosni model i način prijave ranjivosti, a [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) popis ovisnosti i licencija trećih strana. Ova datoteka donosi praktične savjete za svakodnevnu upotrebu.

---

## 1. Prvi koraci

Preuzmite QPass sa stranice [GitHub Releases](https://github.com/TeamReconnect/QPass/releases) (mogućnosti instalacije i preduvjete vidi u `README.md` odjeljak 4). Svako izdanje sadrži `SHA256SUMS.txt`; prije prvog pokretanja provjerite preuzetu datoteku u PowerShellu (u mapi s preuzetom datotekom):

```powershell
Get-FileHash -Algorithm SHA256 .\QPass-1.2.2-x64.exe
Get-Content .\SHA256SUMS.txt
```

Usporedite vrijednost `Hash` s retkom za istu datoteku u `SHA256SUMS.txt`. Sažetak štiti od oštećenog ili nepotpunog preuzimanja, ali ne dokazuje autentičnost dok binarne datoteke nisu potpisane (ni datoteka sa sažecima nije potpisana i objavljuje se u istom izdanju). Budući da binarne datoteke nisu potpisane, Windows SmartScreen može prikazati upozorenje pri pokretanju QPassa; vidi odjeljak 7.

1. Pokrenite QPass i odaberite *Novi sef* te putanju datoteke (npr. `moj-sef.qpass`).
2. Postavite **Master lozinku** koja ispunjava svih pet pravila: najmanje 12 znakova, malo i veliko slovo, broj i specijalni znak. Lozinku ne možete obnoviti — obavezno je zapamćajte ili sačuvajte na sigurnom mjestu izvan QPassa.
3. Dodajte zapise (naslov, korisničko ime, lozinka, URL, opcionalni TOTP tajni ključ).
4. Zaključajte sef ručno ili pričekajte automatsko zaključavanje (zadano 5 minuta neaktivnosti; zaključavanje pri zaključavanju zaslona / mirovanju sustava zadano je uključeno i mijenja se isključivo u Postavkama).

## 2. Sigurnosni savjet: 2FA (TOTP) tajne i gdje ih držati

QPass **ne generira** TOTP kodove i **nema ugrađeni autentifikator**. Može pohraniti i uvesti **TOTP tajnu** u šifrirani sef, npr. da je držite uz zapis ili kao šifrirani zapis; tajna je vidljiva samo pri uređivanju zapisa i nikada se ne kopira u međuspremnik. 2FA kodove generirajte u zasebnoj aplikaciji autentifikatora na telefonu ili na hardverskom sigurnosnom ključu.

Ipak vrijedi odvojiti faktore:

- Za **najkritičnije račune** — primarni e-mail, internetsko bankarstvo, administratorske račune — držite **2FA kodove odvojeno od lozinki** (npr. u zasebnom autentifikatoru na telefonu, hardverskom sigurnosnom ključu ili drugom uređaju). Time isti kompromitirani sef ili otključano računalo ne daje napadaču oba faktora odjednom.
- QPass može čuvati TOTP tajnu zapisa, ali kodove generira vanjski autentifikator, ne QPass.
- Ako koristite odvojeni autentifikator, u QPassu možete ostaviti samo lozinku, a TOTP polje ostaviti praznim — ili, još bolje, za kritični račun koristiti hardverski ključ (FIDO2/WebAuthn) umjesto TOTP-a, ako usluga to podržava.
- **Nikada** ne spremajte TOTP tajni ključ u običnu tekstualnu datoteku, e-mail ili bilješku u oblaku izvan šifriranog sefa.

Primarni e-mail je osobito važan jer se preko njega često resetiraju sve ostale lozinke — držite njegov drugi faktor neovisnim o sefu.

> Isti sigurnosni savjet prikazan je i u aplikaciji, u kartici **O aplikaciji** (na zaključanom sefu ispod kartice odaberite link *O aplikaciji · Pomoć · EULA* → O aplikaciji → „Sigurnosni savjet — 2FA (TOTP)”).

## 3. Uvoz 2FA računa (QR čitač i skupni uvoz)

QPass može pročitati TOTP QR kodove izravno sa slike ili iz međuspremnika te odjednom uvesti sve račune iz Google Authenticatora i drugih 2FA aplikacija. Sve se dekodira lokalno u memoriji — slika i tajni ključevi ne napuštaju računalo i ne zapisuju se u logove. Uvezene tajne pohranjuju se u šifrirani sef; QPass iz njih ne generira TOTP kodove — koristite vanjski autentifikator.

### Pojedinačni QR kod (u formi zapisa)

1. Otvorite *Novi zapis* ili *Uredi* na postojećem zapisu.
2. Pokraj polja **TOTP tajna (Base32)** odaberite:
   - **Učitaj QR sliku** — odaberite `.png`, `.jpg` ili `.webp` datoteku s QR kodom, ili
   - **Zalijepi QR (Ctrl+V)** — najbrži način: pritisnite `Win+Shift+S`, mišem obuhvatite QR kod na zaslonu (npr. u postavkama usluge), zatim se vratite u QPass i pritisnite `Ctrl+V` (ili kliknite gumb). Sliku QPass ne mora spremati na disk. **Upozorenje:** Snipping Tool može automatski spremati snimke zaslona (zadano u `Pictures\Screenshots`), ovisno o postavkama, a povijest međuspremnika (Win+V) može zadržati kopiju slike. Isključite *Automatically save my changes* u postavkama Snipping Toola i očistite ili isključite povijest međuspremnika (Postavke → Sustav → Međuspremnik) ako želite smanjiti tragove; obrišite spremljenu snimku nakon upotrebe.
3. Za standardni `otpauth://totp/...` QR kod QPass odmah popuni TOTP tajnu, a ako su polja prazna i naziv servisa te korisničko ime. Provjerite podatke i kliknite **Spremi**.
4. Ako je učitan grupni Google Authenticator QR (`otpauth-migration://...`), otvara se prozor za skupni uvoz s popisom pronađenih računa.

### Prijenos računa iz Google Authenticatora (skupni uvoz)

1. U aplikaciji Google Authenticator na telefonu otvorite izbornik (⋮) → **Prijenos računa** → **Izvoz računa** → odaberite račune → **Dalje** → prikazat će se jedan ili više QR kodova (jedan QR može sadržavati više računa).
2. U QPassu otvorite *Postavke → Uvezi 2FA račune (Google Authenticator QR / JSON / TXT)*.
3. Odaberite **Učitaj QR sliku** (spremljena snimka zaslona) ili **Zalijepi QR (Ctrl+V)** (snimka zaslona iz `Win+Shift+S` koju QPass ne mora spremiti — vidi upozorenje o automatskom spremanju u Snipping Toolu iznad).
4. U prozoru **Skupni uvoz 2FA računa** pregledajte popis (servis, korisničko ime, TOTP tajna), kvačicama odaberite račune koje želite uvesti i kliknite **Uvezi odabrano**. QPass za svaki odabrani račun stvara novi zapis s TOTP tajnom.
5. Ako Google Authenticator prikaže više QR kodova (veći broj računa), ponovite korake 3–4 za svaki QR.

### Ostali podržani izvozi (*Postavke → Uvezi 2FA račune*)

- **Aegis Authenticator** — neenkriptirani `.json` izvoz (`db.entries`).
- **2FAS** — `.2fas` ili `.json` izvoz (`services`).
- **Tekstualna ili JSON datoteka** s popisom `otpauth://totp/...` URI-jeva (npr. Ente Auth, Bitwarden, KeePassXC) — gumb **Učitaj JSON / TXT datoteku**.
- **QR slika** iz drugih 2FA aplikacija — gumb **Učitaj QR sliku** ili **Zalijepi QR (Ctrl+V)**.

Napomena: HOTP zapisi (brojači koji se ne temelje na vremenu) nisu podržani i prilikom uvoza se preskaču. Enkriptirani izvozi (npr. Bitwarden s lozinkom) moraju se prethodno dekriptirati u čistu tekstualnu/JSON datoteku.

### Što se pohranjuje i što učiniti nakon uvoza

- **Pohranjuje se samo Base32 TOTP tajna** uz zapis. Uvoznik parsira algoritam (SHA1/SHA256/SHA512), broj znamenki (6–8) i period (1–300 s) te ih prikazuje u pregledu uvoza, ali se ti parametri **ne spremaju**; QPass ne generira TOTP kodove, pa vaš vanjski autentifikator koristi vlastite postavke.
- Datoteke izvoza i snimke zaslona neenkriptirane su kopije vaših TOTP tajni. **Nakon uvoza:**
  1. Obrišite datoteke izvoza (`.json`, `.2fas`, `.txt`) i svaku spremljenu snimku QR koda; zatim ispraznite Koš.
  2. Očistite međuspremnik i povijest međuspremnika u Windowsu (Win+V → Clear all ili Postavke → Sustav → Međuspremnik → Clear), jer slika QR koda ili tekst tajne mogu još biti ondje.
  3. Isključite automatsko spremanje snimki u Snipping Toolu (Postavke → *Automatically save my changes*) ako ste koristili `Win+Shift+S`.
  4. Provjerite nekoliko uvezenih računa u vanjskom autentifikatoru i uklonite izvoz iz bilo koje privremene mape ili mape sinkronizirane s oblakom.

## 4. Lozinke, međuspremnik i Auto-Type

- Koristite ugrađeni generator lozinki (zadano 24 znaka, sve klase znakova); za svaki račun posebna lozinka.
- Kopirana lozinka ili korisničko ime automatski se brišu iz međuspremnika nakon 20 sekundi (podesivo 10–120 s u Postavkama). Međuspremnik se briše samo ako u njemu još uvijek stoji kopirana vrijednost (tuđi sadržaj ostaje netaknut); zaključavanje sefa također briše kopiranu vrijednost ako je još u međuspremniku. TOTP tajne se nikada ne kopiraju u međuspremnik.
- Gumb **Očisti međuspremnik** u Postavkama odmah briše međuspremnik i otkazuje timer.
- Na Windowsu kopirani unos ne ulazi u povijest međuspremnika (Win+V) ni u slanje u oblak. Ako upis tih formata izuzeća ne uspije, QPass se vraća na običan tekstualni upis kako kopija ne bi bila izgubljena; u tom slučaju izuzeće nije primijenjeno. To ne vrijedi za stavke već spremljene u Win+V i ne utječe na clipboard managere trećih strana.
- Globalni prečac **`Ctrl+Alt+A`** (promjenjiv u Postavkama ili na ekranu za otključavanje u odjeljku *Postavke aplikacije* — promjena vrijedi odmah, bez restarta) tipka korisničko ime → `Tab` → lozinku u aktivnom prozoru; završni `Enter` je opcionalan (*Automatski pritisni Enter nakon lozinke* u Postavkama, zadano isključeno).
- Ako je sef zaključan kad pritisnete prečac, QPass zapamti ciljni prozor i prikaže ekran za otključavanje; nakon otključavanja QPass se skriva u tray (sef se pritom ne zaključava) i nastavlja Auto-Type u istom prozoru, ali samo ako zahtjev nije stariji od 60 sekundi i ako je ciljni prozor (isti prozor i proces) još aktivan. Novi pritisak prečaca zamjenjuje prethodni zahtjev, a zaključavanje sefa ili izlaz iz QPassa ga otkazuju.
- Ako aktivni prozor nije ciljni (npr. aktivan je QPass) ili nijedan zapis ne odgovara prozoru, Auto-Type ne upisuje ništa; ako se fokus nakon otključavanja nije vratio na ciljni prozor, QPass se vraća u prednji plan i prikaže obavijest.
- Prije tipkanja provjerite je li fokus na pravom prozoru. Auto-Type prije svakog znaka (te prije `Tab` i `Enter`) provjerava je li ciljni prozor još aktivan (isti identitet prozora i procesa); ako se fokus promijeni, unos se odmah prekida bez pritiska na `Enter` i QPass prikaže obavijest.
- Auto-Type podudara aktivni prozor po naslovu: podniz bez obzira na velika i mala slova u oba smjera prema naslovu zapisa ili hostnameu iz URL-a zapisa ako se pojavljuje u naslovu prozora (hostname URL-a kartice preglednika koristi se samo kad ga platforma izloži; naziv procesa se ne koristi). Ako odgovara više zapisa, prikazuje se Quick-Picker.
- Auto-Type ne može tipkati u povišene (administratorske) prozore — Windows UIPI blokira sintetski unos u njima.
- Znakovi se šalju kao Unicode, pa `č`, `ć`, `š`, `đ`, `ž` rade neovisno o layoutu u standardnim tekstualnim poljima; ipak, neke aplikacije koje čitaju sirove kodove tipki (igre, udaljene konzole) mogu pogrešno protumačiti ne-US layout i AltGr znakove (`@ { } [ ] \ |`).
- Antivirusna ili endpoint zaštita može označiti sintetsko ubacivanje tipki (Auto-Type koristi `SendInput`) kao sumnjivo; ako je tipkanje blokirano, dodajte QPass na popis dopuštenih.
- Ako se pojavi Quick-Picker s više podudaranja, odaberite točan zapis prije nego što se lozinka upiše.

## 5. Browser ekstenzija (lokalni most)

1. Pokrenite QPass (most se pokreće s aplikacijom, i dok je sef zaključan). Dok je sef zaključan, valjani zahtjevi vraćaju HTTP 423 i most ne čita podatke sefa; otključajte sef za vraćanje zapisa.
2. U *Postavkama → Browser ekstenzija* kopirajte **port** i **token**; ondje možete postaviti i fiksni port (prazno = slučajan; ako je zauzet, koristi se slučajan port) te **rotirati token** (stari token odmah prestaje vrijediti).
3. U popupu ekstenzije *QPass Bridge* unesite `127.0.0.1`, port i token. Ekstenzija radi u Chromium preglednicima (Chrome/Edge/Brave); Firefox nije podržan.
4. Most sluša samo na loopback adresi (`127.0.0.1`), prihvaća samo točno zaglavlje `Host: 127.0.0.1:<port>`, zahtijeva Bearer token i dopušta samo `chrome-extension://` izvore. Potvrde u tijeku otkazuju se pri zaključavanju sefa, a datoteka tokena (`userData/bridge-token`) postoji i dok je sef zaključan. Token je lokalni korisnički podatak — ne dijelite ga i ne šaljite ga nigdje.
5. Prvi put kada se upita domena s odgovarajućim zapisima, QPass prikaže dijalog za potvrdu (*Dopusti jednom / Uvijek dopusti za ovu domenu / Odbij*). Neodgovoreni zahtjevi istječu nakon 30 sekundi. Domene kojima ste trajno dopustili pristup spremaju se u `userData/qpass-bridge-approvals.json` i mogu se poništiti u *Postavkama → Browser ekstenzija*.

## 6. Backup i Portable mod

- Backup je **ručni**: *Postavke → Ručni Cloud Backup*. Šalje se već šifrirana `.qpass` datoteka; QPass ne posjeduje server i ne vidi vaše podatke.
- **GitHub:** koristite **privatni** repozitorij i **fine-grained PAT ograničen na taj jedan repozitorij** (`Contents: read and write`). Svaki backup ažurira istu datoteku i stvara novi commit, pa starije šifrirane verzije ostaju u povijesti repozitorija — nakon promjene Master lozinke smatrajte da se stare verzije još mogu otvoriti starom lozinkom; po potrebi koristite novi repozitorij ili očistite povijest.
- **WebDAV:** prihvaća se samo **`https://`** URL; `http://` se odbija jer bi Basic autentifikacija poslala lozinku čistim tekstom.
- GitHub PAT i WebDAV lozinka čuvaju se zaštićene OS mehanizmom (`safeStorage`); u Portable modu ostaju samo u memoriji sesije.
- Portable mod: stavite `portable.flag` (ili mapu `vault-data\`) pored izvršne datoteke. Podaci sefa i postavke spremaju se na USB medij, a brzo otključavanje je isključeno kako se ključ ne bi ostavio na tuđem računalu. Portable mod smanjuje tragove na host računalu, ali ih ne može ukloniti: Windows može i dalje čuvati Prefetch unose, Recent items/jump liste, crash dumpove ili povijest međuspremnika.

### Vraćanje iz backupa

Prije vraćanja kopirajte trenutnu datoteku sefa na sigurno mjesto. Zatim:

1. **Lokalna mapa:** kopirajte željenu datoteku `qpass-backup-YYYY-MM-DD-HHmm.qpass` iz backup mape na sigurnu lokalnu lokaciju (npr. novu mapu). Preskočite kopiranje ako je želite otvoriti na mjestu.
2. **GitHub:** otvorite privatni repozitorij, dođite do konfigurirane putanje datoteke, otvorite datoteku i upotrijebite *Download raw file* (ili *Raw* → spremi kao) da spremite `.qpass` datoteku lokalno. Za stariju verziju otvorite *History* datoteke, odaberite željeni commit i preuzmite datoteku odande.
3. **WebDAV:** preuzmite datoteku s konfiguriranog WebDAV URL-a svojim WebDAV klijentom ili preglednikom i spremite je lokalno.
4. Pokrenite QPass, na ekranu za otključavanje odaberite **Otključaj sef** (*Odaberi postojeću .qpass datoteku*), odaberite vraćenu `.qpass` datoteku i unesite **Master lozinku koja je vrijedila u trenutku stvaranja tog backupa**.
5. Provjerite da su zapisi prisutni. Ako ste vratili na drugu putanju, po želji odmah napravite novi backup vraćenog sefa (stare backup datoteke i dalje štiti stara lozinka).

## 7. Ako nešto ne radi

- Provjerite verziju u kartici *O aplikaciji* (na zaključanom sefu link *O aplikaciji · Pomoć · EULA*), odjeljak 4 u `README.md` za instalaciju i provjeru preuzimanja te odjeljak 5 u `README.md` za samostalno buildanje.
- **Prihvaćaju se samo `.qpass` datoteke sefa:** datoteka s bilo kojom drugom ekstenzijom (npr. stara datoteka sefa) prikazuje poruku „Format više nije podržan; preimenuj datoteku u .qpass ako je ovo QPass sef”. Ako je datoteka QPass sef, preimenujte je u `.qpass` i otvorite ponovno.
- **Zaboravljena Master lozinka:** oporavak, stražnja vrata ni reset lozinke ne postoje — bez lozinke QPass ne može dešifrirati sef. Ako imate backup (lokalna mapa, GitHub ili WebDAV), vratite ga prema odjeljku 6 i upotrijebite Master lozinku koja je vrijedila u trenutku stvaranja tog backupa. Bez backupa podatke nije moguće vratiti.
- **Oštećen sef / `.bak` datoteka:** QPass piše atomično (`tmp → fsync → rename`) i prije zamjene postojeće datoteke sefa kopira je u `<vault>.qpass.bak` (stvara se pri svakom spremanju nakon prvog). QPass nikada ne čita ni automatski ne vraća `.bak` datoteku. Za ručni pokušaj oporavka zatvorite QPass, kopirajte `<vault>.qpass.bak` u novu datoteku (npr. `recovered.qpass`) i pokušajte je otključati Master lozinkom koja je vrijedila u trenutku spremanja tog backupa. Ostavite izvornu datoteku i `.bak` netaknutima dok ne potvrdite da oporavljena kopija radi.
- **Kriva lozinka ili izmijenjena datoteka:** oboje daje istu poruku greške — to je namjerno, kako se ne bi otkrilo što je od toga pogrešno. Provjerite Caps Lock i raspored tipkovnice; ako je datoteka uređivana, kopirana ili sinkronizirana, usporedite je s poznatim ispravnim backupom.
- **Browser ekstenzija se ne može povezati:** QPass mora biti pokrenut (most se pokreće s aplikacijom, i dok je sef zaključan, ali tada vraća HTTP 423). U *Postavkama → Browser ekstenzija* kopirajte trenutni **port** i **token** te u ekstenziju unesite `127.0.0.1` s tim vrijednostima; nakon rotacije tokena ili promjene porta unesite ih ponovno. Firefox nije podržan. Ako je fiksni port zauzet, QPass prelazi na slučajan port — upotrijebite port prikazan u Postavkama. Prvi zahtjev za domenu s odgovarajućim zapisima traži potvrdu u QPass prozoru (30 sekundi); odbijeni ili neodgovoreni zahtjevi ne vraćaju zapise.
- **Auto-Type ne upisuje ništa:** provjerite je li ciljni prozor aktivan i nije povišen (Windows UIPI blokira sintetski unos u administratorske prozore); naslov prozora mora odgovarati zapisu ili odaberite točan zapis u Quick-Pickeru kad se podudara više zapisa. Provjerite prečac u Postavkama ili na ekranu za otključavanje (*Postavke aplikacije* → Auto-Type prečac; zadano `Ctrl+Alt+A`) — možda ga već koristi druga aplikacija; status ondje pokazuje je li prečac aktivan ili zauzet. Ako je spremljeni prečac zauzet pri pokretanju QPassa, prikazuje se obavijest „Prečac je zauzet drugom aplikacijom”; odaberite drugu kombinaciju. Prečac mora sadržavati barem jedan modifikator (Ctrl, Alt, Shift) i ne smije biti `Ctrl+Alt+Delete`. Ako je sef bio zaključan, zahtjev vrijedi 60 sekundi i nastavlja se samo ako je isti ciljni prozor i dalje aktivan nakon otključavanja. Antivirus ili endpoint zaštita može blokirati `SendInput`; dodajte QPass na popis dopuštenih. Neke aplikacije koje čitaju sirove kodove tipki mogu pogrešno otipkati znakove ne-US layouta ili AltGr znakove.
- **SmartScreen ili antivirusno upozorenje:** binarne datoteke izdanja trenutačno nisu potpisane, pa Windows Defender SmartScreen može prikazati „Windows protected your PC”; odaberite *More info → Run anyway* samo nakon što provjerite `SHA256SUMS.txt` (odjeljak 1) i da datoteka dolazi sa službenog izdanja. SHA-256 sažetak otkriva oštećeno preuzimanje, ali ne dokazuje autentičnost dok binarne datoteke nisu potpisane. Lažne antivirusne pozitive može izazvati Auto-Typeov sintetski unos tipkovnice.
- Sigurnosni problem prijavite privatno prema uputama u [`SECURITY_HR.md`](./SECURITY_HR.md) (hrvatski) ili [`SECURITY.md`](./SECURITY.md) (engleski); ne objavljujte javni issue s detaljima ranjivosti.

## 8. Prozor, tray i postavke aplikacije

- Minimiziranje prozora (`-`) skriva prozor u tray (prozor se uklanja iz taskbara). Klik ili dvoklik na tray ikonu vraća prozor u prednji plan i fokusira ga. Pritisak Auto-Type prečaca dok je sef zaključan također prikazuje QPass u prednjem planu radi otključavanja; dok je sef otključan, prečac pokreće Auto-Type u aktivnom prozoru.
- Zatvaranje (`X`) po defaultu zatvara aplikaciju. Opcija **Zatvaranje (X) skriva u tray** (*Postavke aplikacije* na ekranu za otključavanje) isključena je po defaultu; kad je uključena, `X` skriva prozor u tray umjesto izlaska. Izbornik trayja (*Otvori QPass*, *Zaključaj sef*, *Izlaz*) ostaje dostupan.
- **Escape** skriva prozor u tray samo kad nema otvorenog modala (dijaloga), forme zapisa ni aktivnog unosa u tekstualno polje; inače se Escape ponaša kao dosad.
- **Zaključaj sef pri skrivanju u tray** uključeno je po defaultu. Vrijedi samo za skrivanje koje pokrene korisnik (minimize, Escape i `X` kad je uključeno skrivanje u tray), nikad za automatsko skrivanje tijekom Auto-Type resumea. Skrivanje već skrivenog prozora ne zaključava sef drugi put.
- Na ekranu za otključavanje nalazi se sklopivi odjeljak **Postavke aplikacije** s jezikom, Auto-Type prečacem i dvije tray opcije. Te postavke spremaju se izvan sefa (`userData/app-settings.json` i `userData/auto-type.json`; u Portable modu unutar `vault-data` na USB mediju) i dostupne su i dok je sef zaključan. Sigurnosne postavke sefa (auto-lock, brisanje međuspremnika, zaključavanje pri mirovanju / zaključavanju zaslona) ostaju unutar šifriranog sefa i dostupne su samo u Postavkama otključanog sefa.
- Auto-Type prečac mora sadržavati barem jedan modifikator (Ctrl, Alt, Shift); `Ctrl+Alt+Delete` nije dopušten. Novi prečac provjerava se pri primjeni (bez restarta); ako ga već koristi druga aplikacija, prethodni prečac ostaje aktivan i prikazuje se jasna poruka. Ako je spremljeni prečac već zauzet pri pokretanju QPassa, prikazuje se obavijest „Prečac je zauzet drugom aplikacijom”, a status je vidljiv u postavkama.
