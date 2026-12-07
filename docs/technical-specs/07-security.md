# 07 — Security

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 7.1 Threat Model

| Boundary | Threats | Controls |
| --- | --- | --- |
| Browser to Nginx | TLS downgrade, clickjacking, XSS, MIME sniffing | TLS 1.2/1.3, HSTS after verification, CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` (SEC-01 to SEC-05) |
| Nginx to API | Header spoofing, oversized upload, slowloris | API not published, proxy sets and overwrites forwarded headers, `client_max_body_size 15m`, timeouts (SEC-06 to SEC-08) |
| API to database | SQL injection, credential theft, over-privileged account | Parameterized Drizzle queries, least-privilege DB user, secrets from environment (SEC-09 to SEC-11) |
| API to SMTP | Credential exposure, header injection, phishing content | TLS transport, fixed templates, recipient from user record only, no user-controlled headers (SEC-12, SEC-13) |
| Admin surface | Privilege escalation, self-delete, CSRF, stale permissions | Permission guard, self-delete block, Origin check, session revocation on role change (SEC-14 to SEC-17) |
| File upload | Polyglot files, path traversal, stored XSS, disk exhaustion | MIME sniffing, extension allowlist, random storage key, 10 MB total, `Content-Disposition: attachment` (SEC-18 to SEC-21) |
| Session | Theft, fixation, replay, enumeration | HttpOnly/Secure/SameSite cookie, CSPRNG token, rotation on login, SHA-256 at rest, generic errors (SEC-22 to SEC-26) |
| Audit | Tampering, secret leakage | Append-only table, no update/delete API, redaction, 24-month retention (SEC-27, SEC-28) |

## 7.2 Authentication and Authorization

| Control | Implementation | ID |
| --- | --- | --- |
| Password hashing | Argon2id through `Bun.password`, per-password salt | SEC-29 |
| Password policy | Minimum 8 characters, maximum 128, no forced composition rules | SEC-30 |
| Session cookie | `ft_session`, HttpOnly, Secure in production, SameSite=Lax, path `/` | SEC-31 |
| Session lookup | Indexed SHA-256 hash; sliding TTL 7 days; revoke all on reset/delete | SEC-32 |
| Permission guard | `requirePermission(module, action)` reads the role matrix per request | SEC-33 |
| Row scope | One helper applied to list, detail, dashboard, search, download | SEC-34 |
| State machine guard | Backend transition function; illegal moves rejected | SEC-35 |
| CSRF | SameSite=Lax plus `Origin`/`Referer` allowlist on mutating requests | SEC-36 |
| CORS | Explicit allowlist with `credentials: true`; no wildcard | SEC-37 |
| Rate limiting | Login 10 per 15 minutes per IP and username; register 5 per hour per IP; forgot-password 3 per 15 minutes per email and IP | SEC-38 |
| Enumeration defense | Login and reset return identical messages for unknown and known accounts | SEC-39 |
| Session rotation | New token on login; old token deleted | SEC-40 |

## 7.3 Transport and Headers

- Nginx terminates TLS. Certificates come from certbot or the hosting provider, with automated renewal.
- HSTS is enabled only after TLS is verified.
- CSP for the SPA: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- API responses carry `Cache-Control: no-store` for authenticated data.

## 7.4 Input and Output

| Risk | Control |
| --- | --- |
| SQL injection | Drizzle parameterized queries; no string interpolation into SQL; raw SQL only with bound parameters |
| XSS | Solid escapes text; `innerHTML` is forbidden; CSP blocks inline scripts |
| Path traversal | Storage keys are generated UUIDs, never user file names |
| Mass assignment | Explicit input schemas; unknown fields rejected |
| Oversized JSON | Request body limit at Nginx and Elysia |
| Open redirect | No user-supplied redirect targets; reset link uses `APP_URL` |
| SSRF | No user-supplied URLs are fetched |

## 7.5 File Upload

1. Nginx limits the request to 15 MB.
2. The API rejects if the accumulated total exceeds 10 MB or the count is zero.
3. The API sniffs the content type and accepts only `image/jpeg` and `image/png`.
4. The stored name is a UUID plus the sniffed extension; the original name is metadata only.
5. Files are written outside the web root and served only through an authenticated download route with row scope.
6. `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` are set on download.
7. Orphan files from failed transactions are removed by a cleanup job.

## 7.6 Operational Endpoint Policy

| Endpoint | Policy | ID |
| --- | --- | --- |
| `/healthz` | Public, liveness only, no dependency details | SEC-41 |
| `/readyz` | Public, dependency status with no secrets; 503 when database or storage fails | SEC-42 |
| `/__test/reset-state` | Registered only when `APP_ENV` is dev, test, or staging (UAT); requires `x-reset-token`; absent in production | SEC-43 |

The reset route is gated at registration. Authorization alone is not enough because the route must not exist in production.

## 7.7 Secrets and Logging

- Secrets live in environment variables or a host secret store; `.env` is gitignored.
- `SESSION_SECRET` is not needed for opaque tokens; `RESET_STATE_TOKEN`, `SMTP_PASS`, and `DATABASE_URL` are required.
- Logs never include passwords, raw session tokens, reset tokens, cookies, or full request bodies for auth routes.
- Audit metadata excludes secrets.
- Backups are encrypted at rest by the off-box storage provider.

## 7.8 Dependency and Supply Chain

- `bun.lock` is committed and installs use `--frozen-lockfile` in CI.
- Production images are pinned by tag and digest.
- Dependencies are upgraded through PRs that run the full check.
- No package is added without a stated need and a version pin.

## 7.9 Residual Risks

| Risk | Acceptance |
| --- | --- |
| No MFA | Accepted for an internal MVP; revisit if the company policy requires it |
| No email verification | Self-registration is limited to the internal network; Admin can deactivate |
| In-memory rate limit | Correct only for one API instance; a shared limiter is required when scaling out |
| No antivirus on uploads | Images only, authenticated download, no execution; revisit if IT requires scanning |