# QPass Vault File Format (`RECDAT`, version 1)

This document describes the on-disk vault format implemented in `src/main/vault/` and `src/main/crypto/`. It is derived from the source code; if this document and the code disagree, the code is authoritative and this document should be fixed.

## 1. Overview and extensions

A QPass vault is a single binary file containing a plaintext JSON header (key material and parameters) and an encrypted payload. The vault file extension is `.qpass`, and only `.qpass` files are accepted when opening, dropping or creating a vault. Any other extension is rejected with the message "Format više nije podržan; preimenuj datoteku u .qpass ako je ovo QPass sef"; renaming a valid QPass vault file to `.qpass` makes it openable because the format is validated from the file contents (`RECDAT` magic and version) after the extension check.

The six-byte magic is `RECDAT` (ASCII). It is part of format version 1. The origin of the name `RECDAT` is not documented in the repository; it is not described here as a legacy format.

## 2. Binary layout

All integers are big-endian.

| Offset | Size | Field |
|---|---|---|
| `0` | 6 bytes | Magic: ASCII `RECDAT` (`52 45 43 44 41 54`) |
| `6` | 1 byte | Format version (`uint8`), must be `1` |
| `7` | 4 bytes | Header length `N` (`uint32` big-endian), bytes of the UTF-8 JSON header |
| `11` | `N` bytes | JSON header (UTF-8), see Section 3 |
| `11 + N` | remainder | Payload ciphertext + 16-byte Poly1305 tag (XChaCha20-Poly1305) |

Fixed prefix size is `11` bytes (`6 + 1 + 4`). The exact on-disk prefix bytes `[0, 11 + N)` — magic, version byte, length field and the raw JSON header bytes — are used as the AEAD additional authenticated data (AAD) for the payload. The header is **not** re-serialized for AAD verification; the bytes stored in the file are used directly. Any change to the header (including whitespace or field order) invalidates payload authentication.

Limits and structural checks performed while decoding (`src/main/vault/format.ts`):

- file length must be at least `11 + 2 + 16 = 29` bytes (otherwise "file too short");
- magic must equal `RECDAT`;
- version byte must equal `1`;
- header length `N` must be `<= 65536` (`MAX_HEADER_BYTES`) and `11 + N + 16` must not exceed the file length;
- the header must be valid UTF-8 JSON and must match the strict schema in Section 3 (no unknown fields);
- before reading, `unlockVault` rejects files larger than `134217728` bytes (`MAX_VAULT_FILE_BYTES`, 128 MiB).

## 3. Header JSON schema

The header is validated with a strict schema (unknown properties are rejected). All binary values are standard Base64 strings (`^[A-Za-z0-9+/]+={0,2}$`, maximum 8192 characters per string).

```json
{
  "format": "recdat",
  "version": 1,
  "app": "QPass — Autor: Reconnect Dev",
  "createdAt": "2026-12-14T00:00:00.000Z",
  "updatedAt": "2026-12-14T00:00:00.000Z",
  "keys": {
    "kdf": {
      "alg": "argon2id",
      "memoryKiB": 131072,
      "iterations": 3,
      "parallelism": 1,
      "salt": "<base64, 32 bytes>"
    },
    "pqc": {
      "alg": "ML-KEM-768",
      "publicKey": "<base64>",
      "wrappedSecretKey": { "nonce": "<base64, 24 bytes>", "ct": "<base64>" },
      "kemCiphertext": "<base64>"
    },
    "dek": {
      "alg": "XChaCha20-Poly1305",
      "wrapped": { "nonce": "<base64, 24 bytes>", "ct": "<base64>" }
    }
  },
  "payload": {
    "alg": "XChaCha20-Poly1305",
    "nonce": "<base64, 24 bytes>"
  }
}
```

Field constraints:

- `format` is the literal string `recdat`; `version` is the literal number `1`; `app`, `createdAt` and `updatedAt` are strings of at most 128 and 64 characters respectively (`app` is written as `QPass — Autor: Reconnect Dev`).
- `keys.kdf.alg` is `argon2id`; `memoryKiB`, `iterations` and `parallelism` are integers validated against the bounds in Section 4 on every unlock; `salt` is 32 random bytes.
- `keys.pqc.alg` is `ML-KEM-768`; `wrappedSecretKey` and `keys.dek.wrapped` are objects with exactly `nonce` and `ct`.
- `keys.dek.alg` and `payload.alg` are `XChaCha20-Poly1305`.
- `payload.nonce` is the 24-byte XChaCha20 nonce for the encrypted payload; `wrappedSecretKey.nonce` and `wrapped.nonce` are the nonces for the two wrapped-key ciphertexts.

