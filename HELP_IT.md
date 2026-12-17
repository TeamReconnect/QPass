# QPass — Guida e consigli di sicurezza

**QPass v1.2.2** · Autore: Reconnect Dev

Il documento [`README.md`](./README.md) contiene installazione e dettagli tecnici, [`SECURITY.md`](./SECURITY.md) il modello di sicurezza e la procedura di segnalazione delle vulnerabilità (croato, inglese, tedesco, francese e italiano), e [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) l'elenco delle dipendenze e delle licenze di terze parti. Questo file offre consigli pratici per l'uso quotidiano.

---

## 1. Primi passi

1. Avvia QPass, scegli *Nuova cassaforte* e un percorso file (ad es. `mia-cassaforte.qpass`).
2. Imposta una **password master** che soddisfi tutte e cinque le regole: almeno 12 caratteri, una lettera minuscola e una maiuscola, una cifra e un carattere speciale. La password non può essere recuperata — memorizzala oppure conservala in un luogo sicuro fuori da QPass.
3. Aggiungi le voci (titolo, nome utente, password, URL, chiave segreta TOTP facoltativa).
4. Blocca la cassaforte manualmente oppure attendi il blocco automatico (5 minuti di inattività per impostazione predefinita; il blocco in caso di blocco dello schermo / sospensione del sistema è attivo per impostazione predefinita e si modifica solo nelle Impostazioni).

## 2. Consiglio di sicurezza: segreti 2FA (TOTP) e dove conservarli

QPass **non genera** codici TOTP e **non include un autenticatore integrato**. Può archiviare e importare un **segreto TOTP** nella cassaforte cifrata, ad esempio per conservarlo insieme alla voce o come record cifrato; il segreto è visibile solo durante la modifica della voce e non viene mai copiato negli appunti. Genera i codici 2FA con un'app di autenticazione dedicata sul telefono o con una chiave di sicurezza hardware.

Vale comunque la pena separare i fattori:

- Per **gli account più critici** — e-mail principale, home banking, account amministratore — tieni **i codici 2FA separati dalle password** (ad es. in un autenticatore dedicato sul telefono, una chiave di sicurezza hardware o un altro dispositivo). In questo modo la stessa cassaforte compromessa o un computer sbloccato non fornisce all'attaccante entrambi i fattori contemporaneamente.
- QPass può conservare il segreto TOTP di una voce, ma i codici vengono generati dall'autenticatore esterno, non da QPass.
- Se utilizzi un autenticatore separato, puoi lasciare in QPass solo la password e il campo TOTP vuoto — oppure, ancora meglio, usare una chiave hardware (FIDO2/WebAuthn) al posto del TOTP per l'account critico, se il servizio lo supporta.
- **Non** salvare mai la chiave segreta TOTP in un semplice file di testo, in un'e-mail o in una nota cloud fuori dalla cassaforte cifrata.

L'e-mail principale è particolarmente importante perché spesso attraverso di essa vengono reimpostate tutte le altre password — mantieni il suo secondo fattore indipendente dalla cassaforte.

> Lo stesso consiglio di sicurezza è mostrato anche nell'applicazione, nella scheda **Informazioni** (nella schermata di blocco, sotto il riquadro, fai clic sul link *Informazioni · Guida · EULA* → Informazioni → «Consiglio di sicurezza — 2FA (TOTP)»).

## 3. Importazione degli account 2FA (lettore QR e importazione multipla)

QPass può leggere i codici QR TOTP direttamente da un'immagine o dagli appunti e importare in una sola volta tutti gli account da Google Authenticator e da altre app 2FA. Tutto viene decodificato localmente in memoria — immagini e chiavi segrete non lasciano il computer e non vengono mai scritti nei log. I segreti importati vengono archiviati nella cassaforte cifrata; QPass non genera codici TOTP da essi — usa un autenticatore esterno.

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
- La password o il nome utente copiati vengono cancellati automaticamente dagli appunti dopo 20 secondi (regolabile da 10 a 120 s nelle Impostazioni). Gli appunti vengono svuotati solo se contengono ancora il valore copiato (il contenuto estraneo resta intatto); il blocco della cassaforte cancella anch'esso il valore copiato se è ancora negli appunti. I segreti TOTP non vengono mai copiati negli appunti.
- Il pulsante **Svuota appunti** nelle Impostazioni svuota subito gli appunti e annulla il timer.
- Su Windows, un valore copiato è escluso dalla cronologia degli appunti (Win+V) e dal caricamento nel cloud. Questo non vale per le voci già salvate in Win+V, non influisce sui gestori di appunti di terze parti e non si applica a macOS/Linux.
- La scorciatoia globale **`Ctrl+Alt+A`** (modificabile nelle Impostazioni) digita nome utente → `Tab` → password nella finestra attiva; l'`Invio` finale è facoltativo (*Premi Invio automaticamente dopo la password* nelle Impostazioni, disattivato per impostazione predefinita).
- Se la cassaforte è bloccata quando premi la scorciatoia, QPass ricorda la finestra di destinazione e mostra la schermata di sblocco; dopo lo sblocco, QPass viene minimizzata e continua Auto-Type nella stessa finestra, ma solo se la richiesta non è più vecchia di 60 secondi e se la finestra di destinazione (stessa finestra e stesso processo) è ancora attiva. Una nuova pressione della scorciatoia sostituisce la richiesta in sospeso; il blocco della cassaforte o l'uscita da QPass la annulla.
- Se la finestra attiva non è quella di destinazione (ad esempio QPass è ancora attivo) o nessuna voce corrisponde alla finestra, Auto-Type non digita nulla e QPass mostra una notifica.
- Prima di digitare, verifica che il focus sia sulla finestra corretta. Auto-Type controlla prima di ogni carattere (e prima di `Tab`/`Invio`) che la finestra di destinazione sia ancora attiva (stessa finestra e stesso processo); se il focus cambia, la digitazione si interrompe subito senza premere `Invio` e QPass mostra una notifica.
- Auto-Type non può digitare nelle finestre elevate (amministratore) — UIPI di Windows blocca lì gli input sintetici.
- I caratteri vengono inviati come Unicode, quindi `č`, `ć`, `š`, `đ`, `ž` funzionano indipendentemente dal layout nei campi di testo standard; tuttavia alcune applicazioni che leggono i codici dei tasti grezzi (giochi, console remote) possono interpretare male layout non US e caratteri AltGr (`@ { } [ ] \ |`).
- Antivirus o protezioni endpoint possono segnalare l'iniezione sintetica di tasti (Auto-Type usa `SendInput`) come sospetta; se la digitazione viene bloccata, aggiungi QPass alla lista consentita.
- Se compare un Quick-Picker con più corrispondenze, seleziona la voce corretta prima che la password venga digitata.

