# QPass — Hilfe und Sicherheitstipps

**QPass v1.2.2** · Autor: Reconnect Dev

Das Dokument [`README.md`](./README.md) enthält Installation und technische Details, [`SECURITY.md`](./SECURITY.md) das Sicherheitsmodell und den Ablauf zur Meldung von Sicherheitslücken (Kroatisch, Englisch, Deutsch, Französisch und Italienisch), und [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) die Liste der Abhängigkeiten und Lizenzen Dritter. Diese Datei bietet praktische Tipps für den täglichen Gebrauch.

---

## 1. Erste Schritte

1. Starten Sie QPass und wählen Sie *Neuer Tresor* sowie einen Dateipfad (z. B. `mein-tresor.qpass`).
2. Legen Sie ein **Master-Passwort** fest, das alle fünf Regeln erfüllt: mindestens 12 Zeichen, Klein- und Großbuchstabe, Ziffer und Sonderzeichen. Das Passwort kann nicht wiederhergestellt werden — merken Sie es sich unbedingt oder bewahren Sie es an einem sicheren Ort außerhalb von QPass auf.
3. Fügen Sie Einträge hinzu (Titel, Benutzername, Passwort, URL, optionaler geheimer TOTP-Schlüssel).
4. Sperren Sie den Tresor manuell oder warten Sie auf die automatische Sperre (standardmäßig nach 5 Minuten Inaktivität; das Sperren beim Sperren des Bildschirms / beim Ruhezustand des Systems ist standardmäßig aktiviert und lässt sich ausschließlich in den Einstellungen ändern).

## 2. Sicherheitstipp: 2FA-(TOTP-)Geheimnisse und wo sie aufbewahrt werden sollten

QPass **erzeugt keine** TOTP-Codes und hat **keinen integrierten Authentifikator**. Es kann ein **TOTP-Geheimnis** im verschlüsselten Tresor speichern und importieren, z. B. um es zusammen mit dem Eintrag oder als verschlüsselten Eintrag aufzubewahren; das Geheimnis ist nur beim Bearbeiten des Eintrags sichtbar und wird niemals in die Zwischenablage kopiert. Erzeugen Sie 2FA-Codes mit einer separaten Authentifikator-App auf dem Smartphone oder mit einem Hardware-Sicherheitsschlüssel.

Dennoch lohnt es sich, die Faktoren zu trennen:

- Bei **den kritischsten Konten** — primäre E-Mail-Adresse, Online-Banking, Administratorkonten — halten Sie **2FA-Codes getrennt von den Passwörtern** (z. B. in einem separaten Authentifikator auf dem Smartphone, einem Hardware-Sicherheitsschlüssel oder einem anderen Gerät). So liefert derselbe kompromittierte Tresor oder ein entsperrter Computer dem Angreifer nicht beide Faktoren gleichzeitig.
- QPass kann das TOTP-Geheimnis eines Eintrags aufbewahren, die Codes selbst erzeugt jedoch der externe Authentifikator, nicht QPass.
- Wenn Sie einen separaten Authentifikator verwenden, können Sie in QPass nur das Passwort belassen und das TOTP-Feld leer lassen — oder, noch besser, für das kritische Konto einen Hardware-Schlüssel (FIDO2/WebAuthn) statt TOTP verwenden, sofern der Dienst dies unterstützt.
- Speichern Sie den geheimen TOTP-Schlüssel **niemals** in einer einfachen Textdatei, E-Mail oder Cloud-Notiz außerhalb des verschlüsselten Tresors.

Die primäre E-Mail-Adresse ist besonders wichtig, da über sie häufig alle anderen Passwörter zurückgesetzt werden — halten Sie ihren zweiten Faktor unabhängig vom Tresor.

> Derselbe Sicherheitstipp wird auch in der Anwendung im Tab **Über** angezeigt (auf dem gesperrten Bildschirm unterhalb der Karte auf den Link *Über · Hilfe · EULA* klicken → Über → „Sicherheitstipp — 2FA (TOTP)“).

## 3. Importieren von 2FA-Konten (QR-Scanner und Massenimport)

QPass kann TOTP-QR-Codes direkt aus einem Bild oder aus der Zwischenablage lesen und alle Konten aus Google Authenticator und anderen 2FA-Anwendungen auf einmal importieren. Alles wird lokal im Speicher dekodiert — Bilder und geheime Schlüssel verlassen den Computer nicht und werden nicht in Protokolle geschrieben. Importierte Geheimnisse werden im verschlüsselten Tresor gespeichert; QPass erzeugt daraus keine TOTP-Codes — verwenden Sie einen externen Authentifikator.

