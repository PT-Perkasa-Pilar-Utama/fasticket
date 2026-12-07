# Deployment Plan — FasTicket

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft  
**Phase:** Release preparation

## 1. Scope

FasTicket runs on one VPS with Docker Compose: Nginx, the Elysia API on Bun, and PostgreSQL 17. Staging and production are separate compose projects with separate databases. Attachments live on a Docker volume; backups go off-box.

This plan covers the first deploy, release updates, rollback, database reset, and backup/restore. It does not cover feature work.

## 2. Environments

| Environment | APP_ENV | Compose | Database | Purpose |
| --- | --- | --- | --- | --- |
| dev | dev | `infra/compose.yaml` + `infra/compose.dev.yaml` | localhost:5433 | Local development |
| staging | staging | separate compose project | separate database | UAT with the BA and release rehearsal |
| production | production | separate compose project | separate database | Live internal system |

`[ASSUMED Q-09]` The production and staging domains are not supplied yet. Replace the placeholders before DNS and TLS are configured.

## 3. Pre-Deploy Checklist

- [ ] VPS baseline: 2 vCPU, 4 GB RAM, 40 GB SSD (`[ASSUMED Q-08]`).
- [ ] Docker Engine and Compose installed; only 80, 443, and SSH are reachable.
- [ ] DNS A record points to the VPS; the staging subdomain points to the staging instance.
- [ ] TLS certificates issued by certbot or the hosting provider; renewal automated.
- [ ] SMTP credentials from IT are available (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
- [ ] Off-box backup bucket and credentials are available.
- [ ] `main` is green in CI: `quality`, `shared`, `api`, `web`.
- [ ] Production `.env` is created from `.env.example`; no secret is committed.
- [ ] `SEED_ADMIN_PASSWORD` is a strong value; the default `Admin123!` is never used in production.
- [ ] Migration tooling is available for the production image. **Current gap:** `infra/api.Dockerfile` installs with `--production`, so `drizzle-kit` is absent from the runtime image. Fix one of: move `drizzle-kit` to dependencies, add a dedicated `migrate` build stage, or run migrations from a release workspace with dev dependencies. Do not run `bunx drizzle-kit` inside the production container.
- [ ] CI does not build or push an API image yet. Build on the VPS from the release tag, or add an image build job before the first deploy.

## 4. First Deploy

### 4.1 Prepare the release

~~~bash
git clone https://github.com/PT-Perkasa-Pilar-Utama/fasticket.git /srv/fasticket
cd /srv/fasticket
git checkout main
git pull origin main
bun install
bun run build
~~~

`bun run build` produces `apps/web/dist`, which Nginx serves.

### 4.2 Configure environment

Create `/srv/fasticket/.env` with production values:

~~~text
APP_ENV=production
PORT=3000
DATABASE_URL=postgres://fasticket:<strong-password>@db:5432/fasticket
POSTGRES_PASSWORD=<strong-password>
SESSION_TTL_DAYS=7
PASSWORD_RESET_TTL_MINUTES=30
SESSION_COOKIE_SECURE=true
CORS_ORIGINS=https://app.<domain>
APP_URL=https://app.<domain>
TRUST_PROXY=true
UPLOAD_DIR=/data/uploads
SMTP_HOST=<smtp-host>
SMTP_PORT=587
SMTP_USER=<smtp-user>
SMTP_PASS=<smtp-pass>
SMTP_FROM=no-reply@ppu.co.id
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_EMAIL=admin@ppu.co.id
SEED_ADMIN_PASSWORD=<strong-password>
~~~

`RESET_STATE_TOKEN` is intentionally absent in production.

### 4.3 Start the stack

~~~bash
docker compose -f infra/compose.yaml up -d --build
docker compose -f infra/compose.yaml ps
~~~

The `proxy` service mounts `infra/nginx.conf` and `../apps/web/dist`. The API and database are not published; only Nginx exposes 80/443.

### 4.4 Migrate and seed

Run migrations once, using the migration mechanism fixed in the pre-deploy checklist. Then seed the production baseline:

~~~bash
# Example only; use the migrate stage or release workspace chosen above.
bun run --cwd apps/api db:migrate

APP_ENV=production SEED_ADMIN_PASSWORD='<strong-password>' \
  bun run --cwd apps/api db:seed
~~~

The production seed creates the Admin, four roles, permissions, divisions, projects, and categories. It does not create demo tickets or demo users.

### 4.5 TLS

`infra/nginx.conf` listens on 80. For production, replace it with the 443 server block in `infra/nginx.ssl.conf.example`, mount the certificates, and redirect 80 to 443. Enable HSTS only after HTTPS is verified.

### 4.6 Smoke test

~~~bash
curl -fsS https://app.<domain>/healthz
curl -fsS https://app.<domain>/readyz
curl -fsS -I https://app.<domain>/
~~~

Expected: `/healthz` returns `{"status":"ok"}`, `/readyz` returns ready with database and storage checks, and `/` returns the SPA.

## 5. Release Updates

1. Merge the card PR into `dev`; verify CI.
2. Promote `dev` to `main` after the checkpoint.
3. On the VPS: `git fetch --tags && git checkout <release-tag>`.
4. Back up the database and uploads volume.
5. Apply migrations.
6. Rebuild and restart: `docker compose -f infra/compose.yaml up -d --build`.
7. Run the smoke test and check logs.

## 6. Rollback

1. Redeploy the previous image tag or previous commit.
2. If the migration was destructive, restore the pre-migration database backup.
3. Restart the stack and rerun the smoke test.
4. Record the rollback in the deployment notes.

Nginx configuration changes follow the same rule: keep the previous config and restore it if the new one fails.

## 7. Database Reset

- Dev and staging: `POST /__test/reset-state` with `x-reset-token` and `{"profile":"dev"|"qa"}`. The route is absent in production.
- Production: never reset. Restore from the pre-release backup instead.
- Manual dev reset: stop the API, drop and recreate the schema, run migrate and seed.

## 8. Backup and Restore

| Item | Method | Retention |
| --- | --- | --- |
| Database | `pg_dump` daily | 14 daily, 8 weekly, 6 monthly |
| Attachments | Snapshot of the uploads volume | same as database |
| Compose and Nginx config | Copy to the backup repository | same as database |
| Off-box | restic or rclone to S3-compatible storage | provider retention plus policy |

Restore drill: restore to a fresh VPS before the first production release, then quarterly. RPO 24 hours; RTO 4 hours.

## 9. Monitoring and Logs

- Host probe calls `/healthz` every minute and `/readyz` every five minutes.
- Docker logs are the primary log source; rotate them.
- Alert on probe failure, disk above 80%, and backup failure.
- Slow queries above 200 ms are logged by PostgreSQL.

## 10. Security

- Only 80 and 443 are public; SSH is key-only.
- The database and API are not published.
- Secrets live in the host environment or a secret store, never in Git.
- The repository is private; the BA workbook is local-only.
- HSTS is enabled after TLS verification.
- `TRUST_PROXY=true` only behind Nginx.

## 11. Known Gaps Before First Release

1. Migration tooling is not in the production image (see pre-deploy checklist).
2. CI does not build or push the API image.
3. Domains and TLS certificates are not supplied.
4. SMTP credentials and SPF/DKIM alignment depend on IT.
5. No external error tracking or APM; logs and probes are the only observability.