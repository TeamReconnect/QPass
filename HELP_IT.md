# QPass — Guida e consigli di sicurezza

**QPass v1.2.2** · Autore: Reconnect Dev

Il documento [`README.md`](./README.md) contiene installazione e dettagli tecnici, [`SECURITY.md`](./SECURITY.md) il modello di sicurezza e la procedura di segnalazione delle vulnerabilità (croato, inglese, tedesco, francese e italiano), e [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) l'elenco delle dipendenze e delle licenze di terze parti. Questo file offre consigli pratici per l'uso quotidiano.

---

## 1. Primi passi

1. Avvia QPass, scegli *Nuova cassaforte* e un percorso file (ad es. `mia-cassaforte.qpass`).
2. Imposta una **password master** che soddisfi tutte e cinque le regole: almeno 12 caratteri, una lettera minuscola e una maiuscola, una cifra e un carattere speciale. La password non può essere recuperata — memorizzala oppure conservala in un luogo sicuro fuori da QPass.
3. Aggiungi le voci (titolo, nome utente, password, URL, chiave segreta TOTP facoltativa).
4. Blocca la cassaforte manualmente oppure attendi il blocco automatico (5 minuti di inattività per impostazione predefinita, oltre che al blocco dello schermo / sospensione del sistema).

## 2. Consiglio di sicurezza: 2FA (TOTP) e dove conservare i codici

QPass dispone di un **autenticatore TOTP integrato**: i codici vengono generati da una chiave segreta memorizzata nella cassaforte cifrata, copiati con un clic e funzionano senza connessione a Internet. È ideale per un **lavoro quotidiano rapido e pratico al computer** — password e codice a sei cifre sono disponibili in un unico posto, senza un'app separata sul telefono.

Vale comunque la pena considerare la separazione dei fattori:

- Per **gli account più critici** — e-mail principale, home banking, account amministratore — alcuni utenti preferiscono tenere **i codici 2FA separati dalle password** (ad es. in un autenticatore dedicato sul telefono, una chiave di sicurezza hardware o un altro dispositivo). In questo modo la stessa cassaforte compromessa o un computer sbloccato non fornisce all'attaccante entrambi i fattori contemporaneamente.
- Per **gli altri account di uso quotidiano**, il TOTP integrato in QPass è di solito la scelta più pratica e resta comunque molto più sicuro dell'uso della stessa password senza un secondo fattore.
- Se utilizzi un autenticatore separato, puoi lasciare in QPass solo la password e il campo TOTP vuoto — oppure, ancora meglio, usare una chiave hardware (FIDO2/WebAuthn) al posto del TOTP per l'account critico, se il servizio lo supporta.
- **Non** salvare mai la chiave segreta TOTP in un semplice file di testo, in un'e-mail o in una nota cloud fuori dalla cassaforte cifrata.

Un compromesso pratico: tieni il TOTP in QPass per gli account che usi spesso al computer e mantieni un secondo fattore indipendente per l'e-mail principale e la banca. L'e-mail principale è particolarmente importante perché spesso attraverso di essa vengono reimpostate tutte le altre password.

> Lo stesso consiglio di sicurezza è mostrato anche nell'applicazione, nella scheda **Informazioni** (QPass → Informazioni → «Consiglio di sicurezza — 2FA (TOTP)»).

## 3. Importazione degli account 2FA (lettore QR e importazione multipla)

QPass può leggere i codici QR TOTP direttamente da un'immagine o dagli appunti e importare in una sola volta tutti gli account da Google Authenticator e da altre app 2FA. Tutto viene decodificato localmente in memoria — immagini e chiavi segrete non lasciano il computer e non vengono mai scritti nei log.

### Codice QR singolo (nel modulo della voce)

1. Apri *Nuova voce* o *Modifica* su una voce esistente.
2. Accanto al campo **Segreto TOTP (Base32)** scegli:
   - **Carica immagine QR** — seleziona un file `.png`, `.jpg` o `.webp` contenente un codice QR, oppure
   - **Incolla QR (Ctrl+V)** — il modo più rapido: premi `Win+Maiusc+S`, seleziona con il mouse il codice QR sullo schermo (ad es. nelle impostazioni di un servizio), poi torna in QPass e premi `Ctrl+V` (oppure fai clic sul pulsante). La cattura resta solo negli appunti — non è necessario salvarla su disco.
3. Per un codice QR standard `otpauth://totp/...`, QPass compila subito il segreto TOTP e, se quei campi sono vuoti, il nome del servizio e il nome utente. Verifica i dati e fai clic su **Salva**.
4. Se viene caricato un QR di gruppo di Google Authenticator (`otpauth-migration://...`), si apre una finestra di importazione multipla con l'elenco degli account trovati.

### Trasferimento degli account da Google Authenticator (importazione multipla)

