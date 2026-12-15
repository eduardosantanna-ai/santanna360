# A1 certificate configuration — homologation

Status: design only; certificate ingestion disabled until security tests pass.

- Require authenticated company administrator and server-side membership verification on every operation.
- Accept PKCS#12 (.pfx/.p12) only over HTTPS to an authenticated backend. Validate password, certificate expiry, chain and authorized employer relationship.
- Encrypt private key material with a dedicated server-side key management service; never store plaintext passwords or keys, browser storage, logs, or GitHub.
- Prefer importing the private key into protected signing storage and discarding the original password after import.
- Keep certificate metadata separate from secret material. Deny direct client access to secret storage.
- Audit actor, company, timestamp and operation without recording secrets or health data.
- Support revocation, replacement and deletion. Require tenant isolation tests and restricted-environment transmission tests before enabling upload.
- Production transmission remains disabled until end-to-end verification.
