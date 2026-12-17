<div align="center">

# 🔐 QPass

**Offline-Post-Quanten-Passwortmanager für Windows**

*Zero-Knowledge · ML-KEM-768 · Argon2id · XChaCha20-Poly1305*

**Version 1.2.2** · **Autor: Reconnect Dev** · Copyright © 2026 Reconnect Dev

[![Version](https://img.shields.io/badge/version-v1.2.2-2563EB?style=for-the-badge&logo=git&logoColor=white)](https://github.com/TeamReconnect/QPass/releases)
[![Lizenz](https://img.shields.io/badge/lizenz-MIT-22C55E?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](../LICENSE)
[![Kryptografie](https://img.shields.io/badge/kryptografie-ML--KEM--768%20%2B%20Argon2id%20%2B%20XChaCha20--Poly1305-7C3AED?style=for-the-badge&logo=letsencrypt&logoColor=white)](#2-hybride-post-quanten-architektur)
[![Sprachen](https://img.shields.io/badge/sprachen-EN%20%7C%20HR%20%7C%20DE%20%7C%20FR%20%7C%20IT-F59E0B?style=for-the-badge&logo=googletranslate&logoColor=white)](#5-dokumentationsindex)
[![Plattform](https://img.shields.io/badge/plattform-Windows-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#4-aus-dem-quellcode-erstellen)

**🌐 Sprachen:**

[🇬🇧 English](../README.md) | 🇭🇷 [Hrvatski](README.hr.md) | 🇩🇪 **Deutsch** | 🇫🇷 [Français](README.fr.md) | 🇮🇹 [Italiano](README.it.md)

</div>

---

QPass ist eine Desktop-Anwendung zur lokalen Speicherung und Verwaltung von Passwörtern, TOTP-Geheimnissen und zugehörigen Einträgen auf Ihrem Gerät. Der Tresor wird auf dem Rechner des Benutzers mit einem hybriden Post-Quanten-Stack verschlüsselt — ML-KEM-768, speicherhartem Argon2id und authentifiziertem XChaCha20-Poly1305 — wobei der `RECDAT`-Dateikopf über zusätzliche authentifizierte Daten (AAD) gebunden wird.

## Inhalt

1. [Open Source & MIT-Lizenz](#1-open-source--mit-lizenz)
2. [Hybride Post-Quanten-Architektur](#2-hybride-post-quanten-architektur)
3. [Hauptfunktionen](#3-hauptfunktionen)
4. [Aus dem Quellcode erstellen](#4-aus-dem-quellcode-erstellen)
5. [Dokumentationsindex](#5-dokumentationsindex)
6. [Lizenz](#6-lizenz)

---

## 1. Open Source & MIT-Lizenz

QPass ist **Open-Source-Software**. Der vollständige Quellcode, die Konfiguration, die Tests und die Dokumentation sind öffentlich im offiziellen GitHub-Repository unter der **MIT-Lizenz** verfügbar — siehe [`LICENSE`](../LICENSE).

Wer QPass nutzen möchte, kann die Anwendung gemäß [Abschnitt 4](#4-aus-dem-quellcode-erstellen) selbst aus dem Quellcode kompilieren. Die Verzeichnisse `release/` und `build/` sind bewusst von der Versionsverwaltung ausgeschlossen (`.gitignore`).

Einzelheiten zur Lizenzierung stehen in [`EULA_DE.md`](../EULA_DE.md), der vollständige Lizenztext in [`LICENSE`](../LICENSE).

---

## 2. Hybride Post-Quanten-Architektur

| Schicht | Mechanismus | Parameter / Hinweis |
|---|---|---|
| Schlüsselableitung aus dem Master-Passwort | **Argon2id** (`hash-wasm`) | Standard: 128 MiB Speicher, 3 Iterationen, Parallelität 1. Zulässiger Bereich: 64–1024 MiB, 2–20 Iterationen, bis zu 16 Threads. |
| Post-Quanten-Schlüsselschutz | **ML-KEM-768** (`@noble/post-quantum`) | Umschließt den DEK; der geheime KEM-Schlüssel wird zusätzlich mit HKDF und Domänentrennung geschützt. |
| Datenverschlüsselung | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-Bit-Schlüssel, 192-Bit-Nonce (24 Byte), 16-Byte-AEAD-Tag. |
| Dateibindung | **`RECDAT`-AAD** | Magische Signatur und Kopfformat fließen in die AAD ein; jede Änderung am Kopf macht die Authentifizierung ungültig. |
| Schlüsselumschließung | **HKDF** | Getrennte Labels für Password-KEK, ML-KEM-Secret-Key-Wrap und hybriden KEK. |
| Schreibvorgänge auf Datenträger | Atomares Schreiben | `tmp → fsync → rename`, mit `.bak`-Kopie; temporäre geheime Puffer werden in `finally`-Blöcken genullt. |

Das Dateiformat ist `.qpass`, mit Lesekompatibilität für ältere `.qvault`- und `.recdat`-Dateien. Die kryptografischen Konstanten liegen in `src/main/crypto/`, die Tresor-Implementierung in `src/main/vault/`.

---

## 3. Hauptfunktionen

### 🔑 Strenge Master-Passwort-Richtlinie

Beim Erstellen und Ändern des Master-Passworts müssen **alle fünf Bedingungen** erfüllt sein (geprüft sowohl in der Benutzeroberfläche als auch in der Backend-Validierung):

- mindestens **12 Zeichen** (höchstens 512),
- mindestens ein **Kleinbuchstabe** (a–z),
- mindestens ein **Großbuchstabe** (A–Z),
- mindestens eine **Ziffer** (0–9),
- mindestens ein **Sonderzeichen** aus der Menge `?=*!@#$%^&()-_+[]{}|;:,.<>/~`.

Die Entropieschätzung (`@zxcvbn-ts/core`) wird als Zusatzinformation angezeigt und kann diese Regeln nicht ersetzen.

### 🪟 Schnellentsperrung (Windows-Konto)

Die Schnellentsperrung ist **standardmäßig deaktiviert** und wird nach dem Entsperren des Tresors ausdrücklich in den Einstellungen aktiviert. Unter Windows wird der DEK nur durch Ihr Windows-Konto über Electron `safeStorage` geschützt (DPAPI, Benutzerbereich): QPass ruft **weder** Windows Hello **noch** eine biometrische Bestätigung auf, und jeder Prozess, der als Ihr Benutzer läuft, kann den gespeicherten Schlüssel entschlüsseln. Das schützt vor beiläufigem Zugriff (z. B. Mitlesen), nicht vor Schadsoftware, die als Ihr Konto läuft. Unter macOS liegt der DEK im Keychain, und die Entsperrung erfordert Touch ID. Im **Portable-Modus ist die Schnellentsperrung deaktiviert**, damit kein Schlüssel auf dem Host-Rechner zurückbleibt.

### 🔌 Portabler USB-Modus (`portable.flag`)

Der Portable-Modus wird **vor dem Start der Anwendung** aktiviert, indem eine der folgenden Einträge **neben der ausführbaren Datei** (`QPass-…-portable.exe`) angelegt wird:

```text
portable.flag      # leere Datei
```

oder

```text
vault-data\        # Ordner
```

Bei aktivem Portable-Modus:

- wird der `userData`-Ordner nach `vault-data` auf dem USB-Datenträger umgeleitet — auf dem Host-Rechner verbleiben weder Tresordaten noch Einstellungen;
- ist die Schlüsselspeicherung der Schnellentsperrung deaktiviert;
- bleiben Backup-Geheimnisse (GitHub-PAT, WebDAV-Passwort) **nur im Sitzungsspeicher** und werden nicht auf die Festplatte geschrieben;
- werden Auto-Type-Einstellungen und das Token der lokalen Bridge im umgeleiteten `vault-data`-Ordner gespeichert.

Die Erkennung erfolgt vor `app.whenReady()` im Modul `src/main/portable.ts`.

### ☁️ Manuelles Cloud-Backup

QPass hat **keine Hintergrundsynchronisierung**. Eine Übertragung erfolgt ausschließlich durch ausdrückliches Klicken auf *Backup senden*. Übertragen wird die bereits verschlüsselte `.qpass`-Datei; der Main-Prozess verarbeitet bei der Übertragung weder Klartextdaten noch den DEK.

Verfügbare Ziele:

1. **Lokaler Ordner** — wählen Sie einen lokal synchronisierten Ordner eines Dienstes wie **Google Drive** oder **OneDrive**. Dateinamen folgen dem Muster `qpass-backup-JJJJ-MM-TT-HHmm.qpass`; bei Kollisionen wird ein Suffix `-2`, `-3` usw. angehängt.
2. **Privates GitHub-Repository** — verwenden Sie ein **privates** Repository und ein **Fine-grained PAT, das auf dieses eine Repository beschränkt ist**, mit der Berechtigung `Contents: read and write` (klassische Tokens mit breitem Zugriff vermeiden). Erfordert Repository-Inhaber, Namen und Dateipfad. Das Token wird als `Authorization: Bearer …` an die GitHub Contents API gesendet; beim Aktualisieren einer vorhandenen Datei wird deren SHA automatisch abgerufen. Jede Aktualisierung erzeugt einen neuen Commit, daher bleiben ältere verschlüsselte Tresorversionen in der Repository-Historie: Nach einer Änderung des Master-Passworts sind ältere Versionen weiterhin mit dem alten Passwort öffnungsfähig — nutzen Sie ein neues Repository oder bereinigen Sie die Historie, wenn das relevant ist.
3. **WebDAV** — erfordert eine **`https://`-URL** (`http://` wird bei der Validierung und vor dem Senden abgelehnt) sowie optional Benutzername und Passwort für Basic-Authentifizierung.

Wiederherstellung aus einem Backup: Kopieren/laden Sie die gewählte `qpass-backup-*.qpass` (oder die konfigurierte Datei) vom Ziel an einen sicheren lokalen Ort, starten Sie QPass, wählen Sie *Tresor entsperren* (bestehende `.qpass`-Datei auswählen) und geben Sie das Master-Passwort ein, das beim Erstellen dieses Backups gültig war. Behalten Sie vor der Wiederherstellung eine Kopie des aktuellen Tresors; Schritt-für-Schritt-Anleitungen für Lokal, GitHub und WebDAV stehen in [`HELP_DE.md`](../HELP_DE.md) Abschnitt 6.

Außerhalb des Portable-Modus werden Geheimnisse in einem verschlüsselten Electron-`safeStorage`-Speicher abgelegt. Im Portable-Modus gelten sie nur für die aktuelle Sitzung. Status des letzten Sendevorgangs und Ziel werden in der Oberfläche angezeigt; Fehlermeldungen enthalten niemals das Token oder das Passwort.

### ⌨️ Globales Auto-Type

Der Standard-Shortcut ist **`Ctrl+Alt+A`** (KeePass-Stil). Sie können eine der angebotenen Kombinationen (`Ctrl+Alt+A`, `Ctrl+Shift+L`, `Ctrl+Alt+P`) wählen oder eine eigene eingeben. Die Option *Nach dem Passwort automatisch Enter drücken* ist standardmäßig deaktiviert. Unter Windows werden aktives Fenster und passender Eintrag anhand des Fenstertitels erkannt (Hostnamen-Abgleich wird nur auf Plattformen verwendet, die die URL des aktiven Browser-Tabs bereitstellen). Die Konfiguration wird in `auto-type.json` im `userData`-Ordner gespeichert. Ist der Tresor beim Drücken des Kurzbefehls gesperrt, fordert QPass zum Entsperren auf und setzt danach Auto-Type im selben Fenster fort (die Anfrage gilt 60 Sekunden; ist das Zielfenster nicht mehr aktiv oder passt kein Eintrag, wird nichts eingegeben und eine Benachrichtigung angezeigt).

### 🧩 Browser-Erweiterung

Der Quellcode der Erweiterung befindet sich im Verzeichnis [`browser-extension/`](../browser-extension) (Manifest V3, Chromium: Chrome/Edge/Brave). Sie wird aus diesem Verzeichnis als *unpacked extension* geladen. Firefox wird nicht unterstützt (die Bridge akzeptiert nur `chrome-extension://`-Ursprünge).

Verbindungsschritte:

1. Starten Sie QPass — die lokale Bridge startet mit der Anwendung, auch solange der Tresor gesperrt ist. Sie lauscht nur auf der Loopback-Adresse (`127.0.0.1`) und verlangt einen Token; solange der Tresor gesperrt ist, antworten gültige Anfragen mit HTTP 423 und die Bridge liest keine Tresordaten.
2. Öffnen Sie **Einstellungen → Browser-Erweiterung** und kopieren Sie **Port** und **Token**. Dort können Sie auch einen festen Port einstellen (ist er belegt, wird ein zufälliger Port verwendet) und den Token rotieren.
3. Geben Sie im Popup der Erweiterung *QPass Bridge* `127.0.0.1`, den Port und das Token ein.

Sicherheitsmodell der Bridge (`src/main/bridge.ts`):

- lauscht ausschließlich auf `127.0.0.1` (standardmäßig zufälliger Port, optional fester Port) und akzeptiert nur den exakten Header `Host: 127.0.0.1:<port>` (Schutz vor DNS-Rebinding);
- jede Anfrage muss den Header `Authorization: Bearer <token>` enthalten (ein 32-Byte-Token aus einem CSPRNG, gespeichert in `userData/bridge-token` mit Rechten `0600`; die Token-Datei existiert auch bei gesperrtem Tresor); der Token kann in den Einstellungen rotiert werden und der alte Token wird sofort ungültig;
- CORS ist ausschließlich auf `chrome-extension://`-Ursprünge beschränkt;
- verfügbar ist nur die Route `POST /match`, um Benutzername und Passwort anhand des Hostnamens abzurufen;
- die erste Anfrage für eine Domain mit passenden Einträgen öffnet einen Bestätigungsdialog in QPass (*Einmal erlauben / Für diese Domain immer erlauben / Ablehnen*); dauerhafte Genehmigungen werden in `userData/qpass-bridge-approvals.json` gespeichert und können in den Einstellungen widerrufen werden; unbeantwortete Anfragen laufen nach 30 Sekunden ab;
- der Tresor muss entsperrt sein, um Daten zu liefern; solange er gesperrt ist, erhalten gültige Anfragen 423 und die Bridge liest keine Tresordaten, ausstehende Bestätigungen werden beim Sperren des Tresors abgebrochen, und die Bridge legt weder das Master-Passwort noch den DEK offen und bietet keine Schreib- oder Aufzählungsrouten für alle Einträge.

### 📲 2FA-TOTP-Geheimnisse & Massenimport

QPass **speichert und importiert TOTP-Geheimnisse** im verschlüsselten Tresor zur Verwendung mit einem externen Authentifikator. Es **erzeugt keine** TOTP-Codes und hat keinen integrierten Authentifikator. Ein gespeichertes Geheimnis wird nur beim Bearbeiten eines Eintrags angezeigt und niemals in die Zwischenablage kopiert.

- **Einzelner QR-Code** (im Eintragsformular): Wählen Sie **QR-Bild laden** (`.png`, `.jpg`, `.webp`) oder **QR einfügen (Ctrl+V)** — erfassen Sie z. B. den QR-Code mit `Win+Shift+S` auf dem Bildschirm und fügen Sie ihn direkt in QPass ein; die Aufnahme bleibt nur in der Zwischenablage und muss nicht auf der Festplatte gespeichert werden.
- **Massenimport** (*Einstellungen → 2FA-Konten importieren*): unterstützt Exporte aus Google Authenticator (`otpauth-migration://`-QR-Codes), **Aegis Authenticator** (unverschlüsselte `.json`), **2FAS** (`.2fas` / `.json`) sowie JSON-/TXT-Listen von `otpauth://totp/...`-URIs.
- Die gesamte Dekodierung erfolgt lokal im Speicher — Bilder und geheime Schlüssel verlassen den Computer nicht und werden nicht in Logs geschrieben. HOTP-Einträge (zählerbasiert) werden nicht unterstützt und beim Import übersprungen.

> **Sicherheitstipp:** Für besonders kritische Konten (primäre E-Mail, Online-Banking, Administratorkonten) sollten Sie den zweiten Faktor getrennt von den Passwörtern aufbewahren — z. B. in einem separaten Authentifikator auf dem Smartphone oder auf einem FIDO2/WebAuthn-Hardwareschlüssel —, damit ein kompromittierter Tresor oder ein entsperrter Computer nicht beide Faktoren auf einmal preisgibt. QPass kann das TOTP-Geheimnis im verschlüsselten Tresor speichern, die Codes erzeugt jedoch der externe Authentifikator.

### 🛡️ Zwischenablage & automatische Sperre

- Das Kopieren von Benutzername oder Passwort startet die automatische Leerung der Zwischenablage nach **20 Sekunden** (Standard). Die Zwischenablage wird nur geleert, wenn sie noch den kopierten Wert enthält — fremde Inhalte bleiben unberührt. Das Sperren des Tresors löscht den kopierten Wert ebenfalls, sofern er noch in der Zwischenablage liegt. TOTP-Geheimnisse werden niemals in die Zwischenablage kopiert.
- Die Leerungszeit ist zwischen **10 und 120 Sekunden** einstellbar; die Schaltfläche **Zwischenablage leeren** in den Einstellungen leert die Zwischenablage sofort und bricht den Timer ab.
- Unter Windows markiert QPass den kopierten Wert als von der Zwischenablageverlaufsliste (Win+V) und vom Cloud-Upload ausgeschlossen, sodass Win+V ihn nicht anzeigen sollte. **Einschränkungen:** Das gilt nicht für bereits in Win+V gespeicherte Einträge, hat keine Auswirkung auf Zwischenablage-Manager von Drittanbietern und gilt nicht für macOS/Linux.
- Der Tresor sperrt sich automatisch nach **5 Minuten** Inaktivität. Das Sperren bei Ruhezustand des Systems oder Bildschirmsperre ist **standardmäßig aktiviert** und lässt sich ausschließlich in den **Einstellungen** ändern.

---

## 4. Aus dem Quellcode erstellen

### Voraussetzungen

- **Node.js 22 LTS oder neuer** und **npm 10 oder neuer** (geprüft mit Node 22.23.4 / npm 10.9.9).
- Windows 10/11 für Windows-Ziele.
- Für MSIX: **Windows 10 SDK** (`makeappx.exe`, `signtool.exe`) und ein **Code-Signing-Zertifikat**, dessen Subject `publisher: CN=Reconnect Dev` in `electron-builder.yml` entspricht. Das Zertifikat wird nie ins Repository eingecheckt; es wird über `CSC_LINK` / `CSC_KEY_PASSWORD` oder `certificateFile` / `certificatePassword` bereitgestellt.

### Schritte

```bash
# 1. Offizielles GitHub-Repository klonen
git clone https://github.com/TeamReconnect/QPass.git
cd QPass

# 2. Abhängigkeiten installieren
npm install

# 3. Typprüfung
npm run typecheck

# 4. Alle Tests (Krypto/Tresor, Auto-Type, TOTP-Import)
npm test

# 5. Main-, Preload- und Renderer-Bundles bauen
npm run build

# 6a. Windows Portable .exe
npm run dist:portable

# 6b. Windows NSIS setup.exe
npm run dist:nsis

# 6c. Windows MSIX-Paket (erfordert SDK und Zertifikat)
npm run dist:msix
```

Alternativ baut `npm run dist` alle Ziele aus `electron-builder.yml` auf einmal. Die Ergebnisse liegen im Verzeichnis `release/`. Die Dateinamen folgen dem Muster aus der Konfiguration:

- `QPass-1.2.2-portable.exe`
- `QPass-1.2.2-<Architektur>.exe` (NSIS)
- `QPass-1.2.2-<Architektur>.msix` (MSIX/AppX)

Um die unverpackte Anwendung aus dem Quellcode zu starten, verwenden Sie `npm start` (oder `npm run dev` für den Entwicklungsmodus mit automatischem Neuladen).

---

## 5. Dokumentationsindex

| Dokument | Inhalt |
|---|---|
| [`HELP_DE.md`](../HELP_DE.md) | Praktischer Benutzerleitfaden: erste Schritte, 2FA/TOTP-Tipps zu Geheimnissen, QR-Scanner und Massenimport, Auto-Type, Browser-Erweiterung, Backup und Portable-Modus |
| [`SECURITY.md`](../SECURITY.md) | Sicherheitsrichtlinie (HR / EN / DE / FR / IT): Zero-Knowledge-Modell, Kryptografie, Vertrauensgrenzen, Electron-Härtung und verantwortungsvolle Meldung von Schwachstellen |
| [`PRIVACY.md`](../PRIVACY.md) | Datenschutzerklärung: keine Telemetrie, keine QPass-Server, alle Tresordaten bleiben auf Ihrem Gerät |
| [`EULA_DE.md`](../EULA_DE.md) | Lizenzbedingungen: MIT-Lizenz |
| [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) | Vollständige Liste der Abhängigkeiten Dritter, Versionen und Lizenztexte |
| [`LICENSE`](../LICENSE) | MIT-Lizenztext — Copyright (c) 2026 Reconnect Dev |

---

## 6. Lizenz

Quellcode: **MIT**, Copyright (c) 2026 Reconnect Dev — siehe [`LICENSE`](../LICENSE).

Lizenzdetails: [`EULA_DE.md`](../EULA_DE.md).

<div align="center">

**QPass — Autor: Reconnect Dev**

</div>
