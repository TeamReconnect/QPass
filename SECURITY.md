# QPass — Security Policy

**QPass v1.2.2** · Author: Reconnect Dev · Revision date: 2026-12-18

Languages: English | [Hrvatski](./SECURITY_HR.md)

Related documents: [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) · [`LICENSE`](./LICENSE) · [`EULA.md`](./EULA.md) · [`HELP.md`](./HELP.md)

---

### 1. Security model

QPass is a **Zero-Knowledge, Offline-First** password manager for **Windows 10/11 x64**:

- **Zero-Knowledge (local-only)** — in this document the term is used in its practical, local-only sense: there is no QPass server, account, or project-controlled cloud that ever receives your Master Password, DEK, or decrypted entries; encryption and decryption happen only on your device. It is not a cryptographic zero-knowledge proof protocol and makes no claim about other software running on your device while the vault is unlocked. Anything leaving the device (e.g. manual backup to GitHub or WebDAV) is already an encrypted `.qpass` file.
- **Offline-First** — reading, writing, search, TOTP secret storage and Auto-Type work without network access. The network is used only for a manual backup explicitly triggered by the user.
- **Open source** — the entire codebase is published on the official GitHub repository under the **MIT license** (`LICENSE`). The cryptography intentionally uses well-known, publicly reviewed libraries; security by obscurity is not part of the model.
- **Platform** — official builds target **Windows 10/11 x64** only; macOS and Linux builds are not provided or supported.
- **Security review status:** no independent security audit of QPass has been performed. The code has been reviewed internally with the help of AI tools; that internal review is not an independent audit and does not constitute a security guarantee.
- **Release integrity:** every GitHub Release includes `SHA256SUMS.txt` with SHA-256 checksums of the artifacts (format compatible with `sha256sum -c`; PowerShell verification is described in `README.md` Section 4). The checksum protects against a corrupted or incomplete download, but does **not** prove authenticity: the checksum file is not signed and the QPass binaries are currently **not code-signed** (Windows SmartScreen may warn). Until the binaries are code-signed, download only from the official repository.

### 2. Cryptography and file format

| Layer | Mechanism | Details |
|---|---|---|
| Master password → key | **Argon2id** (`hash-wasm`) | 128 MiB / 3 iterations / parallelism 1 by default; the Master password is NFKC-normalized before Argon2id (see below); parameters validated against safe bounds on every unlock. |
| ML-KEM-768 key wrapping | **ML-KEM-768** (`@noble/post-quantum`) | Vault confidentiality depends on the Master Password and Argon2id. The KEM secret key is wrapped with a key derived from the Master Password and stored in the same file; the DEK is wrapped with a hybrid KEK (password-derived key + ML-KEM shared secret). An attacker who has the file and guesses the Master Password also obtains the KEM secret key. |
| Data encryption | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-bit key, 192-bit nonce, AEAD tag; a fresh random nonce is used for every save. |
| File binding | **`RECDAT` AAD** | Magic signature, version, length and the full JSON header are authenticated as additional authenticated data. Any header or key substitution invalidates authentication. |
| Key separation | **HKDF-SHA256** | Domain-separated labels for `kek-password`, `mlkem-sk-wrap` and `kek-hybrid`. |
| Disk writes | atomic `tmp → fsync → rename` | Temporary files created with mode `0600` (POSIX-style mode; on Windows files rely on the ACLs of the user profile folder), a `.bak` copy, and zeroing of temporary secret bytes in `finally` blocks. |

The DEK is **rotated** whenever the Master Password changes — an old password plus an old copy of the file cannot unlock the new vault.

**Master password normalization:** before Argon2id, the Master password is normalized with **NFKC** (`passwordToBytes` in `src/main/crypto/memory.ts:34-35`, used for create, unlock and change-password in `src/main/index.ts:322,330,383`). This normalization **must not be changed or removed**: it changes the KDF input bytes and would lock existing vaults. Consequence for passwords with Unicode characters: canonically and compatibility-equivalent forms normalize to the same input (for example, a composed `č` and `c` + combining caron, or full-width characters and their ASCII equivalents), so the password is defined by its NFKC form rather than by the exact code points typed.