### Einzelner QR-Code (im Eintragsformular)

1. Öffnen Sie *Neuer Eintrag* oder *Bearbeiten* bei einem bestehenden Eintrag.
2. Neben dem Feld **TOTP-Geheimnis (Base32)** wählen Sie:
   - **QR-Bild laden** — wählen Sie eine `.png`-, `.jpg`- oder `.webp`-Datei mit einem QR-Code, oder
   - **QR einfügen (Strg+V)** — der schnellste Weg: Drücken Sie `Win+Umschalt+S`, umrahmen Sie den QR-Code mit der Maus auf dem Bildschirm (z. B. in den Einstellungen eines Dienstes), kehren Sie dann zu QPass zurück und drücken Sie `Strg+V` (oder klicken Sie auf die Schaltfläche). Die Aufnahme bleibt nur in der Zwischenablage — sie muss nicht auf dem Datenträger gespeichert werden.
3. Bei einem Standard-`otpauth://totp/...`-QR-Code füllt QPass sofort das TOTP-Geheimnis und, falls diese Felder leer sind, auch Dienstname und Benutzername aus. Prüfen Sie die Daten und klicken Sie auf **Speichern**.
4. Wird ein Google-Authenticator-Gruppen-QR-Code (`otpauth-migration://...`) geladen, öffnet sich ein Fenster für den Massenimport mit der Liste der gefundenen Konten.

### Übertragen von Konten aus Google Authenticator (Massenimport)

1. Öffnen Sie in der Google-Authenticator-App auf dem Smartphone das Menü (⋮) → **Konten übertragen** → **Konten exportieren** → wählen Sie Konten aus → **Weiter** → es wird ein oder mehrere QR-Codes angezeigt (ein QR-Code kann mehrere Konten enthalten).
2. Öffnen Sie in QPass *Einstellungen → 2FA-Konten importieren (Google Authenticator QR / JSON / TXT)*.
3. Wählen Sie **QR-Bild laden** (gespeicherter Screenshot) oder **QR einfügen (Strg+V)** (Screenshot aus `Win+Umschalt+S` ohne Speichern auf dem Datenträger).
4. Prüfen Sie im Fenster **Sammelimport von 2FA-Konten** die Liste (Dienst, Benutzername, TOTP-Geheimnis), wählen Sie die gewünschten Konten per Kontrollkästchen aus und klicken Sie auf **Ausgewählte importieren**. QPass erstellt für jedes ausgewählte Konto einen neuen Eintrag mit dem TOTP-Geheimnis.
5. Wenn Google Authenticator mehrere QR-Codes anzeigt (größere Anzahl von Konten), wiederholen Sie die Schritte 3–4 für jeden QR-Code.

### Weitere unterstützte Exporte (*Einstellungen → 2FA-Konten importieren*)

- **Aegis Authenticator** — unverschlüsselter `.json`-Export (`db.entries`).
- **2FAS** — `.2fas`- oder `.json`-Export (`services`).
- **Text- oder JSON-Datei** mit einer Liste von `otpauth://totp/...`-URIs (z. B. Ente Auth, Bitwarden, KeePassXC) — die Schaltfläche **JSON-/TXT-Datei laden**.
- **QR-Bild** aus anderen 2FA-Anwendungen — die Schaltfläche **QR-Bild laden** oder **QR einfügen (Strg+V)**.

Hinweis: HOTP-Einträge (zählerbasiert statt zeitbasiert) werden nicht unterstützt und beim Import übersprungen. Verschlüsselte Exporte (z. B. Bitwarden mit Passwort) müssen zuvor in eine reine Text-/JSON-Datei entschlüsselt werden.

## 4. Passwörter, Zwischenablage und Auto-Type

