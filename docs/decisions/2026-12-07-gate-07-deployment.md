# Gate 0.7 — Deployment and Environments

> Superseded in part by `2026-12-07-spec-proxy-nginx.md`: the production proxy is Nginx, not Caddy. Hosting, environments, and backups are unchanged.

| Field | Content |
| --- | --- |
| **Decision** | **Docker Compose on a single VPS** with Caddy for TLS, separate staging and production compose projects, attachments on a backed-up volume. |
| **Date** | 2026-12-07 |
| **Question** | Q-08 |
| **Decider** | Tech Lead (project owner) |

## Reason

The product is an internal helpdesk with a three-person team and no stated high-availability requirement (finding F-08). One VPS with Docker Compose is reproducible, cheap, and keeps every runtime (Bun app, PostgreSQL 17, Caddy) in a single observable place. Caddy provides automatic TLS. This matches the modular-monolith decision and avoids a platform abstraction the team does not need.

## Decision detail

### Topology

- One VPS runs Docker Compose with three services:
  - `app` — Elysia on Bun, internal port 3000.
  - `db` — PostgreSQL 17 with a named volume; not published to the host.
  - `proxy` — Caddy, publishing 80/443, TLS certificates, security headers, forwarding to `app`.
- Attachments live on a named volume mounted into `app` and are served only through an authenticated, scope-checked endpoint (never a public static directory).
- Only 80/443 are open; SSH is key-only; the database port is never exposed publicly.

### Environments

| Environment | Where | Purpose |
| --- | --- | --- |
| dev | Developer machine | `docker compose -f compose.yaml -f compose.dev.yaml`, hot reload, seed data |
| staging | VPS, separate compose project + separate database | UAT with the BA, migration rehearsal, release smoke test |
| prod | VPS, separate compose project + separate database | Live internal system |

- Each environment has its own `.env` file, never committed. `.env.example` documents required variables.

### Release path

1. Pull request: typecheck, lint, unit/integration tests, build.
2. Merge to `main`: build the app image, tag it with the commit SHA, push to GHCR.
3. Deploy staging: pull image, run `drizzle-kit migrate`, restart, smoke test.
4. Promote to production: manual approval, same image tag, backup first, migrate, restart, smoke test.
5. Rollback: redeploy the previous image tag and restore the pre-migration database backup when a migration is destructive.

### Operational endpoints

- `GET /healthz` — liveness only; returns 200 while the process is alive; no dependency checks, no secrets.
- `GET /readyz` — readiness; checks database connectivity and that pending migrations are applied.
- `POST /__test/reset-state` — test-only; registered **only** when `APP_ENV` is `dev` or `test`, additionally protected by a test token, and **never registered in staging or production**. The route module must refuse to load when `APP_ENV` is anything else.

### Backup and restore

- `pg_dump` daily plus the attachments volume, pushed off-box to S3-compatible storage with `restic` or `rclone`.
- Retention: 14 daily, 8 weekly, 6 monthly.
- A restore drill is documented and executed before the first production release, then quarterly.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Managed PaaS + S3 | Less ops and managed backups, but recurring cost and vendor lock-in for an internal tool with modest uptime needs. |
| Kubernetes | High availability and autoscaling at an operational cost disproportionate to three developers. |
| Bare metal + systemd | Low overhead, but manual setup and weaker reproducibility across environments. |

## Challenge (presented before closing)

A single VPS is a single point of failure: hardware or provider failure takes the app down until restore. The Tech Lead accepted this risk because the system is internal, and mitigated it with off-box backups, tested restores, and a documented rollback. No automatic failover is claimed.

## Consequences and assumptions

- [ASSUMED Q-08] VPS baseline: 2 vCPU, 4 GB RAM, 40 GB SSD; revisit with real usage.
- [ASSUMED Q-09] Domain and subdomains (`app` / `staging`) are not yet supplied; TLS and CORS values depend on them.
- Rate limiting from Gate 0.6 is in-memory, acceptable because production runs a single app instance; scaling out later requires a shared limiter.
- Logs go to container stdout with rotation; no external error-tracking service is introduced in MVP.