### 3. Trust boundaries in the application

- **Electron isolation:** both windows (main and Quick-Picker) use `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`; navigation and new windows are denied.
- **CSP:** both HTML documents enforce a strict `Content-Security-Policy` — no `eval`, inline scripts, plugins, frames or external sources. The only exception is `'unsafe-inline'` in `style-src`, required for React inline `style` props; styles do not execute code. In the production build `connect-src` is strictly `'self'`; the Vite HMR `ws:` exception is injected only in development mode (`vite.config.ts`, `apply: 'serve'`).
- **IPC:** every main-process channel validates a strict `zod` schema; the renderer only communicates through a typed `contextBridge` and has no direct Node API access. Secrets are not returned to the renderer except for the explicitly requested entry (clipboard copy / editor view).
- **Memory and logs:** the Master Password is entered in the renderer and passed to the main process as a JavaScript string through IPC; JavaScript strings cannot be reliably wiped from memory. QPass converts it immediately into a `Uint8Array` (NFKC-normalized UTF-8), which is zeroed with `.fill(0)` in `finally` blocks. Derived keys, the ML-KEM secret key and the DEK are held in `Uint8Array` buffers and zeroed the same way; `VaultSession.lock()` wipes the DEK and removes entries from memory. No password, key or decrypted entry is printed to the console or included in error messages.
- **Clipboard:** automatic clearing after 10–120 s (20 s by default) wipes the clipboard only if it still holds the value QPass copied (only a SHA-256 hash is kept, never the value, and it is zeroed after clearing/cancelling); manual clear and vault lock cancel the timer and wipe the copied value, and the timer never touches the vault or resets the idle auto-lock. On Windows the copied value is marked with formats excluding it from Win+V history and cloud clipboard upload; if writing those formats fails, QPass falls back to a plain-text clipboard write so the copy is never lost — in that case the Win+V/cloud exclusion is not applied. The exclusion does not cover entries already saved in Win+V and does not affect third-party clipboard managers.
- **Auto-lock:** the vault locks after 5 minutes of inactivity (configurable in Settings); locking on system sleep or screen lock is enabled by default and can be disabled only in Settings.
- **Tray hiding and lock-screen application settings:** minimizing, Escape (when no dialog, entry editor or text input is active) and, optionally, closing (`X`, off by default) hide the window to the tray. "Lock vault when hiding to tray" is enabled by default and uses the same `VaultSession.lock('manual')` path as the manual lock; hiding an already hidden window does not lock twice, and the automatic hiding during Auto-Type resume never locks the vault. The lock-screen *Application settings* section (language, Auto-Type shortcut, tray options) reads and writes only non-secret settings stored outside the vault in `userData` (`app-settings.json`, `auto-type.json`); it does not read vault security settings (auto-lock, clipboard clearing, lock on system sleep/screen lock), which remain inside the encrypted vault. Shortcut changes are validated (at least one modifier, `Ctrl+Alt+Delete` rejected) and verified through `globalShortcut.register`; if the new shortcut is taken, the previous shortcut stays registered and a status/message is shown (at startup a notification is shown).
- **Extension bridge:** the HTTP server listens **only on `127.0.0.1`** (random port or user-selected fixed port), accepts only the exact `Host: 127.0.0.1:<port>` header (DNS rebinding protection) and requires `Authorization: Bearer <token>` (32-byte CSPRNG token, `timingSafeEqual`, CORS restricted to `chrome-extension://`; Firefox is not supported). Only `POST /match` exists; there is no write, enumeration, Master Password or DEK exposure. The bridge starts with the app; while the vault is locked, valid requests return HTTP 423 and the bridge does not read vault data, pending confirmations are cancelled on vault lock, and the token file exists even while the vault is locked. The first request for a domain with matching entries requires user confirmation in the QPass window (allow once / always for this domain / deny, 30 s timeout); persistent approvals are stored in `userData/qpass-bridge-approvals.json` and can be revoked in Settings. The token can be rotated in Settings (the old one stops working immediately), is stored in the extension in `chrome.storage.local`, and in QPass in `userData/bridge-token` with mode `0600` requested (on Windows the file relies on the ACLs of the user profile folder, not on POSIX mode bits). CORS/Origin is not authentication: any local process of the same user that can read the token can send requests to the bridge while the vault is unlocked (domains not previously approved still require confirmation in the QPass window).
- **Quick unlock:** on Windows the DEK is protected only by DPAPI (Electron `safeStorage`, user scope) — there is no Windows Hello or biometric prompt, so any process of the same user can decrypt it. The feature is off by default and disabled in Portable mode.
- **Backup:** manual transfer of an already encrypted file only; GitHub PAT and WebDAV password are protected with `safeStorage`, or kept in session memory only in Portable mode. WebDAV accepts **`https://` only** (`http://` is rejected at validation and before sending) because Basic authentication is sent in the request header. For GitHub use a **private repository** and a **fine-grained PAT scoped to that repository**; each send to the same path creates a new commit, so **older encrypted vault versions remain in the Git history** — after changing the Master password, old versions can still be opened with the old password (use a new repository or clean the history).