- Verwenden Sie den integrierten Passwortgenerator (standardmäßig 24 Zeichen, alle Zeichenklassen); verwenden Sie für jedes Konto ein eigenes Passwort.
- Ein kopiertes Passwort oder ein kopierter Benutzername wird nach 20 Sekunden automatisch aus der Zwischenablage gelöscht (in den Einstellungen von 10–120 s einstellbar). Die Zwischenablage wird nur geleert, wenn sie noch den kopierten Wert enthält (fremde Inhalte bleiben unberührt); das Sperren des Tresors löscht den kopierten Wert ebenfalls, sofern er noch in der Zwischenablage liegt. TOTP-Geheimnisse werden niemals in die Zwischenablage kopiert.
- Die Schaltfläche **Zwischenablage leeren** in den Einstellungen leert die Zwischenablage sofort und bricht den Timer ab.
- Unter Windows wird ein kopierter Wert von der Zwischenablageverlaufsliste (Win+V) und vom Cloud-Upload ausgeschlossen. Das gilt nicht für bereits in Win+V gespeicherte Einträge, hat keine Auswirkung auf Zwischenablage-Manager von Drittanbietern und gilt nicht für macOS/Linux.
- Der globale Kurzbefehl **`Ctrl+Alt+A`** (in den Einstellungen änderbar) tippt Benutzername → `Tab` → Passwort in das aktive Fenster; das abschließende `Enter` ist optional (*Nach dem Passwort automatisch Enter drücken* in den Einstellungen, standardmäßig aus).
- Ist der Tresor beim Drücken des Kurzbefehls gesperrt, merkt sich QPass das Zielfenster und zeigt den Entsperrbildschirm an; nach dem Entsperren minimiert sich QPass und setzt Auto-Type im selben Fenster fort — jedoch nur, wenn die Anfrage nicht älter als 60 Sekunden ist und das Zielfenster (gleiches Fenster und gleicher Prozess) noch aktiv ist. Ein erneutes Drücken des Kurzbefehls ersetzt die ausstehende Anfrage; das Sperren des Tresors oder das Beenden von QPass bricht sie ab.
- Ist das aktive Fenster nicht das Zielfenster (z. B. ist noch QPass aktiv) oder passt kein Eintrag zum Fenster, tippt Auto-Type nichts und QPass zeigt eine Benachrichtigung an.
- Prüfen Sie vor dem Tippen, ob der Fokus auf dem richtigen Fenster liegt. Auto-Type prüft vor jedem Zeichen (sowie vor `Tab` und `Enter`), ob das Zielfenster noch aktiv ist (gleiches Fenster und gleicher Prozess); ändert sich der Fokus, wird die Eingabe sofort ohne `Enter` abgebrochen und QPass zeigt eine Benachrichtigung an.
- Auto-Type kann nicht in erhöhte (Administrator-)Fenster tippen — Windows UIPI blockiert dort synthetische Eingaben.
- Zeichen werden als Unicode gesendet, daher funktionieren `č`, `ć`, `š`, `đ`, `ž` in Standard-Textfeldern unabhängig vom Layout; manche Anwendungen, die rohe Tastencodes lesen (Spiele, Remote-Konsolen), können Nicht-US-Layouts und AltGr-Zeichen (`@ { } [ ] \ |`) jedoch falsch interpretieren.
- Antivirus- oder Endpoint-Schutz kann synthetische Tastatureingaben (Auto-Type verwendet `SendInput`) als verdächtig melden; falls die Eingabe blockiert wird, nehmen Sie QPass in die Zulassungsliste auf.
- Wenn ein Quick-Picker mit mehreren Übereinstimmungen erscheint, wählen Sie den richtigen Eintrag aus, bevor das Passwort eingegeben wird.

## 5. Browser-Erweiterung (lokale Bridge)

1. Starten Sie QPass (die Bridge startet mit der Anwendung, auch solange der Tresor gesperrt ist). Solange der Tresor gesperrt ist, antworten gültige Anfragen mit HTTP 423 und die Bridge liest keine Tresordaten; entsperren Sie den Tresor, um Einträge zu erhalten.
2. Kopieren Sie unter *Einstellungen → Browser-Erweiterung* **Port** und **Token**; dort können Sie auch einen festen Port einstellen (leer = zufällig; ist er belegt, wird ein zufälliger Port verwendet) und den **Token rotieren** (der alte Token wird sofort ungültig).
3. Geben Sie im Popup der Erweiterung *QPass Bridge* `127.0.0.1`, den Port und das Token ein. Die Erweiterung funktioniert in Chromium-Browsern (Chrome/Edge/Brave); Firefox wird nicht unterstützt.
4. Die Bridge lauscht nur auf der Loopback-Adresse (`127.0.0.1`), akzeptiert nur den exakten Header `Host: 127.0.0.1:<port>`, verlangt ein Bearer-Token und erlaubt nur `chrome-extension://`-Ursprünge. Ausstehende Bestätigungen werden beim Sperren des Tresors abgebrochen, und die Token-Datei (`userData/bridge-token`) existiert auch bei gesperrtem Tresor. Das Token ist ein lokales Benutzergeheimnis — geben Sie es nicht weiter und senden Sie es nirgendwohin.
5. Beim ersten Abruf einer Domain mit passenden Einträgen zeigt QPass einen Bestätigungsdialog (*Einmal erlauben / Für diese Domain immer erlauben / Ablehnen*). Unbeantwortete Anfragen laufen nach 30 Sekunden ab. Dauerhaft erlaubte Domains werden in `userData/qpass-bridge-approvals.json` gespeichert und können unter *Einstellungen → Browser-Erweiterung* widerrufen werden.