## 4. Key derivation and key hierarchy

Cryptographic constants live in `src/main/crypto/constants.ts`; the key hierarchy is implemented in `src/main/crypto/keys.ts`.

### 4.1 Argon2id (Master password -> master key)

- Password input: UTF-8 bytes of the **NFKC-normalized** Master password (`passwordToBytes` in `src/main/crypto/memory.ts:34-35`, called for create, unlock and change-password in `src/main/index.ts:262,270,323`). Normalization happens **before** Argon2id. **This normalization must not be changed or removed:** it changes the KDF input bytes, so existing vaults would no longer unlock. Consequence for passwords with Unicode characters: NFKC folds canonically and compatibility-equivalent forms to one normalized form (for example, a composed `č` and `c` + combining caron, or full-width characters and their ASCII equivalents), so a password is defined by its NFKC form, not by the exact code points typed; different code-point sequences that normalize to the same string unlock the same vault, and characters that NFKC rewrites are not stored as typed. The password must be non-empty and satisfy the Master password policy in the UI/backend; the KDF layer itself rejects only an empty password and invalid parameters.
- Salt: 32 random bytes (`SALT_LEN`), stored in `keys.kdf.salt`.
- Output: 32-byte master key (`KEY_LEN`), Argon2id via `hash-wasm`.
- Default parameters: `memoryKiB = 131072` (128 MiB), `iterations = 3`, `parallelism = 1`.
- Accepted bounds (validated before derivation, `src/main/crypto/kdf.ts`): memory `65536..1048576` KiB (64–1024 MiB), iterations `2..20`, parallelism `1..16`, all integers. Parameters outside these bounds are rejected as invalid/insecure.

### 4.2 Subkeys (HKDF-SHA256)

HKDF-SHA256 with `ikm = masterKey`, `salt = keys.kdf.salt` and 32-byte output is used with three domain-separated `info` labels:

| Label | Purpose |
|---|---|
| `reconnect-dev/recdat/v1/kek-password` | password-derived KEK component (`kekPw`) |
| `reconnect-dev/recdat/v1/mlkem-sk-wrap` | key that encrypts the ML-KEM secret key (`skWrapKey`) |
| `reconnect-dev/recdat/v1/kek-hybrid` | final DEK wrapping key (`KEK`) |

### 4.3 ML-KEM-768 and wrapped keys

1. An ML-KEM-768 key pair is generated from 64 random seed bytes (`@noble/post-quantum`, FIPS 203). The public key is stored as `keys.pqc.publicKey`.
2. `wrappedSecretKey = XChaCha20-Poly1305(skWrapKey, nonce, ML-KEM secretKey, AAD = "recdat/v1/aad/mlkem-secret-key" || publicKey)`. The nonce is 24 random bytes; `ct` includes the 16-byte tag.
3. Encapsulation: `(kemCiphertext, sharedSecret) = ML-KEM-768.Encapsulate(publicKey)`. `kemCiphertext` is stored in the header.
4. `hybridIkm = kekPw || sharedSecret` (64 bytes), `KEK = HKDF-SHA256(hybridIkm, salt, "reconnect-dev/recdat/v1/kek-hybrid")`.
5. The 32-byte data encryption key (DEK) is random (`randomBytes(32)`). `wrapped DEK = XChaCha20-Poly1305(KEK, nonce, DEK, AAD = "recdat/v1/aad/dek" || publicKey || kemCiphertext)`; nonce and ciphertext are stored in `keys.dek.wrapped`.

Unlocking recomputes the master key, derives `kekPw` and `skWrapKey`, decrypts `wrappedSecretKey`, decapsulates `kemCiphertext` with the recovered secret key (ML-KEM implicit rejection does not throw; a wrong value fails later at the DEK AEAD step), derives `KEK` and decrypts `wrapped DEK`. A wrong password fails when opening `wrappedSecretKey`; a wrong key or tampered header/ciphertext fails when opening the DEK or payload. All failures surface as a decryption error with the same user-facing message.

