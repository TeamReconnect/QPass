# QPass — Help and Security Tips

**QPass v1.2.2** · Author: Reconnect Dev

The [`README.md`](./README.md) document contains installation and technical details, [`SECURITY.md`](./SECURITY.md) the security model and vulnerability disclosure process (Croatian, English, German, French and Italian), and [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) the list of third-party dependencies and licenses. This file provides practical tips for everyday use.

---

## 1. First steps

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
   - **Paste QR (Ctrl+V)** — the fastest way: press `Win+Shift+S`, select the QR code on screen with the mouse (e.g. in a service's settings), then return to QPass and press `Ctrl+V` (or click the button). The capture stays only in the clipboard — there is no need to save it to disk.
3. For a standard `otpauth://totp/...` QR code, QPass immediately fills in the TOTP secret and, if those fields are empty, the service name and username. Verify the data and click **Save**.
4. If a Google Authenticator group QR (`otpauth-migration://...`) is loaded, a bulk import window opens with a list of the accounts found.

### Transferring accounts from Google Authenticator (bulk import)

1. In the Google Authenticator app on your phone, open the menu (⋮) → **Transfer accounts** → **Export accounts** → select accounts → **Next** → one or more QR codes will be displayed (a single QR code can contain multiple accounts).
2. In QPass, open *Settings → Import 2FA accounts (Google Authenticator QR / JSON / TXT)*.
3. Choose **Load QR image** (a saved screenshot) or **Paste QR (Ctrl+V)** (a screenshot from `Win+Shift+S` without saving to disk).
4. In the **Bulk 2FA account import** window, review the list (service, username, TOTP secret), select the accounts you want to import with the checkboxes and click **Import selected**. QPass creates a new entry with the TOTP secret for each selected account.
5. If Google Authenticator displays multiple QR codes (a larger number of accounts), repeat steps 3–4 for each QR code.

### Other supported exports (*Settings → Import 2FA accounts*)

- **Aegis Authenticator** — unencrypted `.json` export (`db.entries`).
- **2FAS** — `.2fas` or `.json` export (`services`).
- **Text or JSON file** with a list of `otpauth://totp/...` URIs (e.g. Ente Auth, Bitwarden, KeePassXC) — the **Load JSON / TXT file** button.
- **QR image** from other 2FA applications — the **Load QR image** or **Paste QR (Ctrl+V)** button.

Note: HOTP records (counter-based rather than time-based) are not supported and are skipped during import. Encrypted exports (e.g. Bitwarden with a password) must first be decrypted into a plain text/JSON file.

## 4. Passwords, clipboard and Auto-Type

- Use the built-in password generator (default 24 characters, all character classes); use a separate password for each account.
- A copied password or username is automatically cleared from the clipboard after 20 seconds (adjustable from 10–120 s in Settings). The clipboard is cleared only if it still holds the copied value (foreign content is left untouched); locking the vault also clears the copied value if it is still in the clipboard. TOTP secrets are never copied to the clipboard.
- The **Clear clipboard** button in Settings clears the clipboard immediately and cancels the timer.
- On Windows, a copied value is excluded from clipboard history (Win+V) and cloud clipboard upload. This does not cover entries already saved in Win+V, does not affect third-party clipboard managers, and does not apply to macOS/Linux.
- The global shortcut **`Ctrl+Alt+A`** (changeable in Settings) types the username → `Tab` → password into the active window; the final `Enter` is optional (*Press Enter automatically after password* in Settings, off by default).
- If the vault is locked when you press the shortcut, QPass remembers the target window and shows the unlock screen; after you unlock it, QPass minimizes itself and continues Auto-Type in the same window, but only if the request is no older than 60 seconds and the target window (same window and process) is still active. A new shortcut press replaces the pending request; locking the vault or exiting QPass cancels it.
- If the active window is not the target window (for example QPass is still active), or no entry matches the window, Auto-Type types nothing and QPass shows a notification.
- Before typing, make sure the focus is on the right window. Auto-Type checks before every character (and before `Tab`/`Enter`) that the target window is still active (same window and process); if the focus changes, typing stops immediately without pressing `Enter`, and QPass shows a notification.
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
- Portable mode: place `portable.flag` (or a `vault-data\` folder) next to the executable. Everything is stored on the USB medium, and quick unlock is disabled so that no key is left on someone else's computer.

### Restoring from a backup

Before restoring, copy the current vault file to a safe place. Then:

1. **Local folder:** copy the desired `qpass-backup-YYYY-MM-DD-HHmm.qpass` file from the backup folder to a safe local location (e.g. a new folder). Skip this copy if you want to open it in place.
2. **GitHub:** open the private repository, go to the configured file path, open the file and use *Download raw file* (or *Raw* → save as) to save the `.qpass` file locally. To restore an older version, open the file's *History*, pick the desired commit and download the file from there.
3. **WebDAV:** download the file from the configured WebDAV URL with your WebDAV client or browser and save it locally.
4. Start QPass, on the lock screen choose **Unlock vault** (*Pick an existing .qpass file*), select the restored `.qpass` file and enter the **Master password that was valid when that backup was created**.
5. Verify that the entries are present. If you restored to a different path, optionally create a new backup from the restored vault (old backups remain protected by the old password).

## 7. If something does not work

- Check the version under the *About* tab (on the locked screen click the *About · Help · EULA* link) and Section 7 of `README.md` for building from source.
- A wrong Master password or a modified file produce the same message — this is intentional, so that it is not revealed which of the two is wrong.
- Report a security issue privately according to the instructions in [`SECURITY.md`](./SECURITY.md); do not publish a public issue with vulnerability details.
