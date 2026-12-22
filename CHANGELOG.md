# Changelog

All notable changes to QPass are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

This changelog starts with version 1.2.2; earlier history is not recorded here.

## [Unreleased]

### Added

- Release builds now generate `SHA256SUMS.txt` next to the build artifacts via the `afterAllArtifactBuild` hook (`scripts/sha256sums.js`), in a format compatible with `sha256sum -c`.
- README installation section with download verification instructions (PowerShell `Get-FileHash -Algorithm SHA256` and `SHA256SUMS.txt`) and notes on unsigned binaries and SmartScreen.
- Vault file format specification in [`docs/VAULT-FORMAT.md`](./docs/VAULT-FORMAT.md).
- Security policy: explicit statement that no independent security audit has been performed, supported versions table, and release integrity notes.
- Security policy split into [`SECURITY.md`](./SECURITY.md) (English) and [`SECURITY_HR.md`](./SECURITY_HR.md) (Croatian); German, French and Italian sections removed.
- HELP: after-import checklist for TOTP secrets, Snipping Tool auto-save warning, and a precise description of Auto-Type window matching.
- README: "Limitations" section (Windows 10/11 x64 only, no sync, no TOTP code generation, best-effort memory wiping and clipboard exclusion, Portable traces, unsigned/unaudited release).
- Tray hiding: minimizing hides the window to the tray (removed from the taskbar); clicking or double-clicking the tray icon restores and focuses it, and pressing the Auto-Type shortcut while the vault is locked brings QPass to the foreground for unlock (while unlocked, the shortcut runs Auto-Type in the active window). Escape hides to the tray only when no dialog, entry editor or active text input is open; optional *Closing (X) hides to tray* (off by default) and *Lock vault when hiding to tray* (on by default; applies only to user-initiated hiding, never to Auto-Type resume, and never locks twice).
- Lock-screen *Application settings* section (language, Auto-Type shortcut, tray options) stored outside the vault in `userData/app-settings.json`; vault security settings (auto-lock, clipboard clearing, lock on system sleep/screen lock) remain inside the encrypted vault. Shortcut changes apply without restart and are validated (at least one modifier, `Ctrl+Alt+Delete` rejected); if the shortcut is taken, a clear message is shown and the previous shortcut stays active, and a notification is shown at startup.

### Changed

- Auto-Type resume after unlocking now hides QPass to the tray instead of minimizing it and never locks the vault; if focus did not return to the target window, QPass returns to the foreground and shows a notification.
- Only `.qpass` vault files are accepted; files with legacy `.qvault` or `.recdat` extensions are rejected with a clear message and must be renamed to `.qpass` if they are QPass vaults.
- README and HELP documentation clarified that checksum verification is an integrity check, not proof of authenticity while binaries are unsigned.
- Wording made more conservative: ML-KEM-768 key wrapping described without a "post-quantum key protection" claim (vault confidentiality depends on the Master password and Argon2id); "Zero-Knowledge" clarified as local-only; memory wiping, Portable mode and clipboard exclusion described with their limits; Windows-only platform (macOS/Linux claims removed); `0600` file modes qualified for Windows; TOTP import stores only the Base32 secret.
- [`EULA.md`](./EULA.md) and [`EULA_HR.md`](./EULA_HR.md) renamed to "License notice and disclaimer"; they state that they do not change the MIT License and list the actual third-party components (removed the unused `otpauth` reference).

### Fixed

- Closing the entry editor or locking the vault now clears the editor's password and TOTP secret fields (and pending TOTP import state) from React state immediately, and ignores an in-flight `entry:get` response after lock; this shortens how long secrets remain in component state and is not a guarantee of memory erasure.
- Editing an entry now loads the stored password into the masked password field, so *Show password* (and clicking the field) reveals the saved password instead of an empty value; the password is returned only by the explicit `entry:get` call when the editor opens, never by `entry:list`. Saving an unchanged password does not add a password-history entry.
- New entries default to the category currently selected in the vault filter; if an entry is saved into a different category than the active filter, the filter is cleared so the saved entry stays visible.
- Closing the app with `X` (or quitting while the vault is unlocked) no longer crashes the main process with `TypeError: Object has been destroyed`: messages to the renderer (`vault:locked`, `vault:unlocked`, Auto-Type status/request, bridge confirmations) are skipped when the window or its `webContents` is already destroyed, and the vault event listeners are registered once at startup instead of on every window creation.

## [1.2.2] - 2026-12-14

### Added

- Offline-first encrypted password vault (`.qpass`, `RECDAT` version 1 format) with Argon2id, ML-KEM-768 and XChaCha20-Poly1305.
- Password entries, password generator, clipboard auto-clear, auto-lock and quick unlock (Windows account).
- Global Auto-Type, local browser extension bridge (Chromium MV3), manual backup (local folder, private GitHub repository, WebDAV), TOTP secret storage/import (external authenticator required) and Portable USB mode.
