<div align="center">

# 🔐 QPass

**Offline-first post-quantum password manager for Windows**

*Zero-Knowledge · ML-KEM-768 · Argon2id · XChaCha20-Poly1305*

**Version 1.2.2** · **Author: Reconnect Dev** · Copyright © 2026 Reconnect Dev

[![Version](https://img.shields.io/badge/version-v1.2.2-2563EB?style=for-the-badge&logo=git&logoColor=white)](https://github.com/TeamReconnect/QPass/releases)
[![License](https://img.shields.io/badge/license-MIT-22C55E?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](./LICENSE)
[![Crypto](https://img.shields.io/badge/crypto-ML--KEM--768%20%2B%20Argon2id%20%2B%20XChaCha20--Poly1305-7C3AED?style=for-the-badge&logo=letsencrypt&logoColor=white)](#2-hybrid-post-quantum-architecture)
[![Languages](https://img.shields.io/badge/languages-EN%20%7C%20HR-F59E0B?style=for-the-badge&logo=googletranslate&logoColor=white)](#5-documentation-index)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#5-build-from-source)

**🌐 Languages:**

🇬🇧 English | 🇭🇷 [Hrvatski](docs/README.hr.md)

</div>

---

QPass is a desktop application for storing and managing passwords, TOTP secrets and related records locally on your device. The vault is encrypted on the user's machine with a hybrid post-quantum stack — ML-KEM-768, memory-hard Argon2id and authenticated XChaCha20-Poly1305 — while the `RECDAT` file header is bound into the AEAD additional authenticated data (AAD).

## Contents

1. [Open-Source & MIT License](#1-open-source--mit-license)
2. [Hybrid Post-Quantum Architecture](#2-hybrid-post-quantum-architecture)
3. [Key Features](#3-key-features)
4. [Install](#4-install)
5. [Build from Source](#5-build-from-source)
6. [Documentation Index](#6-documentation-index)
7. [License](#7-license)

---

## 1. Open-Source & MIT License

QPass is **open-source software**. The complete source code, configuration, tests and documentation are publicly available on the official GitHub repository under the **MIT License** — see [`LICENSE`](./LICENSE).

Anyone who wants to use QPass can compile the application from source by following [Section 5](#5-build-from-source). The `release/` and `build/` directories are intentionally excluded from version control (`.gitignore`).

Licensing details are provided in [`EULA.md`](./EULA.md), and the complete license text in [`LICENSE`](./LICENSE).

---

## 2. Hybrid Post-Quantum Architecture

| Layer | Mechanism | Parameters / Notes |
|---|---|---|
| Master password key derivation | **Argon2id** (`hash-wasm`) | Default 128 MiB memory, 3 iterations, parallelism 1. Accepted range: 64–1024 MiB, 2–20 iterations, up to 16 threads. |
| Post-quantum key protection | **ML-KEM-768** (`@noble/post-quantum`) | Wraps the DEK; the KEM secret key is additionally protected with HKDF using domain separation. |
| Data encryption | **XChaCha20-Poly1305** (`@noble/ciphers`) | 256-bit key, 192-bit (24-byte) nonce, 16-byte AEAD tag. |
| File binding | **`RECDAT` AAD** | Magic signature and header format are included in the AAD; any header modification invalidates authentication. |
| Key wrapping | **HKDF** | Separate labels for the password KEK, ML-KEM secret-key wrap and hybrid KEK. |
| Disk writes | Atomic write | `tmp → fsync → rename`, with a `.bak` copy; temporary secret buffers are zeroed in `finally` blocks. |

The vault file format is `.qpass` (magic `RECDAT`, format version 1; see [`docs/VAULT-FORMAT.md`](./docs/VAULT-FORMAT.md)); only `.qpass` files are accepted. Cryptographic constants live in `src/main/crypto/`, and the vault implementation in `src/main/vault/`.

---

## 3. Key Features

### 🔑 Strict Master Password Policy

When creating or rotating the Master password, **all five conditions** are mandatory (enforced both in the UI and in backend validation):

- at least **12 characters** (maximum 512),
- at least one **lowercase letter** (a–z),
- at least one **uppercase letter** (A–Z),
- at least one **digit** (0–9),
- at least one **special character** from the set `?=*!@#$%^&()-_+[]{}|;:,.<>/~`.

The five rules above are enforced both in the UI and in backend validation; no separate entropy estimate is displayed.

### 🪟 Quick Unlock (Windows account)

Quick unlock is **off by default** and is enabled explicitly in Settings after unlocking the vault. On Windows the DEK is protected only by your Windows account through Electron `safeStorage` (DPAPI, user scope): QPass does **not** invoke Windows Hello or any biometric prompt, and any process running as your user can decrypt the stored key. It protects against casual access (e.g. shoulder-surfing), not against malware running as your account. On macOS the DEK is stored in Keychain and unlocking requires Touch ID. Quick unlock is **disabled in Portable mode** so that no key is left behind on the host computer.

### 🔌 Portable USB Mode (`portable.flag`)

Portable mode is activated **before the application starts** by creating one of the following entries **next to the executable** (`QPass-…-portable.exe`):

```text
portable.flag      # empty file
```

or

```text
vault-data\        # folder
```

When Portable mode is active:

- the `userData` folder is redirected to `vault-data` on the USB drive — no vault data or settings remain on the host computer;
- quick unlock key storage is disabled;
- backup secrets (GitHub PAT, WebDAV password) stay **in session memory only** and are never written to disk;
- Auto-Type settings and the local bridge token are stored in the redirected `vault-data` folder.

Detection runs before `app.whenReady()` in `src/main/portable.ts`.

### ☁️ Manual Cloud Backup

QPass has **no background synchronization**. A transfer runs only when the user explicitly clicks *Send backup*. The file sent is the already-encrypted `.qpass` vault; during transfer, the main process never handles plaintext data or the DEK.

Available destinations:

1. **Local folder** — choose a local folder synced by a service such as **Google Drive** or **OneDrive**. File names follow the pattern `qpass-backup-YYYY-MM-DD-HHmm.qpass`; on collision, a `-2`, `-3`, … suffix is appended.
2. **Private GitHub repository** — use a **private** repository and a **fine-grained PAT scoped to that single repository** with `Contents: read and write` permission (avoid classic tokens with broad access). Requires the repository owner, name and file path. The token is sent as `Authorization: Bearer …` to the GitHub Contents API; when updating an existing file, its SHA is fetched automatically. Each update creates a new commit, so older encrypted vault versions stay in the repository history: after you change the Master password, treat older versions as still openable with the old password — use a new repository or clean the history if that matters.
3. **WebDAV** — requires an **`https://` URL** (`http://` is rejected by validation and before sending) and, optionally, a username and password for Basic authentication.

Restoring from a backup: copy/download the chosen `qpass-backup-*.qpass` (or the configured file) from the destination to a safe local location, start QPass, choose *Unlock vault* (pick the existing `.qpass` file) and enter the Master password that was valid when that backup was created. Keep a copy of the current vault before restoring; see [`HELP.md`](./HELP.md) section 6 for step-by-step instructions for Local, GitHub and WebDAV.

Outside Portable mode, secrets are kept in an Electron `safeStorage` encrypted store. In Portable mode they are valid for the current session only. The status of the last transfer and the destination are shown in the UI, and error messages never contain the token or password.

### ⌨️ Global Auto-Type

The default shortcut is **`Ctrl+Alt+A`** (KeePass style). You can pick one of the offered combinations (`Ctrl+Alt+A`, `Ctrl+Shift+L`, `Ctrl+Alt+P`) or enter a custom one. The *Press Enter automatically after password* option is disabled by default. On Windows, the active window and matching entry are recognized by the window title (hostname matching is used only on platforms that expose the browser tab URL). Configuration is stored in `auto-type.json` inside the `userData` folder. If the vault is locked when you press the shortcut, QPass asks you to unlock it and then continues Auto-Type in the same window (the request is valid for 60 seconds; if the target window is no longer active or no entry matches, nothing is typed and a notification is shown).

### 🧩 Browser Extension

The extension source is located in the [`browser-extension/`](./browser-extension) directory (Manifest V3, Chromium: Chrome/Edge/Brave). Load it as an *unpacked extension* from that directory. Firefox is not supported (the bridge accepts only `chrome-extension://` origins).

Connection steps:

1. Start QPass — the local bridge starts with the app, even while the vault is locked. It listens only on the loopback address (127.0.0.1) and requires a token; while the vault is locked, valid requests return HTTP 423 and the bridge does not read vault data.
2. Open **Settings → Browser Extension** and copy the **port** and **token**. You can also set a fixed port here (if the chosen port is busy, a random port is used) and rotate the token.
3. In the *QPass Bridge* extension popup, enter `127.0.0.1`, the port and the token.

Security model of the bridge (`src/main/bridge.ts`):

- listens exclusively on `127.0.0.1` (random port by default, optional fixed port) and accepts only the exact `Host: 127.0.0.1:<port>` header (DNS rebinding protection);
- every request must carry the header `Authorization: Bearer <token>` (a 32-byte CSPRNG-generated token stored in `userData/bridge-token` with `0600` permissions; the token file exists even while the vault is locked); the token can be rotated in Settings and the old token stops working immediately;
- CORS is restricted exclusively to `chrome-extension://` origins;
- the only route available is `POST /match`, returning the username and password for a hostname;
- the first request for a domain that has matching entries opens a confirmation dialog in QPass (*Allow once / Always allow for this domain / Deny*); "always" approvals are stored in `userData/qpass-bridge-approvals.json` and can be revoked in Settings; unanswered requests expire after 30 seconds;
- the vault must be unlocked to return data; while locked, valid requests receive 423 and the bridge does not read vault data, pending confirmations are cancelled when the vault locks, and the bridge never exposes the Master password or DEK and has no write or entry-enumeration routes.

### 📲 2FA TOTP secrets & Bulk Import

QPass **stores and imports TOTP secrets** in the encrypted vault for use with an external authenticator. It does **not** generate TOTP codes and has no built-in authenticator. A stored secret is shown only when editing an entry and is never copied to the clipboard.

- **Single QR code** (in the entry form): choose **Load QR image** (`.png`, `.jpg`, `.webp`) or **Paste QR (Ctrl+V)** — for example, capture the QR code on screen with `Win+Shift+S` and paste it directly into QPass; the capture stays in the clipboard only and does not need to be saved to disk.
- **Bulk import** (Settings → *Import 2FA accounts*): supports Google Authenticator exports (`otpauth-migration://` QR codes), **Aegis Authenticator** (unencrypted `.json`), **2FAS** (`.2fas` / `.json`) and JSON/TXT lists of `otpauth://totp/...` URIs.
- All decoding happens locally in memory — images and secret keys never leave the computer and are never written to logs. HOTP (counter-based) entries are not supported and are skipped during import.

> **Security tip:** for critical accounts (primary email, online banking, administrator accounts), keep the second factor separate from the passwords — e.g. in a dedicated authenticator on your phone or a hardware FIDO2/WebAuthn key — so that a single compromised vault or unlocked computer does not hand over both factors at once. QPass can store the TOTP secret in the encrypted vault, but codes are generated by the external authenticator.

### 🛡️ Clipboard & Auto-Lock

- Copying a username or password triggers automatic clipboard clearing after **20 seconds** (default). The clipboard is cleared only if it still holds the copied value — foreign content is left untouched. Locking the vault also clears the copied value if it is still in the clipboard. TOTP secrets are never copied to the clipboard.
- The clearing time is configurable between **10 and 120 seconds**; the **Clear clipboard** button in Settings clears the clipboard immediately and cancels the timer.
- On Windows, QPass marks the copied value as excluded from clipboard history (Win+V) and cloud clipboard upload, so Win+V should not show it. **Limitations:** this does not cover entries already saved in Win+V, does not affect third-party clipboard managers, and does not apply to macOS/Linux.
- The vault locks automatically after **5 minutes** of inactivity. Locking on system sleep or screen lock is **enabled by default** and can be changed only in **Settings**.

---

## 4. Install

Prebuilt Windows binaries are published on the [GitHub Releases](https://github.com/TeamReconnect/QPass/releases) page. Every release also provides `SHA256SUMS.txt` with SHA-256 checksums of the release files.

### Requirements

- **Windows 10 or Windows 11 (x64)**. Official release builds target Windows only; macOS and Linux builds are not provided.
- No Node.js or npm is needed for the prebuilt binaries (they are required only to build from source, see Section 5).

### Install options

1. **Portable (`QPass-1.2.2-portable.exe`)** — runs without installation; copy it anywhere (for example to a USB drive). For Portable USB mode (`portable.flag` / `vault-data`) see Section 3.
2. **Installer (`QPass-1.2.2-x64.exe`, NSIS)** — per-user installation (`perMachine: false`), lets you choose the installation directory and creates Desktop and Start Menu shortcuts.
3. **MSIX (`QPass-1.2.2-x64.msix`)** — Windows package. Installation requires a trusted code-signing certificate whose subject matches the package publisher; the project does not distribute a signing certificate. If Windows rejects the package because it is not signed or the certificate is not trusted, use the portable or installer build.

On first start, choose **New vault**, pick a file path (for example `my-vault.qpass`) and set a Master password that satisfies all five rules (Section 3); the password cannot be recovered. To open an existing vault, choose **Unlock vault** and select the `.qpass` file.

### Verify the download

Each release includes `SHA256SUMS.txt` with one line per artifact in the format `<hex>  <file name>` (sorted, file names only), compatible with `sha256sum -c`.

On Windows (PowerShell), in the folder where you downloaded the files:

```powershell
Get-FileHash -Algorithm SHA256 .\QPass-1.2.2-x64.exe
Get-Content .\SHA256SUMS.txt
```

Compare the `Hash` value with the line for the same file name in `SHA256SUMS.txt` (hex comparison is case-insensitive). On Linux/macOS with `sha256sum`, run `sha256sum -c SHA256SUMS.txt` in the download folder.

**What the checksum proves:** a matching SHA-256 confirms that the file was not corrupted or truncated during download and matches the published checksum. **What it does not prove:** `SHA256SUMS.txt` is published in the same release and is not digitally signed, and the QPass binaries are currently **not code-signed**. A checksum therefore does not establish authenticity on its own — if the release source were compromised, both the binary and the checksum could be replaced together. Until release binaries are code-signed, download only from the official repository and treat the checksum as an integrity check, not as proof of authorship.

**SmartScreen and antivirus:** because the binaries are unsigned, Windows Defender SmartScreen may show "Windows protected your PC". Choose **More info → Run anyway** only after verifying the checksum and that the file came from the official release. Some antivirus products may flag Auto-Type (it uses synthetic keyboard input); see [`HELP.md`](./HELP.md) Section 7.

**Security review status:** no independent security audit of QPass has been performed; the code has been reviewed internally with the help of AI tools, which is not a substitute for an independent audit. See [`SECURITY.md`](./SECURITY.md).

---

## 5. Build from Source

### Prerequisites

- **Node.js 22 LTS or newer** and **npm 10 or newer** (verified with Node 22.23.4 / npm 10.9.9).
- Windows 10/11 for Windows targets.
- For MSIX: **Windows 10 SDK** (`makeappx.exe`, `signtool.exe`) and a **code-signing certificate** whose subject matches `publisher: CN=Reconnect Dev` in `electron-builder.yml`. The certificate is never committed to the repository; supply it via `CSC_LINK` / `CSC_KEY_PASSWORD` or `certificateFile` / `certificatePassword`.

### Steps

```bash
# 1. Clone the official GitHub repository
git clone https://github.com/TeamReconnect/QPass.git
cd QPass

# 2. Install dependencies
npm install

# 3. Type-check
npm run typecheck

# 4. Run all tests (crypto/vault, Auto-Type, TOTP import)
npm test

# 5. Build the main, preload and renderer bundles
npm run build

# 6a. Windows Portable .exe
npm run dist:portable

# 6b. Windows NSIS setup.exe
npm run dist:nsis

# 6c. Windows MSIX package (requires SDK and certificate)
npm run dist:msix
```

Alternatively, `npm run dist` builds all targets from `electron-builder.yml` at once. Output is written to the `release/` directory. Artifact names follow the configuration pattern:

- `QPass-1.2.2-portable.exe`
- `QPass-1.2.2-<arch>.exe` (NSIS)
- `QPass-1.2.2-<arch>.msix` (MSIX/AppX)

To run the unpackaged application from source, use `npm start` (or `npm run dev` for a development mode with auto-reload).

---

## 6. Documentation Index

| Document | Contents |
|---|---|
| [`HELP.md`](./HELP.md) | Practical user guide: first steps, 2FA/TOTP secret advice, QR scanning and bulk import, Auto-Type, browser extension, backup and Portable mode |
| [`SECURITY.md`](./SECURITY.md) | Security policy (HR / EN / DE / FR / IT): zero-knowledge model, cryptography, trust boundaries, Electron hardening and responsible vulnerability disclosure |
| [`docs/VAULT-FORMAT.md`](./docs/VAULT-FORMAT.md) | Vault file format specification: `RECDAT` header layout, version, AAD, KDF bounds, key wrapping, nonces and `.qpass` extension rules |
| [`CHANGELOG.md`](./CHANGELOG.md) | Release history in Keep a Changelog format |
| [`PRIVACY.md`](./PRIVACY.md) | Privacy policy: no telemetry, no QPass servers, all vault data stays on your device |
| [`EULA.md`](./EULA.md) | Licensing terms: MIT License |
| [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) | Complete list of third-party dependencies, versions and license texts |
| [`LICENSE`](./LICENSE) | MIT License text — Copyright (c) 2026 Reconnect Dev |

**Localized HELP & EULA (EN / HR):** [English](./HELP.md) · [Hrvatski](./HELP_HR.md) — EULA: [EN](./EULA.md) · [HR](./EULA_HR.md)

---

## 7. License

Source code: **MIT**, Copyright (c) 2026 Reconnect Dev — see [`LICENSE`](./LICENSE).

Licensing details: [`EULA.md`](./EULA.md).

<div align="center">

**QPass — Author: Reconnect Dev**

</div>