1. Nell'app Google Authenticator sul telefono apri il menu (⋮) → **Trasferisci account** → **Esporta account** → seleziona gli account → **Avanti** → verrà mostrato uno o più codici QR (un singolo QR può contenere più account).
2. In QPass apri *Impostazioni → Importa account 2FA (Google Authenticator QR / JSON / TXT)*.
3. Scegli **Carica immagine QR** (screenshot salvato) oppure **Incolla QR (Ctrl+V)** (screenshot da `Win+Maiusc+S` senza salvataggio su disco).
4. Nella finestra **Importazione multipla di account 2FA** controlla l'elenco (servizio, nome utente, segreto TOTP), seleziona con le caselle gli account da importare e fai clic su **Importa selezionati**. QPass crea una nuova voce con il segreto TOTP per ogni account selezionato.
5. Se Google Authenticator mostra più codici QR (un numero maggiore di account), ripeti i passaggi 3–4 per ciascun codice QR.

### Altri export supportati (*Impostazioni → Importa account 2FA*)

- **Aegis Authenticator** — export `.json` non cifrato (`db.entries`).
- **2FAS** — export `.2fas` o `.json` (`services`).
- **File di testo o JSON** con un elenco di URI `otpauth://totp/...` (ad es. Ente Auth, Bitwarden, KeePassXC) — il pulsante **Carica file JSON / TXT**.
- **Immagine QR** di altre app 2FA — il pulsante **Carica immagine QR** o **Incolla QR (Ctrl+V)**.

Nota: i record HOTP (contatori non basati sul tempo) non sono supportati e vengono saltati durante l'importazione. Gli export cifrati (ad es. Bitwarden con password) devono essere prima decifrati in un file di testo/JSON in chiaro.

## 4. Password, appunti e Auto-Type

- Usa il generatore di password integrato (24 caratteri per impostazione predefinita, tutte le classi di caratteri); una password distinta per ogni account.
- La password, il nome utente o il codice TOTP copiati vengono cancellati automaticamente dagli appunti dopo 20 secondi (regolabile da 10 a 120 s nelle Impostazioni).
- La scorciatoia globale **`Ctrl+Alt+A`** (modificabile nelle Impostazioni) digita nome utente → `Tab` → password nella finestra attiva; l'`Invio` finale è facoltativo (*Premi Invio automaticamente dopo la password* nelle Impostazioni, disattivato per impostazione predefinita).
- Prima di digitare, verifica che il focus sia sulla finestra corretta. Auto-Type controlla prima di ogni carattere (e prima di `Tab`/`Invio`) che la finestra di destinazione sia ancora attiva (stessa finestra e stesso processo); se il focus cambia, la digitazione si interrompe subito senza premere `Invio` e QPass mostra una notifica.
- Auto-Type non può digitare nelle finestre elevate (amministratore) — UIPI di Windows blocca lì gli input sintetici.
- I caratteri vengono inviati come Unicode, quindi `č`, `ć`, `š`, `đ`, `ž` funzionano indipendentemente dal layout nei campi di testo standard; tuttavia alcune applicazioni che leggono i codici dei tasti grezzi (giochi, console remote) possono interpretare male layout non US e caratteri AltGr (`@ { } [ ] \ |`).
- Antivirus o protezioni endpoint possono segnalare l'iniezione sintetica di tasti (Auto-Type usa `SendInput`) come sospetta; se la digitazione viene bloccata, aggiungi QPass alla lista consentita.
- Se compare un Quick-Picker con più corrispondenze, seleziona la voce corretta prima che la password venga digitata.

## 5. Estensione del browser (ponte locale)

1. Sblocca la cassaforte, poi in *Impostazioni → Estensione del browser* copia **porta** e **token**.
2. Nel popup dell'estensione *QPass Bridge* inserisci `127.0.0.1`, la porta e il token.
3. Il ponte ascolta solo su `127.0.0.1`, richiede un token Bearer e consente solo origini `chrome-extension://` / `moz-extension://`. Il token è un dato locale dell'utente — non condividerlo e non inviarlo da nessuna parte.

## 6. Backup e modalità Portable

- Il backup è **manuale**: *Impostazioni → Backup cloud manuale*. Viene inviato il file `.qpass` già cifrato; QPass non possiede server e non vede i tuoi dati.
- Il PAT GitHub e la password WebDAV sono conservati protetti dal meccanismo del sistema operativo (`safeStorage`); in modalità Portable restano solo nella memoria di sessione.
- Modalità Portable: metti `portable.flag` (o una cartella `vault-data\`) accanto all'eseguibile. Tutto viene salvato sul supporto USB e la biometria è disabilitata affinché nessuna chiave rimanga sul computer di altri.

## 7. Se qualcosa non funziona

- Controlla la versione nella scheda *Informazioni* e la sezione 7 di `README.md` per la compilazione autonoma.
- Una password master errata o un file modificato producono lo stesso messaggio — è intenzionale, per non rivelare quale dei due sia errato.
- Segnala un problema di sicurezza in privato secondo le istruzioni in [`SECURITY.md`](./SECURITY.md); non pubblicare un issue pubblico con i dettagli della vulnerabilità.
