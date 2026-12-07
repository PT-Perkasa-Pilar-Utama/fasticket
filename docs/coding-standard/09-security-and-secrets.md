# 09 — Security and Secrets

Control IDs refer to `../technical-specs/07-security.md`.

## 9. Configuration

### 9.1 One validated environment module

Read environment variables only in `apps/api/src/shared/env.ts`. It validates required values and exports one frozen object. No raw `Bun.env` elsewhere.

~~~ts
// Correct
import { env } from "../shared/env";
const url = env.DATABASE_URL;

// Incorrect
const url = Bun.env.DATABASE_URL;
~~~

### 9.2 No secrets in the repository or logs

Never commit `.env`, keys, tokens, or passwords. Never log a cookie, session token, reset token, password, or full auth request body. Audit metadata excludes secrets.

## 9.3 Input and Output

### 9.3.1 Validate every boundary

Parse request bodies, query strings, and form data with TypeBox. Reject unknown fields. Trust the parsed value inside the service.

### 9.3.2 Parameterize every query

Use Drizzle or bound parameters. Never interpolate a value into SQL text.

~~~ts
// Correct
sql`select * from tickets where id = ${id}`;

// Incorrect
sql.raw("select * from tickets where id = '" + id + "'");
~~~

### 9.3.3 Escape output by default

Solid escapes text. `innerHTML` is forbidden. CSP blocks inline scripts.

## 9.4 Authorization

### 9.4.1 Guard every protected route

Apply `requirePermission(module, action)` before the service call. A route without a guard is a defect unless it is explicitly public.

### 9.4.2 Apply row scope everywhere

List, detail, dashboard, ticket-code search, comment, attachment download, and report queries use the one scope helper. A client-supplied ID never widens scope.

### 9.4.3 Return not found for out-of-scope rows

Use `404 NOT_FOUND` for a row outside the actor's scope. Do not reveal existence with `403`.

### 9.4.4 Enforce the state machine in the service

Every transition checks the actor, the current status, and the guard. The API cannot jump states even if the UI is bypassed.

## 9.5 Sessions and Passwords

- Hash passwords with Argon2id through `Bun.password` (SEC-29).
- Enforce 8 to 128 characters; no forced composition rules (SEC-30).
- Store only SHA-256 hashes of session and reset tokens (SEC-25).
- Cookies are HttpOnly, Secure in production, SameSite=Lax (SEC-31).
- Rotate the session token on login and revoke all sessions on reset, delete, or role change (SEC-40, SEC-32).
- Return identical errors for unknown user and wrong password (SEC-39).

## 9.6 Uploads

Sniff content, allow only JPEG and PNG, cap the combined size at 10 MB, store a random key outside the web root, and serve only through the authenticated download route (SEC-18 to SEC-21).

## 9.7 Transport and Proxy

- TLS terminates at Nginx; the API is not published (SEC-01, SEC-06).
- Nginx overwrites `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` (SEC-07).
- `TRUST_PROXY=true` only behind Nginx (SEC-07).
- `client_max_body_size 15m` at the proxy, 10 MB in the app (SEC-08, SEC-21).

## 9.8 CSRF, CORS, and Rate Limits

- SameSite=Lax plus `Origin`/`Referer` validation on mutating requests (SEC-36).
- CORS allowlist with credentials, no wildcard (SEC-37).
- Login 10 per 15 minutes per IP and username; register 5 per hour per IP; forgot 3 per 15 minutes per email and IP (SEC-38).

## 9.9 Operational Endpoints

- `/healthz` is public liveness only (SEC-41).
- `/readyz` reports dependency status without secrets (SEC-42).
- `/__test/reset-state` is registered only when `APP_ENV` is dev, test, or staging, requires `x-reset-token`, and is absent in production (SEC-43). Gating happens at route registration.

## 9.10 Auditing

Record auth, user, role, master-data, ticket, and workflow events. Audit rows are append-only, contain no secrets, and are retained for 24 months (SEC-27, SEC-28).