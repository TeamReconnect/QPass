# QPass — Hilfe und Sicherheitstipps

**QPass v1.2.2** · Autor: Reconnect Dev

Das Dokument [`README.md`](./README.md) enthält Installation und technische Details, [`SECURITY.md`](./SECURITY.md) das Sicherheitsmodell und den Ablauf zur Meldung von Sicherheitslücken (Kroatisch, Englisch, Deutsch, Französisch und Italienisch), und [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) die Liste der Abhängigkeiten und Lizenzen Dritter. Diese Datei bietet praktische Tipps für den täglichen Gebrauch.

---

## 1. Erste Schritte

1. Starten Sie QPass und wählen Sie *Neuer Tresor* sowie einen Dateipfad (z. B. `mein-tresor.qpass`).
2. Legen Sie ein **Master-Passwort** fest, das alle fünf Regeln erfüllt: mindestens 12 Zeichen, Klein- und Großbuchstabe, Ziffer und Sonderzeichen. Das Passwort kann nicht wiederhergestellt werden — merken Sie es sich unbedingt oder bewahren Sie es an einem sicheren Ort außerhalb von QPass auf.
3. Fügen Sie Einträge hinzu (Titel, Benutzername, Passwort, URL, optionaler geheimer TOTP-Schlüssel).
4. Sperren Sie den Tresor manuell oder warten Sie auf die automatische Sperre (standardmäßig nach 5 Minuten Inaktivität sowie beim Sperren des Bildschirms / beim Ruhezustand des Systems).

## 2. Sicherheitstipp: 2FA (TOTP) und wo die Codes aufbewahrt werden sollten

QPass verfügt über einen **integrierten TOTP-Authentifikator**: Die Codes werden aus einem im verschlüsselten Tresor gespeicherten geheimen Schlüssel erzeugt, mit einem Klick kopiert und funktionieren ohne Internetverbindung. Das ist ideal für die **schnelle und praktische tägliche Arbeit am Computer** — Passwort und sechsstelliger Code sind an einem Ort verfügbar, ohne eine separate Anwendung auf dem Smartphone.

Dennoch lohnt es sich, über die Trennung der Faktoren nachzudenken:

- Bei **den kritischsten Konten** — primäre E-Mail-Adresse, Online-Banking, Administratorkonten — halten einige Benutzer **2FA-Codes bewusst getrennt von den Passwörtern** (z. B. in einem separaten Authentifikator auf dem Smartphone, einem Hardware-Sicherheitsschlüssel oder einem anderen Gerät). So liefert derselbe kompromittierte Tresor oder ein entsperrter Computer dem Angreifer nicht beide Faktoren gleichzeitig.
- Bei **anderen, alltäglichen Konten** ist das integrierte TOTP in QPass in der Regel die praktischste Wahl und weiterhin deutlich sicherer als die Verwendung desselben Passworts ohne zweiten Faktor.
- Wenn Sie einen separaten Authentifikator verwenden, können Sie in QPass nur das Passwort belassen und das TOTP-Feld leer lassen — oder, noch besser, für das kritische Konto einen Hardware-Schlüssel (FIDO2/WebAuthn) statt TOTP verwenden, sofern der Dienst dies unterstützt.
- Speichern Sie den geheimen TOTP-Schlüssel **niemals** in einer einfachen Textdatei, E-Mail oder Cloud-Notiz außerhalb des verschlüsselten Tresors.

Ein praktischer Kompromiss: Behalten Sie TOTP in QPass für Konten, die Sie häufig am Computer verwenden, und bewahren Sie für die primäre E-Mail-Adresse und die Bank einen unabhängigen zweiten Faktor auf. Die primäre E-Mail-Adresse ist besonders wichtig, da über sie häufig alle anderen Passwörter zurückgesetzt werden.

> Derselbe Sicherheitstipp wird auch in der Anwendung im Tab **Über** angezeigt (QPass → Über → „Sicherheitstipp — 2FA (TOTP)“).

## 3. Importieren von 2FA-Konten (QR-Scanner und Massenimport)

