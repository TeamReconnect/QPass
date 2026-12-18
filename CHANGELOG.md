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

### Changed

- Only `.qpass` vault files are accepted; files with legacy `.qvault` or `.recdat` extensions are rejected with a clear message and must be renamed to `.qpass` if they are QPass vaults.
- README and HELP documentation clarified that checksum verification is an integrity check, not proof of authenticity while binaries are unsigned.

## [1.2.2] - 2026-12-14

### Added

- Offline-first encrypted password vault (`.qpass`, `RECDAT` version 1 format) with Argon2id, ML-KEM-768 and XChaCha20-Poly1305.
- Password entries, password generator, clipboard auto-clear, auto-lock and quick unlock (Windows account / Touch ID on macOS).
- Global Auto-Type, local browser extension bridge (Chromium MV3), manual backup (local folder, private GitHub repository, WebDAV), TOTP secret storage/import (external authenticator required) and Portable USB mode.
