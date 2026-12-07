# 11 — Environment Configuration

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 11.1 Environments

| Environment | Purpose | Compose | Reset endpoint |
| --- | --- | --- | --- |
| dev | Local development and seed data | `compose.yaml` + `compose.dev.yaml`, DB port 5433 | Registered with token |
| test | Automated API and e2e tests | Test harness, temporary DB | Registered with token |
| staging | UAT with the BA and release rehearsal | Separate compose project, separate DB | Registered with token |
| production | Live internal system | Separate compose project, separate DB | **Absent**, route not registered |

`APP_ENV` accepts `dev`, `test`, `staging`, and `production`. Staging is the UAT environment; there is no separate SIT or UAT value in the runtime.

## 11.2 Variables

| Variable | Required | Dev | Staging | Production | Notes |
| --- | --- | --- | --- | --- | --- |
| APP_ENV | yes | dev | staging | production | Controls reset route and secure cookies |
| PORT | no | 3000 | 3000 | 3000 | API listen port |
| DATABASE_URL | yes | `postgres://fasticket:fasticket@localhost:5433/fasticket` | `postgres://...@db:5432/fasticket` | same as staging | Never logged |
| POSTGRES_PASSWORD | compose | fasticket | secret | secret | Used by the db container |
| SESSION_TTL_DAYS | no | 7 | 7 | 7 | Sliding window |
| PASSWORD_RESET_TTL_MINUTES | no | 30 | 30 | 30 | Single-use link |
| SESSION_COOKIE_SECURE | no | false | true | true | Must be true behind TLS |
| CORS_ORIGINS | yes | `http://localhost:5173` | `https://staging.<domain>` | `https://app.<domain>` | Comma-separated allowlist |
| APP_URL | yes | `http://localhost:5173` | staging URL | production URL | Builds reset links |
| TRUST_PROXY | yes | false | true | true | True only behind Nginx |
| UPLOAD_DIR | yes | `./.uploads` | `/data/uploads` | `/data/uploads` | Attachment volume |
| SEED_PROFILE | no | dev | qa | n/a | Selects seed data for reset |
| RESET_STATE_TOKEN | non-prod | dev-token | random | **absent** | Header `x-reset-token` |
| SMTP_HOST | yes | mailpit | smtp.company | smtp.company | |
| SMTP_PORT | yes | 1025 | 587 | 587 | |
| SMTP_USER | staging/prod | empty | relay user | relay user | |
| SMTP_PASS | staging/prod | empty | secret | secret | |
| SMTP_FROM | yes | `no-reply@fasticket.local` | `no-reply@ppu.co.id` | `no-reply@ppu.co.id` | |
| BACKUP_REPOSITORY | staging/prod | empty | restic repo | restic repo | Ops, not API |
| BACKUP_PASSWORD | staging/prod | empty | secret | secret | Ops, not API |

## 11.3 Reset Endpoint Gating

~~~ts
const resetEnabled =
  env.APP_ENV === "dev" || env.APP_ENV === "test" || env.APP_ENV === "staging";

if (resetEnabled) {
  app.post("/__test/reset-state", resetStateHandler);
}
~~~

The handler also checks `x-reset-token` against `RESET_STATE_TOKEN`. In production the route is not registered, so a request receives 404 even with a valid token.

## 11.4 Compose Services

| Service | Dev | Staging | Production |
| --- | --- | --- | --- |
| db | postgres:17-alpine, port 5433 exposed | internal only | internal only |
| api | run on host with `bun run dev:api` | container | container |
| proxy | optional Caddy or none | nginx container | nginx container |
| mailpit | yes | no | no |

## 11.5 Secrets

- `.env` is gitignored; `.env.example` documents every key with safe values.
- Staging and production secrets live in the host environment or a secret manager, not in Git.
- Rotating `DATABASE_URL`, `SMTP_PASS`, or `RESET_STATE_TOKEN` requires a restart of the API container.
- Rotating a session signing secret is not applicable because sessions are opaque and hashed.

## 11.6 Domain Names

`[ASSUMED Q-09]` The production domain and staging subdomain are not supplied yet. The compose and Nginx templates use placeholders; the deployment plan must replace them before the first release.