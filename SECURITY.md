# VAULTIS security model

## Scope
VAULTIS is local-only. The generated Android manifest removes the INTERNET permission. The web app uses a restrictive Content Security Policy and makes no analytics, telemetry, or cloud requests.

## Cryptography
- Key derivation: Argon2id v1.3, 64 MiB, 3 iterations, parallelism 1, 32-byte output.
- Encryption: AES-256-GCM with 96-bit random nonces and 128-bit tags.
- A random 256-bit data-encryption key is generated for every vault.
- The master password derives a key-encryption key that wraps the random data key.
- The data key is imported as a non-extractable Web Crypto key.
- AAD binds each encrypted purpose to the vault identifier and format version.
- Envelope validation requires exact KDF parameters to avoid attacker-controlled resource exhaustion.

Raw key buffers are zeroed on a best-effort basis. JavaScript runtimes do not guarantee secure memory erasure.

## Recovery
Backups contain the encrypted envelope and can be restored with the same master password. There is no separate recovery key in this preview. Losing the master password and every unlocked session makes the vault unrecoverable. Keep encrypted backups and verify them.

## Android hardening
- FLAG_SECURE blocks Android screenshots and screen recording.
- Android Auto Backup is disabled.
- Cleartext traffic is disabled.
- INTERNET permission is removed.
- Minimum SDK 24 and target SDK 36.

## Limitations
This is a technical preview, not an independently audited password manager. Autofill, biometrics, passkeys, TOTP, emergency recovery, multi-vault, attachments, and penetration-test certification are not implemented. Compromise of the operating system while the vault is unlocked is outside the protection boundary.

Never open a public issue containing a password, vault file, or recovery material. Report security issues privately to the repository maintainer.