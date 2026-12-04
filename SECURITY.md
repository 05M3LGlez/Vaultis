# TANSORO — modelo de seguridad

## Scope
TANSORO is local-only. The generated Android manifest removes the INTERNET permission. The web app uses a restrictive Content Security Policy and makes no analytics, telemetry, or cloud requests.

## Cryptography
- Key derivation: Argon2id v1.3, 64 MiB, 3 iterations, parallelism 1, 32-byte output.
- Encryption: AES-256-GCM with 96-bit random nonces and 128-bit tags.
- A random 256-bit data-encryption key is generated for every vault.
- The master password derives a key-encryption key that wraps the random data key.
- The data key is imported as a non-extractable Web Crypto key.
- AAD binds each encrypted purpose to the vault identifier and format version.
- Envelope validation requires exact KDF parameters to avoid attacker-controlled resource exhaustion.

Raw key buffers are zeroed on a best-effort basis. JavaScript runtimes do not guarantee secure memory erasure.

## Biometric unlock
- Android biometric unlock stores the master credential only through the native biometric plugin protected credential store.
- Android Keystore protects the credential decryption key; each read requires a fresh biometric authentication (`authValidityDuration: 0`).
- The credential is bound to the currently enrolled biometric set. Adding or removing an enrolled fingerprint invalidates it and requires the master password plus re-enrollment.
- Biometrics are an optional convenience layer, not a replacement for the master password. Strong biometrics are required; device PIN fallback is not accepted for enabling the feature.
- The browser/PWA build does not simulate or claim real biometric authentication.

## Recovery
Backups contain the encrypted envelope and can be restored with the same master password. There is no separate recovery key in this preview. Losing the master password and every unlocked session makes the vault unrecoverable. Keep encrypted backups and verify them.

## Android hardening
- FLAG_SECURE blocks Android screenshots and screen recording.
- Android Auto Backup is disabled.
- Cleartext traffic is disabled.
- INTERNET permission is removed.
- Minimum SDK 24 and target SDK 36.

## Master password
The master password must not be empty, but TANSORO imposes no artificial minimum or maximum character count. Longer unique passphrases are recommended. Argon2id uses a fixed, validated parameter set so the backup envelope cannot request attacker-controlled KDF resources.

## Limitations
This is a technical preview, not an independently audited password manager. Autofill, passkeys, TOTP, emergency recovery, multi-vault, attachments, and penetration-test certification are not implemented. Compromise of the operating system while the vault is unlocked is outside the protection boundary.

Never open a public issue containing a password, vault file, or recovery material. Report security issues privately to the repository maintainer.

## Android release signing
The CI supports a stable release keystore supplied only through GitHub Actions Secrets:
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`.
The private keystore and passwords must never be committed, attached to releases, or pasted into issues or chats. Losing the keystore prevents compatible in-place updates. When these secrets are absent, CI deliberately produces a debug-signed preview instead of claiming a stable release.
