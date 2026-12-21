# QPass — Help and Security Tips

**QPass v1.2.2** · Author: Reconnect Dev

The [`README.md`](./README.md) document contains installation and technical details, [`SECURITY.md`](./SECURITY.md) (English; Croatian in [`SECURITY_HR.md`](./SECURITY_HR.md)) the security model and vulnerability disclosure process, and [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) the list of third-party dependencies and licenses. This file provides practical tips for everyday use.

---

## 1. First steps

Download QPass from the [GitHub Releases](https://github.com/TeamReconnect/QPass/releases) page (see `README.md` Section 4 for install options and requirements). Every release includes `SHA256SUMS.txt`; before the first start, verify the downloaded file in PowerShell (in the download folder):

```powershell
Get-FileHash -Algorithm SHA256 .\QPass-1.2.2-x64.exe
Get-Content .\SHA256SUMS.txt
```

Compare the `Hash` value with the line for the same file name in `SHA256SUMS.txt`. The checksum protects against a corrupted or incomplete download, but it does not prove authenticity while the binaries are not code-signed (the checksum file is published in the same release and is not signed either). Because the binaries are unsigned, Windows SmartScreen may warn you when starting QPass; see Section 7.

1. Launch QPass and choose *New vault* and a file path (e.g. `my-vault.qpass`).
2. Set a **Master password** that satisfies all five rules: at least 12 characters, a lowercase and an uppercase letter, a digit and a special character. You cannot recover the password — be sure to remember it or store it in a safe place outside QPass.
3. Add entries (title, username, password, URL, optional TOTP secret key).
4. Lock the vault manually or wait for automatic locking (default 5 minutes of inactivity; locking on screen lock / system sleep is enabled by default and can be changed only in Settings).

## 2. Security tip: 2FA (TOTP) secrets and where to keep them

QPass does **not** generate TOTP codes and has **no built-in authenticator**. It can store and import a **TOTP secret** in the encrypted vault, for example to keep it together with the entry or as an encrypted record; the secret is visible only when editing the entry and is never copied to the clipboard. Generate 2FA codes with a dedicated authenticator application on your phone or with a hardware security key.

It is still worth separating the factors:

- For **the most critical accounts** — primary email, online banking, administrator accounts — keep **2FA codes separate from passwords** (e.g. in a dedicated authenticator on a phone, a hardware security key or another device). This way the same compromised vault or unlocked computer does not give an attacker both factors at once.
- QPass can hold the TOTP secret of an entry, but the codes themselves are generated in the external authenticator, not in QPass.
- If you use a separate authenticator, you can leave the password in QPass and leave the TOTP field empty — or, even better, use a hardware key (FIDO2/WebAuthn) for the critical account instead of TOTP, if the service supports it.
- **Never** store a TOTP secret key in a plain text file, email or cloud note outside the encrypted vault.

Primary email is especially important because all other passwords are often reset through it — keep its second factor independent from the vault.

> The same security tip is also shown in the application, under the **About** tab (on the locked screen click the *About · Help · EULA* link below the card → About → "Security tip — 2FA (TOTP)").

## 3. Importing 2FA accounts (QR scanner and bulk import)

QPass can read TOTP QR codes directly from an image or from the clipboard and import all accounts from Google Authenticator and other 2FA applications at once. Everything is decoded locally in memory — images and secret keys never leave the computer and are never written to logs. Imported secrets are stored in the encrypted vault; QPass does not generate TOTP codes from them — use an external authenticator.

### Single QR code (in the entry form)

1. Open *New entry* or *Edit* on an existing entry.
2. Next to the **TOTP secret (Base32)** field, choose:
   - **Load QR image** — select a `.png`, `.jpg` or `.webp` file containing a QR code, or
   - **Paste QR (Ctrl+V)** — the fastest way: press `Win+Shift+S`, select the QR code on screen with the mouse (e.g. in a service's settings), then return to QPass and press `Ctrl+V` (or click the button). The image does not need to be saved by QPass. **Warning:** Snipping Tool may automatically save screenshots (by default to `Pictures\Screenshots`) depending on its settings, and Windows clipboard history (Win+V) may keep a copy of the image. Turn off *Automatically save my changes* in Snipping Tool settings and clear or disable clipboard history (Settings → System → Clipboard) if you want to reduce these traces; delete any saved screenshot after use.
3. For a standard `otpauth://totp/...` QR code, QPass immediately fills in the TOTP secret and, if those fields are empty, the service name and username. Verify the data and click **Save**.
4. If a Google Authenticator group QR (`otpauth-migration://...`) is loaded, a bulk import window opens with a list of the accounts found.

### Transferring accounts from Google Authenticator (bulk import)

1. In the Google Authenticator app on your phone, open the menu (⋮) → **Transfer accounts** → **Export accounts** → select accounts → **Next** → one or more QR codes will be displayed (a single QR code can contain multiple accounts).
2. In QPass, open *Settings → Import 2FA accounts (Google Authenticator QR / JSON / TXT)*.
3. Choose **Load QR image** (a saved screenshot) or **Paste QR (Ctrl+V)** (a screenshot from `Win+Shift+S` without saving it from QPass — see the Snipping Tool auto-save warning above).
4. In the **Bulk 2FA account import** window, review the list (service, username, TOTP secret), select the accounts you want to import with the checkboxes and click **Import selected**. QPass creates a new entry with the TOTP secret for each selected account.
5. If Google Authenticator displays multiple QR codes (a larger number of accounts), repeat steps 3–4 for each QR code.

### Other supported exports (*Settings → Import 2FA accounts*)

- **Aegis Authenticator** — unencrypted `.json` export (`db.entries`).
- **2FAS** — `.2fas` or `.json` export (`services`).
- **Text or JSON file** with a list of `otpauth://totp/...` URIs (e.g. Ente Auth, Bitwarden, KeePassXC) — the **Load JSON / TXT file** button.
- **QR image** from other 2FA applications — the **Load QR image** or **Paste QR (Ctrl+V)** button.

Note: HOTP records (counter-based rather than time-based) are not supported and are skipped during import. Encrypted exports (e.g. Bitwarden with a password) must first be decrypted into a plain text/JSON file.

### What is stored and what to do after import

- **Only the Base32 TOTP secret is stored** with the entry. The importer parses the algorithm (SHA1/SHA256/SHA512), digit count (6–8) and period (1–300 s) and shows them in the import preview, but these parameters are **not saved**; QPass does not generate TOTP codes, so your external authenticator uses its own settings.
- Import files and screenshots are unencrypted copies of your TOTP secrets. **After import:**
  1. Delete the export files (`.json`, `.2fas`, `.txt`) and every saved QR screenshot; empty the Recycle Bin afterwards.
  2. Clear the clipboard and Windows clipboard history (Win+V → Clear all, or Settings → System → Clipboard → Clear), because the QR image or secret text may still be there.
  3. Turn off automatic screenshot saving in Snipping Tool (Settings → *Automatically save my changes*) if you used `Win+Shift+S`.
  4. Verify a few imported accounts in your external authenticator and remove the export from any temporary folder or cloud-synced folder.

## 4. Passwords, clipboard and Auto-Type

- Use the built-in password generator (default 24 characters, all character classes); use a separate password for each account.
- A copied password or username is automatically cleared from the clipboard after 20 seconds (adjustable from 10–120 s in Settings). The clipboard is cleared only if it still holds the copied value (foreign content is left untouched); locking the vault also clears the copied value if it is still in the clipboard. TOTP secrets are never copied to the clipboard.
- The **Clear clipboard** button in Settings clears the clipboard immediately and cancels the timer.
- On Windows, a copied value is excluded from clipboard history (Win+V) and cloud clipboard upload. If writing those exclusion formats fails, QPass falls back to a plain-text clipboard write so the copy is never lost; in that case the exclusion is not applied. This does not cover entries already saved in Win+V and does not affect third-party clipboard managers.
- The global shortcut **`Ctrl+Alt+A`** (changeable in Settings, or on the lock screen under *Application settings* — the change takes effect immediately without restart) types the username → `Tab` → password into the active window; the final `Enter` is optional (*Press Enter automatically after password* in Settings, off by default).
- If the vault is locked when you press the shortcut, QPass remembers the target window and shows the unlock screen; after you unlock it, QPass hides itself to the tray (it does not lock the vault) and continues Auto-Type in the same window, but only if the request is no older than 60 seconds and the target window (same window and process) is still active. A new shortcut press replaces the pending request; locking the vault or exiting QPass cancels it.
- If the active window is not the target window (for example QPass is still active), or no entry matches the window, Auto-Type types nothing; if the focus did not return to the target window after unlocking, QPass returns to the foreground and shows a notification.
- Before typing, make sure the focus is on the right window. Auto-Type checks before every character (and before `Tab`/`Enter`) that the target window is still active (same window and process); if the focus changes, typing stops immediately without pressing `Enter`, and QPass shows a notification.
- Auto-Type matches the active window by its title: a case-insensitive substring match in both directions against the entry title, or the hostname of the entry URL if it appears in the window title (the browser tab URL hostname is used only when the platform exposes it; the process name is not used). If several entries match, a Quick-Picker is shown.
- Auto-Type cannot type into elevated (administrator) windows — Windows UIPI blocks synthetic input there.
- Characters are sent as Unicode, so `č`, `ć`, `š`, `đ`, `ž` work regardless of layout in standard text fields; however some applications that read raw key codes (games, remote consoles) may misinterpret non-US layouts and AltGr characters (`@ { } [ ] \ |`).
- Antivirus or endpoint protection may flag synthetic keystroke injection (Auto-Type uses `SendInput`) as suspicious; if typing is blocked, add QPass to the allow list.
- If a Quick-Picker with multiple matches appears, select the correct entry before the password is typed.

## 5. Browser extension (local bridge)

1. Start QPass — the bridge starts with the app, even while the vault is locked. While the vault is locked, valid requests return HTTP 423 and the bridge does not read vault data; unlock the vault to return entries.
2. In *Settings → Browser extension* copy the **port** and **token**; there you can also set a fixed port (empty = random; if busy, a random port is used) and **rotate the token** (the old token stops working immediately).
3. In the *QPass Bridge* extension popup, enter `127.0.0.1`, the port and the token. The extension works in Chromium browsers (Chrome/Edge/Brave); Firefox is not supported.
4. The bridge listens only on the loopback address (`127.0.0.1`), accepts only the exact `Host: 127.0.0.1:<port>` header, requires a Bearer token and allows only `chrome-extension://` origins. Pending confirmations are cancelled when the vault locks, and the token file (`userData/bridge-token`) exists even while the vault is locked. The token is a local user secret — do not share it or send it anywhere.
5. The first time a domain with matching entries is queried, QPass shows a confirmation dialog (*Allow once / Always allow for this domain / Deny*). Unanswered requests expire after 30 seconds. Domains you allowed permanently are stored in `userData/qpass-bridge-approvals.json` and can be revoked in *Settings → Browser extension*.

## 6. Backup and Portable mode

- Backup is **manual**: *Settings → Manual Cloud Backup*. The already-encrypted `.qpass` file is sent; QPass has no server and does not see your data.
- **GitHub:** use a **private** repository and a **fine-grained PAT scoped to that single repository** (`Contents: read and write`). Every backup updates the same file and creates a new commit, so older encrypted versions remain in the repository history — after changing the Master password, assume old versions can still be opened with the old password; use a fresh repository or clean the history if needed.
- **WebDAV:** only **`https://`** URLs are accepted; `http://` is rejected because Basic authentication would send the password in clear text.
- The GitHub PAT and WebDAV password are stored protected by the OS mechanism (`safeStorage`); in Portable mode they remain only in session memory.
- Portable mode: place `portable.flag` (or a `vault-data\` folder) next to the executable. Vault data and settings are stored on the USB medium, and quick unlock is disabled so that no key is left on someone else's computer. Portable mode minimizes traces on the host computer but cannot eliminate them: Windows may still keep Prefetch entries, Recent items/jump lists, crash dumps or clipboard history.

### Restoring from a backup

Before restoring, copy the current vault file to a safe place. Then:

1. **Local folder:** copy the desired `qpass-backup-YYYY-MM-DD-HHmm.qpass` file from the backup folder to a safe local location (e.g. a new folder). Skip this copy if you want to open it in place.
2. **GitHub:** open the private repository, go to the configured file path, open the file and use *Download raw file* (or *Raw* → save as) to save the `.qpass` file locally. To restore an older version, open the file's *History*, pick the desired commit and download the file from there.
3. **WebDAV:** download the file from the configured WebDAV URL with your WebDAV client or browser and save it locally.
4. Start QPass, on the lock screen choose **Unlock vault** (*Pick an existing .qpass file*), select the restored `.qpass` file and enter the **Master password that was valid when that backup was created**.
5. Verify that the entries are present. If you restored to a different path, optionally create a new backup from the restored vault (old backups remain protected by the old password).

## 7. If something does not work

- Check the version under the *About* tab (on the locked screen click the *About · Help · EULA* link), Section 4 of `README.md` for installation and download verification, and Section 5 of `README.md` for building from source.
- **Only `.qpass` vault files are accepted:** a file with any other extension (for example an old vault file) shows the message "Format više nije podržan; preimenuj datoteku u .qpass ako je ovo QPass sef". If the file is a QPass vault, rename it to `.qpass` and open it again.
- **Forgotten Master password:** there is no recovery, backdoor or password reset — without the password QPass cannot decrypt the vault. If you have a backup (local folder, GitHub or WebDAV), restore it as described in Section 6 and use the Master password that was valid when that backup was created. Without a backup the data cannot be recovered.
- **Corrupted vault / `.bak` file:** QPass writes atomically (`tmp → fsync → rename`) and, before replacing an existing vault file, copies it to `<vault>.qpass.bak` (created on every save after the first one). QPass never reads or restores the `.bak` file automatically. To attempt a manual recovery, close QPass, copy `<vault>.qpass.bak` to a new file (e.g. `recovered.qpass`) and try to unlock it with the Master password valid when that backup was saved. Leave the original file and `.bak` untouched until you confirm the recovered copy works.
- **Wrong password vs. modified file:** both produce the same error message — this is intentional, so that it is not revealed which of the two is wrong. Check Caps Lock and keyboard layout; if the file was edited, copied or synced, compare it with a known-good backup.
- **Browser extension cannot connect:** QPass must be running (the bridge starts with the app, even while the vault is locked, but returns HTTP 423 while locked). In *Settings → Browser extension*, copy the current **port** and **token** and enter `127.0.0.1` with those values in the extension; after rotating the token or changing the port, re-enter them. Firefox is not supported. If a fixed port is busy, QPass falls back to a random port — use the port shown in Settings. The first request for a domain with matching entries requires confirmation in the QPass window (30 seconds); denied or unanswered requests return no entries.
- **Auto-Type does not type anything:** make sure the target window is active and not elevated (Windows UIPI blocks synthetic input into administrator windows); the window title must match an entry, or choose the right entry in the Quick-Picker when several entries match. Check the shortcut in Settings or on the lock screen (*Application settings* → Auto-Type shortcut; `Ctrl+Alt+A` by default) — another application may already use it; the status there shows whether the shortcut is active or taken. If the saved shortcut is taken when QPass starts, QPass shows the notification "Prečac je zauzet drugom aplikacijom" (the shortcut is in use by another application); pick a different combination. The shortcut must contain at least one modifier (Ctrl, Alt, Shift) and cannot be `Ctrl+Alt+Delete`. If the vault was locked, the request is valid for 60 seconds and resumes only if the same target window is still active after unlock. Antivirus or endpoint protection may block `SendInput`; add QPass to the allow list. Some applications that read raw key codes may mistype non-US layout or AltGr characters.
- **SmartScreen or antivirus warning:** release binaries are currently not code-signed, so Windows Defender SmartScreen may show "Windows protected your PC"; choose *More info → Run anyway* only after verifying `SHA256SUMS.txt` (Section 1) and that the file came from the official release. The SHA-256 checksum detects corrupted downloads but does not prove authenticity while the binaries are unsigned. Antivirus false positives may be caused by Auto-Type's synthetic keyboard input.
- Report a security issue privately according to the instructions in [`SECURITY.md`](./SECURITY.md) (English) or [`SECURITY_HR.md`](./SECURITY_HR.md) (Croatian); do not publish a public issue with vulnerability details.

## 8. Window, tray and application settings

- Minimizing the window (`-`) hides it to the tray (the window is removed from the taskbar). Clicking or double-clicking the tray icon restores the window to the foreground and focuses it. Pressing the Auto-Type shortcut while the vault is locked also brings QPass to the foreground for unlock; while the vault is unlocked, the shortcut runs Auto-Type in the active window instead.
- Closing (`X`) closes the application by default. The option **Closing (X) hides to tray** (*Application settings* on the lock screen) is off by default; when enabled, `X` hides the window to the tray instead of exiting. The tray menu (*Open QPass*, *Lock vault*, *Exit*) stays available.
- **Escape** hides the window to the tray only when no dialog (modal), entry editor or active text input is open; otherwise Escape behaves as before.
- **Lock vault when hiding to tray** is on by default. It applies only to user-initiated hiding (minimize, Escape, and `X` when set to hide to tray), never to the automatic hiding during Auto-Type resume. Hiding an already hidden window does not lock the vault a second time.
- The lock screen has a collapsible **Application settings** section with the language, the Auto-Type shortcut and the two tray options. These settings are stored outside the vault (`userData/app-settings.json` and `userData/auto-type.json`; in Portable mode inside `vault-data` on the USB drive) and are available while the vault is locked. The vault security settings (auto-lock, clipboard clearing, lock on system sleep/screen lock) stay inside the encrypted vault and are available only in Settings of the unlocked vault.
- The Auto-Type shortcut must include at least one modifier (Ctrl, Alt, Shift); `Ctrl+Alt+Delete` is not allowed. A new shortcut is verified when applied (without restart); if another application already uses it, the previous shortcut stays active and a clear message is shown. If the saved shortcut is already taken when QPass starts, QPass shows the notification "Prečac je zauzet drugom aplikacijom" (the shortcut is in use by another application) and the status is shown in the settings.