### 4.4 Payload encryption

- Plaintext: UTF-8 JSON of the vault data structure (Section 5).
- Algorithm: XChaCha20-Poly1305 (`@noble/ciphers`), 256-bit DEK, 192-bit (24-byte) nonce, 16-byte tag.
- Nonce: fresh random 24 bytes for **every save**, stored in `header.payload.nonce`. There is no nonce counter or reuse cache; safety relies on the 192-bit random nonce.
- AAD: exact file prefix bytes `[0, 11 + N)` (Section 2).
- Output: `ciphertext || tag`, written immediately after the header.

Every save updates `updatedAt` and generates a new payload nonce. Changing the Master password (`rekeyVault`) generates a new salt, a new ML-KEM key pair, a new KEK and a **new DEK**, re-encrypts the payload and writes a new file; `createdAt` is preserved. The old file (or any backup copy) remains openable with the old password.

## 5. Decrypted payload structure

After successful decryption, the plaintext JSON is validated against the strict `VaultDataSchema` (`src/main/vault/types.ts`):

```json
{
  "schema": 1,
  "entries": [
    {
      "id": "<uuid>",
      "title": "string (1..256)",
      "url": "string (<= 2048)",
      "username": "string (<= 512)",
      "password": "string (<= 4096)",
      "notes": "string (<= 65536)",
      "totpSecret": "Base32 string or null (<= 256)",
      "category": "string (1..64)",
      "favorite": false,
      "createdAt": "ISO timestamp string",
      "updatedAt": "ISO timestamp string",
      "passwordHistory": [{ "password": "string (<= 4096)", "changedAt": "ISO timestamp string" }]
    }
  ],
  "categories": ["string (1..64)"],
  "settings": {
    "autoLockMinutes": 5,
    "clipboardClearSeconds": 20,
    "lockOnSystemSleep": true
  }
}
```

- `schema` is the literal `1`.
- `entries` has at most 100,000 items; `passwordHistory` has at most 20 items per entry.
- `categories` has at most 256 items.
- `settings.autoLockMinutes` is an integer `1..240`; `clipboardClearSeconds` is an integer `10..120`; `lockOnSystemSleep` is a boolean.
- Default categories on creation: `Općenito`, `Posao`, `Financije`, `Društvene mreže`, `E-pošta`, `Razvoj`.

## 6. Atomic writes and `.bak`

Saving (`writeFileAtomic`, `src/main/vault/fs-atomic.ts`):

1. Create a temporary file in the same directory named `.<basename>.<12 hex chars>.tmp` with mode `0600`, write the full encoded vault, `fsync` and close it.
2. If a file already exists at the target path, copy it to `<target>.bak` (the copy is created on every save after the first; a missing target is ignored).
3. Rename the temporary file over the target, retrying up to 6 attempts with exponential backoff (50 ms × 2^i) on `EPERM`, `EBUSY` and `EACCES`.
4. On failure the temporary file is removed.

The application never reads or restores the `.bak` file automatically; it is a manual recovery aid only.

## 7. Implementation references

| Topic | Source |
|---|---|
| Constants and limits | `src/main/crypto/constants.ts` |
| Argon2id and HKDF | `src/main/crypto/kdf.ts` |
| Master password NFKC normalization | `src/main/crypto/memory.ts` (`passwordToBytes`) |
| Key hierarchy and wrapped keys | `src/main/crypto/keys.ts` |
| XChaCha20-Poly1305 | `src/main/crypto/aead.ts` |
| ML-KEM-768 wrapper | `src/main/crypto/pqc.ts` |
| Binary header encoding/decoding | `src/main/vault/format.ts` |
| Create/unlock/save/rekey | `src/main/vault/manager.ts` |
| Payload schema | `src/main/vault/types.ts` |
| Atomic write and `.bak` | `src/main/vault/fs-atomic.ts` |
| Accepted extension and validation | `src/shared/vault-file.ts`, `src/main/vault/manager.ts`, `src/main/index.ts`, `src/renderer/components/LockScreen.tsx` |