## 5. Estensione del browser (ponte locale)

1. Avvia QPass (il ponte si avvia con l'applicazione, anche mentre la cassaforte è bloccata). Mentre la cassaforte è bloccata, le richieste valide restituiscono HTTP 423 e il ponte non legge dati della cassaforte; sblocca la cassaforte per restituire le voci.
2. In *Impostazioni → Estensione del browser* copia **porta** e **token**; qui puoi anche impostare una porta fissa (vuoto = casuale; se occupata, viene usata una porta casuale) e **ruotare il token** (il vecchio token smette subito di funzionare).
3. Nel popup dell'estensione *QPass Bridge* inserisci `127.0.0.1`, la porta e il token. L'estensione funziona nei browser Chromium (Chrome/Edge/Brave); Firefox non è supportato.
4. Il ponte ascolta solo sull'indirizzo di loopback (`127.0.0.1`), accetta solo l'intestazione esatta `Host: 127.0.0.1:<port>`, richiede un token Bearer e consente solo origini `chrome-extension://`. Le conferme in sospeso vengono annullate al blocco della cassaforte e il file del token (`userData/bridge-token`) esiste anche con la cassaforte bloccata. Il token è un dato locale dell'utente — non condividerlo e non inviarlo da nessuna parte.
5. La prima volta che viene richiesto un dominio con voci corrispondenti, QPass mostra una finestra di conferma (*Consenti una volta / Consenti sempre per questo dominio / Rifiuta*). Le richieste senza risposta scadono dopo 30 secondi. I domini consentiti in modo permanente sono salvati in `userData/qpass-bridge-approvals.json` e possono essere revocati in *Impostazioni → Estensione del browser*.

## 6. Backup e modalità Portable

- Il backup è **manuale**: *Impostazioni → Backup cloud manuale*. Viene inviato il file `.qpass` già cifrato; QPass non possiede server e non vede i tuoi dati.
- **GitHub:** usa un repository **privato** e un **PAT fine-grained limitato a quel singolo repository** (`Contents: read and write`). Ogni backup aggiorna lo stesso file e crea un nuovo commit, quindi le versioni cifrate precedenti restano nella cronologia del repository — dopo la modifica della Master Password considera le versioni precedenti ancora apribili con la vecchia password; se necessario usa un nuovo repository o pulisci la cronologia.
- **WebDAV:** sono accettati solo URL **`https://`**; `http://` viene rifiutato perché l'autenticazione Basic invierebbe la password in chiaro.
- Il PAT GitHub e la password WebDAV sono conservati protetti dal meccanismo del sistema operativo (`safeStorage`); in modalità Portable restano solo nella memoria di sessione.
- Modalità Portable: metti `portable.flag` (o una cartella `vault-data\`) accanto all'eseguibile. Tutto viene salvato sul supporto USB e lo sblocco rapido è disattivato affinché nessuna chiave rimanga sul computer di altri.

### Ripristino da backup

Prima del ripristino, copia il file della cassaforte attuale in un luogo sicuro. Poi:

1. **Cartella locale:** copia il file `qpass-backup-AAAA-MM-GG-HHmm.qpass` desiderato dalla cartella di backup in una posizione locale sicura (ad es. una nuova cartella). Salta la copia se vuoi aprirlo sul posto.
2. **GitHub:** apri il repository privato, vai al percorso del file configurato, apri il file e usa *Download raw file* (o *Raw* → Salva con nome) per salvare il file `.qpass` in locale. Per una versione precedente apri *History* del file, scegli il commit desiderato e scarica il file da lì.
3. **WebDAV:** scarica il file dall'URL WebDAV configurato con il tuo client WebDAV o il browser e salvalo in locale.
4. Avvia QPass, nella schermata di blocco scegli **Sblocca cassaforte** (*Seleziona un file .qpass esistente*), seleziona il file `.qpass` ripristinato e inserisci la **Master Password valida al momento della creazione di quel backup**.
5. Verifica che le voci siano presenti. Se hai ripristinato in un altro percorso, facoltativamente crea subito un nuovo backup della cassaforte ripristinata (i vecchi backup restano protetti dalla vecchia password).

## 7. Se qualcosa non funziona

- Controlla la versione nella scheda *Informazioni* (nella schermata di blocco, il link *Informazioni · Guida · EULA*) e la sezione 7 di `README.md` per la compilazione autonoma.
- Una password master errata o un file modificato producono lo stesso messaggio — è intenzionale, per non rivelare quale dei due sia errato.
- Segnala un problema di sicurezza in privato secondo le istruzioni in [`SECURITY.md`](./SECURITY.md); non pubblicare un issue pubblico con i dettagli della vulnerabilità.
