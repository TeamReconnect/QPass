<div align="center">

# 🔐 QPass

**Gestore di password post-quantistico offline per Windows**

*Zero-Knowledge · ML-KEM-768 · Argon2id · XChaCha20-Poly1305*

**Versione 1.2.2** · **Autore: Reconnect Dev** · Copyright © 2026 Reconnect Dev

[![Versione](https://img.shields.io/badge/versione-v1.2.2-2563EB?style=for-the-badge&logo=git&logoColor=white)](https://github.com/TeamReconnect/QPass/releases)
[![Licenza](https://img.shields.io/badge/licenza-MIT-22C55E?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](../LICENSE)
[![Crittografia](https://img.shields.io/badge/crittografia-ML--KEM--768%20%2B%20Argon2id%20%2B%20XChaCha20--Poly1305-7C3AED?style=for-the-badge&logo=letsencrypt&logoColor=white)](#2-architettura-ibrida-post-quantistica)
[![Lingue](https://img.shields.io/badge/lingue-EN%20%7C%20HR%20%7C%20DE%20%7C%20FR%20%7C%20IT-F59E0B?style=for-the-badge&logo=googletranslate&logoColor=white)](#5-indice-della-documentazione)
[![Piattaforma](https://img.shields.io/badge/piattaforma-Windows-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#4-compilare-dal-codice-sorgente)

**🌐 Lingue:**

[🇬🇧 English](../README.md) | 🇭🇷 [Hrvatski](README.hr.md) | 🇩🇪 [Deutsch](README.de.md) | 🇫🇷 [Français](README.fr.md) | 🇮🇹 **Italiano**

</div>

---

QPass è un'applicazione desktop per archiviare e gestire localmente sul dispositivo password, segreti TOTP e voci correlate. La cassaforte viene cifrata sulla macchina dell'utente con uno stack ibrido post-quantistico — ML-KEM-768, Argon2id ad alto consumo di memoria e XChaCha20-Poly1305 autenticato — con l'intestazione del file (`RECDAT`) vincolata tramite dati autenticati aggiuntivi (AAD).

## Indice

1. [Modello open source e licenza MIT](#1-modello-open-source-e-licenza-mit)
2. [Architettura ibrida post-quantistica](#2-architettura-ibrida-post-quantistica)
3. [Funzionalità principali](#3-funzionalità-principali)
4. [Compilare dal codice sorgente](#4-compilare-dal-codice-sorgente)
5. [Indice della documentazione](#5-indice-della-documentazione)
6. [Licenza](#6-licenza)

---

## 1. Modello open source e licenza MIT

QPass è **software open source**. L'intero codice sorgente, la configurazione, i test e la documentazione sono disponibili pubblicamente sul repository GitHub ufficiale con **licenza MIT** — vedere [`LICENSE`](../LICENSE).

Chi desidera utilizzare QPass può compilare autonomamente l'applicazione dal codice sorgente seguendo la [sezione 4](#4-compilare-dal-codice-sorgente). Le directory `release/` e `build/` sono volutamente escluse dal controllo di versione (`.gitignore`).

I dettagli della licenza sono riportati in [`EULA_IT.md`](../EULA_IT.md) e il testo completo della licenza in [`LICENSE`](../LICENSE).

---

## 2. Architettura ibrida post-quantistica

| Livello | Meccanismo | Parametri / note |
|---|---|---|
| Derivazione della chiave dalla password master | **Argon2id** (`hash-wasm`) | Predefiniti: 128 MiB di memoria, 3 iterazioni, parallelismo 1. Intervallo accettato: 64–1024 MiB, 2–20 iterazioni, fino a 16 thread. |
| Protezione post-quantistica della chiave | **ML-KEM-768** (`@noble/post-quantum`) | Incapsula il DEK; la chiave segreta KEM è inoltre protetta con HKDF e separazione di dominio. |
| Cifratura dei dati | **XChaCha20-Poly1305** (`@noble/ciphers`) | Chiave a 256 bit, nonce a 192 bit (24 byte), tag AEAD a 16 byte. |
| Vincolo del file | **AAD `RECDAT`** | La firma magica e il formato dell'intestazione entrano nell'AAD; qualsiasi modifica dell'intestazione invalida l'autenticazione. |
| Incapsulamento delle chiavi | **HKDF** | Etichette distinte per KEK della password, wrap della chiave segreta ML-KEM e KEK ibrido. |
| Scritture su disco | Scrittura atomica | `tmp → fsync → rename`, con copia `.bak`; i buffer segreti temporanei vengono azzerati nei blocchi `finally`. |

Il formato del file è `.qpass`, con compatibilità in lettura per i vecchi file `.qvault` e `.recdat`. Le costanti crittografiche si trovano in `src/main/crypto/` e l'implementazione della cassaforte in `src/main/vault/`.

---

## 3. Funzionalità principali

### 🔑 Politica rigorosa per la password master

Durante la creazione e la rotazione della password master è obbligatorio soddisfare **tutte e cinque le condizioni** (verificate sia nell'interfaccia utente sia nella validazione backend):

- almeno **12 caratteri** (massimo 512),
- almeno una **lettera minuscola** (a–z),
- almeno una **lettera maiuscola** (A–Z),
- almeno una **cifra** (0–9),
- almeno un **carattere speciale** dall'insieme `?=*!@#$%^&()-_+[]{}|;:,.<>/~`.

La stima dell'entropia (`@zxcvbn-ts/core`) viene mostrata come informazione aggiuntiva e non può sostituire queste regole.

### 🪟 Sblocco rapido (account Windows)

Lo sblocco rapido è **disattivato per impostazione predefinita** e si attiva esplicitamente nelle Impostazioni dopo aver sbloccato la cassaforte. Su Windows il DEK è protetto solo dal tuo account Windows tramite Electron `safeStorage` (DPAPI, ambito utente): QPass **non** richiama Windows Hello né alcuna conferma biometrica, e qualsiasi processo in esecuzione con il tuo account può decifrare la chiave archiviata. Protegge da accessi occasionali (ad es. sguardo indiscreto), non da malware in esecuzione con il tuo account. Su macOS il DEK è archiviato nel Keychain e lo sblocco richiede Touch ID. Lo sblocco rapido è **disattivato in modalità Portable** affinché nessuna chiave rimanga sul computer host.

### 🔌 Modalità Portable USB (`portable.flag`)

La modalità Portable si attiva **prima dell'avvio dell'applicazione** creando una delle seguenti voci **accanto all'eseguibile** (`QPass-…-portable.exe`):

```text
portable.flag      # file vuoto
```

oppure

```text
vault-data\        # cartella
```

Quando la modalità Portable è attiva:

- la cartella `userData` viene reindirizzata in `vault-data` sul supporto USB — sul computer host non restano dati della cassaforte né impostazioni;
- l'archiviazione della chiave per lo sblocco rapido è disabilitata;
- i segreti di backup (PAT GitHub, password WebDAV) restano **solo nella memoria della sessione** e non vengono scritti su disco;
- le impostazioni di Auto-Type e il token del ponte locale vengono salvati nella cartella `vault-data` reindirizzata.

Il rilevamento avviene prima di `app.whenReady()` nel modulo `src/main/portable.ts`.

### ☁️ Backup cloud manuale

QPass **non dispone di sincronizzazione in background**. Il trasferimento avviene esclusivamente quando l'utente fa clic esplicito su *Invia backup*. Viene inviato il file `.qpass` già cifrato; durante il trasferimento il processo main non gestisce dati in chiaro né il DEK.

Destinazioni disponibili:

1. **Cartella locale** — scegliere una cartella locale sincronizzata da un servizio come **Google Drive** o **OneDrive**. I nomi dei file seguono lo schema `qpass-backup-AAAA-MM-GG-HHmm.qpass`; in caso di collisione viene aggiunto il suffisso `-2`, `-3`, ecc.
2. **Repository GitHub privato** — usa un repository **privato** e un **PAT fine-grained limitato a quel singolo repository** con autorizzazione `Contents: read and write` (evita token classici con accesso ampio). Richiede proprietario del repository, nome e percorso del file. Il token viene inviato come `Authorization: Bearer …` all'API GitHub Contents; durante l'aggiornamento di un file esistente ne viene recuperato automaticamente lo SHA. Ogni aggiornamento crea un nuovo commit, quindi le versioni cifrate precedenti della cassaforte restano nella cronologia del repository: dopo la modifica della Master Password considera le versioni precedenti ancora apribili con la vecchia password — usa un nuovo repository o pulisci la cronologia se è importante.
3. **WebDAV** — richiede un **URL `https://`** (`http://` viene rifiutato in validazione e prima dell'invio) e, facoltativamente, nome utente e password per l'autenticazione Basic.

Ripristino da backup: copia/scarica il file `qpass-backup-*.qpass` scelto (o il file configurato) dalla destinazione in una posizione locale sicura, avvia QPass, scegli *Sblocca cassaforte* (seleziona il file `.qpass` esistente) e inserisci la Master Password valida al momento della creazione di quel backup. Conserva una copia della cassaforte attuale prima del ripristino; le istruzioni passo passo per Local, GitHub e WebDAV sono in [`HELP_IT.md`](../HELP_IT.md) sezione 6.

Al di fuori della modalità Portable i segreti sono conservati in un archivio cifrato Electron `safeStorage`. In modalità Portable valgono solo per la sessione corrente. Lo stato dell'ultimo invio e la destinazione sono mostrati nell'interfaccia e i messaggi di errore non contengono mai il token né la password.

### ⌨️ Auto-Type globale

La scorciatoia predefinita è **`Ctrl+Alt+A`** (stile KeePass). È possibile scegliere una delle combinazioni proposte (`Ctrl+Alt+A`, `Ctrl+Shift+L`, `Ctrl+Alt+P`) o inserirne una personalizzata. L'opzione *Premi Invio automaticamente dopo la password* è disattivata per impostazione predefinita. Su Windows la finestra attiva e la voce corrispondente vengono riconosciute in base al titolo della finestra (la corrispondenza per nome host viene usata solo sulle piattaforme che espongono l'URL della scheda del browser). La configurazione viene salvata in `auto-type.json` nella cartella `userData`. Se la cassaforte è bloccata quando premi la scorciatoia, QPass chiede di sbloccarla e poi continua Auto-Type nella stessa finestra (la richiesta è valida per 60 secondi; se la finestra di destinazione non è più attiva o nessuna voce corrisponde, non viene digitato nulla e viene mostrata una notifica).

### 🧩 Estensione del browser

Il codice sorgente dell'estensione si trova nella directory [`browser-extension/`](../browser-extension) (Manifest V3, Chromium: Chrome/Edge/Brave). Va caricata come *unpacked extension* da quella directory. Firefox non è supportato (il ponte accetta solo origini `chrome-extension://`).

Procedura di connessione:

1. Avviare QPass — il ponte locale si avvia con l'applicazione, anche mentre la cassaforte è bloccata. Ascolta solo sull'indirizzo di loopback (`127.0.0.1`) e richiede un token; mentre la cassaforte è bloccata, le richieste valide restituiscono HTTP 423 e il ponte non legge dati della cassaforte.
2. Aprire **Impostazioni → Estensione del browser** e copiare **porta** e **token**. Qui è anche possibile impostare una porta fissa (se occupata, viene usata una porta casuale) e ruotare il token.
3. Nel popup dell'estensione *QPass Bridge* inserire `127.0.0.1`, la porta e il token.

Modello di sicurezza del ponte (`src/main/bridge.ts`):

- ascolta esclusivamente su `127.0.0.1` (porta casuale per impostazione predefinita, porta fissa opzionale) e accetta solo l'intestazione esatta `Host: 127.0.0.1:<port>` (protezione dal DNS rebinding);
- ogni richiesta deve avere l'intestazione `Authorization: Bearer <token>` (token di 32 byte generato da CSPRNG, memorizzato in `userData/bridge-token` con permessi `0600`; il file del token esiste anche con la cassaforte bloccata); il token può essere ruotato nelle Impostazioni e il vecchio token smette subito di funzionare;
- CORS è limitato esclusivamente alle origini `chrome-extension://`;
- è disponibile solo la rotta `POST /match` per ottenere nome utente e password in base al nome host;
- la prima richiesta per un dominio con voci corrispondenti apre una finestra di conferma in QPass (*Consenti una volta / Consenti sempre per questo dominio / Rifiuta*); le approvazioni «sempre» sono salvate in `userData/qpass-bridge-approvals.json` e possono essere revocate nelle Impostazioni; le richieste senza risposta scadono dopo 30 secondi;
- la cassaforte deve essere sbloccata per restituire dati; mentre è bloccata, le richieste valide ricevono 423 e il ponte non legge dati della cassaforte, le conferme in sospeso vengono annullate al blocco della cassaforte, e il ponte non espone la password master né il DEK e non dispone di rotte di scrittura né di enumerazione di tutte le voci.

### 📲 Segreti 2FA TOTP e importazione in blocco

QPass **archivia e importa segreti TOTP** nella cassaforte cifrata per utilizzarli con un autenticatore esterno. **Non genera** codici TOTP e non include un autenticatore integrato. Un segreto archiviato è visibile solo durante la modifica di una voce e non viene mai copiato negli appunti.

- **Singolo codice QR** (nel modulo della voce): scegliere **Carica immagine QR** (`.png`, `.jpg`, `.webp`) oppure **Incolla QR (Ctrl+V)** — ad esempio, catturare il codice QR sullo schermo con `Win+Shift+S` e incollarlo direttamente in QPass; la cattura resta solo negli appunti e non deve essere salvata su disco.
- **Importazione in blocco** (*Impostazioni → Importa account 2FA*): supporta esportazioni di Google Authenticator (codici QR `otpauth-migration://`), **Aegis Authenticator** (`.json` non cifrato), **2FAS** (`.2fas` / `.json`) ed elenchi JSON/TXT di URI `otpauth://totp/...`.
- Tutta la decodifica avviene localmente in memoria — immagini e chiavi segrete non lasciano il computer e non vengono scritte nei log. Le voci HOTP (basate su contatore) non sono supportate e vengono saltate durante l'importazione.

> **Consiglio di sicurezza:** per gli account più critici (email principale, home banking, account amministratore), tieni il secondo fattore separato dalle password — ad esempio in un autenticatore dedicato sul telefono o su una chiave hardware FIDO2/WebAuthn — in modo che una singola cassaforte compromessa o un computer sbloccato non consegni entrambi i fattori contemporaneamente. QPass può archiviare il segreto TOTP nella cassaforte cifrata, ma i codici vengono generati dall'autenticatore esterno.

### 🛡️ Appunti e blocco automatico

- La copia di nome utente o password avvia la cancellazione automatica degli appunti dopo **20 secondi** (predefinito). Gli appunti vengono svuotati solo se contengono ancora il valore copiato — il contenuto estraneo resta intatto. Il blocco della cassaforte cancella anch'esso il valore copiato se è ancora negli appunti. I segreti TOTP non vengono mai copiati negli appunti.
- Il tempo di cancellazione è configurabile tra **10 e 120 secondi**; il pulsante **Svuota appunti** nelle Impostazioni svuota subito gli appunti e annulla il timer.
- Su Windows, QPass contrassegna il valore copiato come escluso dalla cronologia degli appunti (Win+V) e dal caricamento nel cloud, così Win+V non dovrebbe mostrarlo. **Limitazioni:** questo non vale per le voci già salvate in Win+V, non influisce sui gestori di appunti di terze parti e non si applica a macOS/Linux.
- La cassaforte si blocca automaticamente dopo **5 minuti** di inattività. Il blocco in caso di sospensione del sistema o blocco dello schermo è **attivo per impostazione predefinita** e si modifica solo nelle **Impostazioni**.

---

## 4. Compilare dal codice sorgente

### Prerequisiti

- **Node.js 22 LTS o versione successiva** e **npm 10 o versione successiva** (verificato con Node 22.23.4 / npm 10.9.9).
- Windows 10/11 per i target Windows.
- Per MSIX: **Windows 10 SDK** (`makeappx.exe`, `signtool.exe`) e un **certificato di firma del codice** il cui soggetto corrisponda a `publisher: CN=Reconnect Dev` in `electron-builder.yml`. Il certificato non viene mai committato nel repository; va fornito tramite `CSC_LINK` / `CSC_KEY_PASSWORD` oppure `certificateFile` / `certificatePassword`.

### Passaggi

```bash
# 1. Clonare il repository GitHub ufficiale
git clone https://github.com/TeamReconnect/QPass.git
cd QPass

# 2. Installare le dipendenze
npm install

# 3. Controllo dei tipi
npm run typecheck

# 4. Tutti i test (crypto/cassaforte, Auto-Type, importazione TOTP)
npm test

# 5. Compilazione dei processi main, preload e renderer
npm run build

# 6a. Windows Portable .exe
npm run dist:portable

# 6b. Windows NSIS setup.exe
npm run dist:nsis

# 6c. Pacchetto Windows MSIX (richiede SDK e certificato)
npm run dist:msix
```

In alternativa, `npm run dist` compila tutti i target di `electron-builder.yml` in una sola volta. I risultati si trovano nella directory `release/`. I nomi dei file seguono lo schema della configurazione:

- `QPass-1.2.2-portable.exe`
- `QPass-1.2.2-<architettura>.exe` (NSIS)
- `QPass-1.2.2-<architettura>.msix` (MSIX/AppX)

Per avviare l'applicazione non pacchettizzata dal codice sorgente, usare `npm start` (oppure `npm run dev` per la modalità di sviluppo con ricaricamento automatico).

---

## 5. Indice della documentazione

| Documento | Contenuto |
|---|---|
| [`HELP_IT.md`](../HELP_IT.md) | Guida pratica per l'utente: primi passi, consigli 2FA/TOTP sui segreti, scansione QR e importazione in blocco, Auto-Type, estensione del browser, backup e modalità Portable |
| [`SECURITY.md`](../SECURITY.md) | Politica di sicurezza (HR / EN / DE / FR / IT): modello zero-knowledge, crittografia, confini di fiducia, hardening di Electron e segnalazione responsabile delle vulnerabilità |
| [`PRIVACY.md`](../PRIVACY.md) | Informativa sulla privacy: nessuna telemetria, nessun server QPass, tutti i dati della cassaforte restano sul dispositivo |
| [`EULA_IT.md`](../EULA_IT.md) | Termini di licenza: licenza MIT |
| [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) | Elenco completo delle dipendenze di terze parti, versioni e testi delle licenze |
| [`LICENSE`](../LICENSE) | Testo della licenza MIT — Copyright (c) 2026 Reconnect Dev |

---

## 6. Licenza

Codice sorgente: **MIT**, Copyright (c) 2026 Reconnect Dev — vedere [`LICENSE`](../LICENSE).

Dettagli della licenza: [`EULA_IT.md`](../EULA_IT.md).

<div align="center">

**QPass — Autore: Reconnect Dev**

</div>