QPass kann TOTP-QR-Codes direkt aus einem Bild oder aus der Zwischenablage lesen und alle Konten aus Google Authenticator und anderen 2FA-Anwendungen auf einmal importieren. Alles wird lokal im Speicher dekodiert — Bilder und geheime Schlüssel verlassen den Computer nicht und werden nicht in Protokolle geschrieben.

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
- Ein kopiertes Passwort, ein kopierter Benutzername oder TOTP-Code wird nach 20 Sekunden automatisch aus der Zwischenablage gelöscht (in den Einstellungen von 10–120 s einstellbar).
- Der globale Kurzbefehl **`Ctrl+Alt+A`** (in den Einstellungen änderbar) tippt Benutzername → `Tab` → Passwort in das aktive Fenster; das abschließende `Enter` ist optional (*Nach dem Passwort automatisch Enter drücken* in den Einstellungen, standardmäßig aus).
- Prüfen Sie vor dem Tippen, ob der Fokus auf dem richtigen Fenster liegt. Auto-Type prüft vor jedem Zeichen (sowie vor `Tab` und `Enter`), ob das Zielfenster noch aktiv ist (gleiches Fenster und gleicher Prozess); ändert sich der Fokus, wird die Eingabe sofort ohne `Enter` abgebrochen und QPass zeigt eine Benachrichtigung an.
- Auto-Type kann nicht in erhöhte (Administrator-)Fenster tippen — Windows UIPI blockiert dort synthetische Eingaben.
- Zeichen werden als Unicode gesendet, daher funktionieren `č`, `ć`, `š`, `đ`, `ž` in Standard-Textfeldern unabhängig vom Layout; manche Anwendungen, die rohe Tastencodes lesen (Spiele, Remote-Konsolen), können Nicht-US-Layouts und AltGr-Zeichen (`@ { } [ ] \ |`) jedoch falsch interpretieren.
- Antivirus- oder Endpoint-Schutz kann synthetische Tastatureingaben (Auto-Type verwendet `SendInput`) als verdächtig melden; falls die Eingabe blockiert wird, nehmen Sie QPass in die Zulassungsliste auf.
- Wenn ein Quick-Picker mit mehreren Übereinstimmungen erscheint, wählen Sie den richtigen Eintrag aus, bevor das Passwort eingegeben wird.

## 5. Browser-Erweiterung (lokale Bridge)

1. Entsperren Sie den Tresor und kopieren Sie dann unter *Einstellungen → Browser-Erweiterung* **Port** und **Token**.
2. Geben Sie im Popup der Erweiterung *QPass Bridge* `127.0.0.1`, den Port und das Token ein.
3. Die Bridge lauscht nur auf `127.0.0.1`, verlangt ein Bearer-Token und erlaubt nur `chrome-extension://`- / `moz-extension://`-Ursprünge. Das Token ist ein lokales Benutzergeheimnis — geben Sie es nicht weiter und senden Sie es nirgendwohin.

## 6. Backup und Portable-Modus

- Das Backup ist **manuell**: *Einstellungen → Manuelles Cloud-Backup*. Es wird die bereits verschlüsselte `.qpass`-Datei gesendet; QPass betreibt keinen Server und sieht Ihre Daten nicht.
- GitHub-PAT und WebDAV-Passwort werden durch den OS-Mechanismus geschützt gespeichert (`safeStorage`); im Portable-Modus bleiben sie nur im Sitzungsspeicher.
- Portable-Modus: Legen Sie `portable.flag` (oder einen Ordner `vault-data\`) neben die ausführbare Datei. Alles wird auf dem USB-Datenträger gespeichert, und die Biometrie ist deaktiviert, damit kein Schlüssel auf einem fremden Computer zurückbleibt.

## 7. Wenn etwas nicht funktioniert

- Prüfen Sie die Version im Tab *Über* und Abschnitt 7 in `README.md` zum Selbstbau.
- Ein falsches Master-Passwort oder eine geänderte Datei melden dieselbe Nachricht — das ist beabsichtigt, damit nicht verraten wird, welcher der beiden Fälle vorliegt.
- Melden Sie ein Sicherheitsproblem privat gemäß den Anweisungen in [`SECURITY.md`](./SECURITY.md); veröffentlichen Sie kein öffentliches Issue mit Details zur Sicherheitslücke.