### 4. Known dependency audit findings

`npm audit --omit=dev` (2026-12-18) reports **1 high severity vulnerability** (package `tar@7.5.24`, aggregating multiple advisories for `tar <= 8.0.1`):

- `get-windows@10.0.0` → `@mapbox/node-pre-gyp@2.0.3` → `tar@7.5.24` (high; fixed version is `tar@8.1.8`; all 7.x versions are affected, including the latest 7.5.24).

This is an *install-time-only* dependency: `@mapbox/node-pre-gyp` runs only in `get-windows`'s `install` script during `npm install` to download and extract the prebuilt native module. The running application does not load it or extract untrusted archives with it; `tar` is not executed at runtime. `npm audit --omit=dev` still reports it because it sits in the production dependency tree. No automatic fix is applied: `overrides` to `tar@8.1.8` breaks `node-pre-gyp@2.0.3` (`dest.on is not a function` / `extract needs input or file`) and `get-windows` postinstall fails, and no 7.x fix exists. Production-runtime crypto/network dependencies (`@noble/*`, `hash-wasm`, `zod`, `react`) and Auto-Type dependencies (`get-windows` native module, `@nut-tree-fork/libnut-win32`, `koffi`) have **no reported advisories**. The finding is tracked and re-evaluated on every dependency update.

### 5. Supported versions

Only the latest release is supported:

| Version | Supported |
|---|---|
| 1.2.2 (current release) | Yes |
| Older versions | No |

### 6. Responsible disclosure

Please **do not open a public GitHub issue** for security flaws. Report privately:

1. **Preferred:** submit a private report through GitHub Security Advisories at <https://github.com/TeamReconnect/QPass/security/advisories/new> (repository: [TeamReconnect/QPass](https://github.com/TeamReconnect/QPass), **Security → Report a vulnerability**). If GitHub reporting is unavailable, send an email to **teamreconnected@gmail.com** with the subject `[QPass security] short description`.
2. Include: QPass version, platform, reproduction steps, proof of concept, and estimated impact.
3. **Do not send** vault files, passwords or secrets — do not include real passwords, TOTP secrets, or data from your own vault in the report.
4. We aim to acknowledge reports within **7 days**; public disclosure is coordinated after a fix is available (**90 days** by default, extendable where needed).
5. Good-faith reports that respect other users' privacy will not be subject to legal action.

### 7. Out of scope

QPass cannot protect against: a compromised operating system or antivirus with process-memory access, memory dumps, swap/hibernation files, screen capture or screen-reading software, a weak or reused Master Password, physical access to an unlocked device, keyloggers, or malicious browser extensions to which you have given the bridge token yourself.