## 6. Backup und Portable-Modus

- Das Backup ist **manuell**: *Einstellungen → Manuelles Cloud-Backup*. Es wird die bereits verschlüsselte `.qpass`-Datei gesendet; QPass betreibt keinen Server und sieht Ihre Daten nicht.
- **GitHub:** Verwenden Sie ein **privates** Repository und ein **Fine-grained PAT, das auf dieses eine Repository beschränkt ist** (`Contents: read and write`). Jedes Backup aktualisiert dieselbe Datei und erzeugt einen neuen Commit, daher bleiben ältere verschlüsselte Versionen in der Repository-Historie — nach einer Änderung des Master-Passworts sind alte Versionen weiterhin mit dem alten Passwort öffnungsfähig; nutzen Sie bei Bedarf ein neues Repository oder bereinigen Sie die Historie.
- **WebDAV:** nur **`https://`**-URLs werden akzeptiert; `http://` wird abgelehnt, weil die Basic-Authentifizierung das Passwort im Klartext senden würde.
- GitHub-PAT und WebDAV-Passwort werden durch den OS-Mechanismus geschützt gespeichert (`safeStorage`); im Portable-Modus bleiben sie nur im Sitzungsspeicher.
- Portable-Modus: Legen Sie `portable.flag` (oder einen Ordner `vault-data\`) neben die ausführbare Datei. Alles wird auf dem USB-Datenträger gespeichert, und die Schnellentsperrung ist deaktiviert, damit kein Schlüssel auf einem fremden Computer zurückbleibt.

### Wiederherstellung aus einem Backup

Kopieren Sie vor der Wiederherstellung die aktuelle Tresordatei an einen sicheren Ort. Dann:

1. **Lokaler Ordner:** Kopieren Sie die gewünschte Datei `qpass-backup-JJJJ-MM-TT-HHmm.qpass` aus dem Backup-Ordner an einen sicheren lokalen Ort (z. B. einen neuen Ordner). Überspringen Sie das Kopieren, wenn Sie sie direkt am Ort öffnen möchten.
2. **GitHub:** Öffnen Sie das private Repository, gehen Sie zum konfigurierten Dateipfad, öffnen Sie die Datei und verwenden Sie *Download raw file* (oder *Raw* → Speichern unter), um die `.qpass`-Datei lokal zu speichern. Für eine ältere Version öffnen Sie *History* der Datei, wählen den gewünschten Commit und laden die Datei von dort herunter.
3. **WebDAV:** Laden Sie die Datei mit Ihrem WebDAV-Client oder Browser von der konfigurierten WebDAV-URL herunter und speichern Sie sie lokal.
4. Starten Sie QPass, wählen Sie auf dem Sperrbildschirm **Tresor entsperren** (*Bestehende .qpass-Datei auswählen*), wählen Sie die wiederhergestellte `.qpass`-Datei und geben Sie das **Master-Passwort ein, das beim Erstellen dieses Backups gültig war**.
5. Prüfen Sie, ob die Einträge vorhanden sind. Wenn Sie an einen anderen Pfad wiederhergestellt haben, erstellen Sie optional sofort ein neues Backup des wiederhergestellten Tresors (alte Backup-Dateien bleiben durch das alte Passwort geschützt).

## 7. Wenn etwas nicht funktioniert

- Prüfen Sie die Version im Tab *Über* (auf dem gesperrten Bildschirm der Link *Über · Hilfe · EULA*) und Abschnitt 7 in `README.md` zum Selbstbau.
- Ein falsches Master-Passwort oder eine geänderte Datei melden dieselbe Nachricht — das ist beabsichtigt, damit nicht verraten wird, welcher der beiden Fälle vorliegt.
- Melden Sie ein Sicherheitsproblem privat gemäß den Anweisungen in [`SECURITY.md`](./SECURITY.md); veröffentlichen Sie kein öffentliches Issue mit Details zur Sicherheitslücke.
