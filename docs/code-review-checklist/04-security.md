# 04 — Security

One item per control in `../technical-specs/07-security.md`.

## Transport and Proxy

- [ ] SEC-01: TLS 1.2 or 1.3 terminates at Nginx. See [7.1](../technical-specs/07-security.md#71-threat-model).
- [ ] SEC-02: HSTS is enabled only after TLS is verified. See [7.3](../technical-specs/07-security.md#73-transport-and-headers).
- [ ] SEC-03: CSP is present and blocks inline scripts. See [7.3](../technical-specs/07-security.md#73-transport-and-headers).
- [ ] SEC-04: `X-Frame-Options: DENY` is set. See [7.3](../technical-specs/07-security.md#73-transport-and-headers).
- [ ] SEC-05: `X-Content-Type-Options: nosniff` is set on every response. See [7.3](../technical-specs/07-security.md#73-transport-and-headers).
- [ ] SEC-06: The API container is not published; only Nginx is public. See [7.1](../technical-specs/07-security.md#71-threat-model).
- [ ] SEC-07: Nginx overwrites `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto`; `TRUST_PROXY` is true only behind it. See [7.1](../technical-specs/07-security.md#71-threat-model).
- [ ] SEC-08: Nginx limits the body to 15 MB and sets request timeouts. See [7.1](../technical-specs/07-security.md#71-threat-model).

## Data and Secrets

- [ ] SEC-09: Every query is parameterized; no value is interpolated into SQL text. See [7.4](../technical-specs/07-security.md#74-input-and-output).
- [ ] SEC-10: The database user is least-privilege. See [7.1](../technical-specs/07-security.md#71-threat-model).
- [ ] SEC-11: Secrets come from the environment or a host secret store; none are committed. See [7.7](../technical-specs/07-security.md#77-secrets-and-logging).
- [ ] SEC-12: SMTP uses TLS. See [7.1](../technical-specs/07-security.md#71-threat-model).
- [ ] SEC-13: Email templates are fixed and the recipient comes only from the user record. See [7.1](../technical-specs/07-security.md#71-threat-model).

## Authorization

- [ ] SEC-14: Every protected route applies the permission guard. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-15: An Admin cannot delete their own account. See [7.1](../technical-specs/07-security.md#71-threat-model).
- [ ] SEC-16: Mutating requests validate `Origin` or `Referer`. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-17: A role or permission change revokes affected sessions. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-33: The permission guard reads the dynamic role matrix, not a hardcoded role check. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-34: Row scope is applied to list, detail, dashboard, search, comments, and download. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-35: Ticket transitions are validated by the backend state machine. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).

## Uploads

- [ ] SEC-18: File content is sniffed, not trusted from the declared type. See [7.5](../technical-specs/07-security.md#75-file-upload).
- [ ] SEC-19: Only JPEG and PNG are accepted. See [7.5](../technical-specs/07-security.md#75-file-upload).
- [ ] SEC-20: Storage keys are generated UUIDs, never user file names. See [7.5](../technical-specs/07-security.md#75-file-upload).
- [ ] SEC-21: The combined size is at most 10 MB and downloads use `Content-Disposition: attachment`. See [7.5](../technical-specs/07-security.md#75-file-upload).

## Sessions

- [ ] SEC-22: Session tokens are opaque and stored only as SHA-256 hashes. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-23: Tokens come from a CSPRNG with at least 32 bytes. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-24: The session token rotates on login. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-25: Reset tokens are hashed at rest and never logged. See [7.7](../technical-specs/07-security.md#77-secrets-and-logging).
- [ ] SEC-26: Login and reset errors are generic and do not reveal account existence. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-31: The cookie is HttpOnly, Secure in production, and SameSite=Lax. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-32: Session lookup is indexed and revocation works on reset, delete, and role change. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-40: A new login rotates the token and deletes the previous session. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).

## Passwords, CSRF, and Rate Limits

- [ ] SEC-29: Passwords use Argon2id. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-30: Passwords are 8 to 128 characters with no forced composition rules. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-36: CSRF is blocked by SameSite plus Origin/Referer checks. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-37: CORS uses an explicit allowlist with credentials enabled. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-38: Login, register, and forgot-password are rate limited. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).
- [ ] SEC-39: Unknown user and wrong password return the same error. See [7.2](../technical-specs/07-security.md#72-authentication-and-authorization).

## Audit and Operations

- [ ] SEC-27: Audit rows are append-only and written for the documented events. See [7.1](../technical-specs/07-security.md#71-threat-model).
- [ ] SEC-28: Audit metadata is redacted and retained for 24 months. See [7.7](../technical-specs/07-security.md#77-secrets-and-logging).
- [ ] SEC-41: `/healthz` reports liveness only. See [7.6](../technical-specs/07-security.md#76-operational-endpoint-policy).
- [ ] SEC-42: `/readyz` reports dependency status without secrets. See [7.6](../technical-specs/07-security.md#76-operational-endpoint-policy).
- [ ] SEC-43: `/__test/reset-state` is registered only in dev, test, or staging and is absent in production. See [7.6](../technical-specs/07-security.md#76-operational-endpoint-policy).