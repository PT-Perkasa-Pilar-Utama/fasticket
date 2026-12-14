# Deployment Plan — FasTicket

**Version:** 2.0
**Date:** 2026-12-14
**Author:** Tech Lead  
**Status:** Approved
**Phase:** Release preparation

## 1. Scope

FasTicket runs on one VPS with Docker Compose: Nginx, the Elysia API on Bun, and PostgreSQL 17. Staging and production are separate compose projects with separate databases and upload volumes. Attachments live on a Docker volume; backups go off-box.

This plan covers the first deploy, release updates, rollback, database reset, and backup/restore. It does not cover feature work. Internal release blockers are closed: the API image has a migration stage and runs as a non-root user, Compose carries every required SMTP and database variable, the proxy has a TLS configuration, and CI builds both image targets and validates both compose files.

The remaining dependencies are external: DNS, TLS certificates, SMTP credentials, and BA UAT sign-off.

## 2. Environments

| Environment | APP_ENV | Compose files | Database | Purpose |
| --- | --- | --- | --- | --- |
| dev | dev | `infra/compose.yaml` + `infra/compose.dev.yaml` | localhost:5433 | Local development |
| staging | staging | `infra/compose.yaml` + `infra/compose.prod.yaml`, project `fasticket-staging` | its own `db-data` volume | UAT with the BA and release rehearsal |
| production | production | `infra/compose.yaml` + `infra/compose.prod.yaml`, project `fasticket` | its own `db-data` volume | Live internal system |

Create one `.env` per host. Never commit it. The staging and production files must set every variable marked required in section 4.

## 3. Pre-Deploy Checklist

- [ ] VPS baseline: 2 vCPU, 4 GB RAM, 40 GB SSD (`[ASSUMED Q-08]`).
- [ ] Docker Engine 29+ and Compose v2.24+ installed; only 80, 443, and SSH are reachable.
- [ ] DNS A record points to the VPS; the staging subdomain points to the staging instance.
- [ ] TLS certificate and key exist on the host as `fullchain.pem` and `privkey.pem`; renewal is automated.
- [ ] SMTP credentials are available (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
- [ ] Off-box backup bucket and credentials are available.
- [ ] `main` is green in CI: `quality`, `shared`, `api`, `web`, `image`.
- [ ] `.env` is created from `.env.example`; no secret is committed.
- [ ] `SEED_ADMIN_PASSWORD` is a strong value; the default `Admin123!` is never used in production.
- [ ] `docker compose ... config` passes on the target host with that host's `.env`.

## 4. Environment Matrix

| Variable | Required in staging/production | Example | Notes |
| --- | --- | --- | --- |
| `APP_ENV` | yes | `production` | `production` or `staging` |
| `POSTGRES_PASSWORD` | yes | random 32+ chars | Used by `db`, `api`, and `migrate` |
| `DATABASE_URL` | derived by compose | `postgres://fasticket:<password>@db:5432/fasticket` | Do not point at `localhost` inside compose |
| `APP_DOMAIN` | yes | `fasticket.ppu.co.id` | Used for `APP_URL` and `CORS_ORIGINS` |
| `SESSION_TTL_DAYS` | no | `7` | Sliding session lifetime |
| `PASSWORD_RESET_TTL_MINUTES` | no | `30` | Reset link lifetime |
| `SESSION_COOKIE_SECURE` | yes | `true` | Must be `true` behind TLS |
| `CORS_ORIGINS` | yes | `https://fasticket.ppu.co.id` | Derived from `APP_DOMAIN` by `compose.prod.yaml` |
| `APP_URL` | yes | `https://fasticket.ppu.co.id` | Used in reset links |
| `TRUST_PROXY` | yes | `true` | Only behind Nginx |
| `UPLOAD_DIR` | yes | `/data/uploads` | Named volume mount |
| `SMTP_HOST` | yes | `smtp.ppu.co.id` | Company relay |
| `SMTP_PORT` | yes | `587` | STARTTLS |
| `SMTP_USER` | yes | `no-reply@ppu.co.id` | Authenticated relay |
| `SMTP_PASS` | yes | secret | Never commit |
| `SMTP_FROM` | yes | `no-reply@ppu.co.id` | Must align with SPF/DKIM |
| `SEED_ADMIN_USERNAME` | yes for first seed | `admin` | Used only by the seed command |
| `SEED_ADMIN_EMAIL` | yes for first seed | `admin@ppu.co.id` | Used only by the seed command |
| `SEED_ADMIN_PASSWORD` | yes for first seed | strong secret | Never reuse the development password |
| `TLS_CERT_DIR` | yes | `/etc/letsencrypt/live/fasticket.ppu.co.id` | Directory with `fullchain.pem` and `privkey.pem` |
| `RESET_STATE_TOKEN` | no | unset | Reset route is disabled in production |

`compose.prod.yaml` uses `${VAR:?message}` for `POSTGRES_PASSWORD`, `APP_DOMAIN`, `SMTP_*`, `TLS_CERT_DIR`, and the seed password. A missing value stops the deploy before a container starts.

## 5. First Deploy

### 5.1 Prepare the release

~~~bash
git clone https://github.com/PT-Perkasa-Pilar-Utama/fasticket.git /srv/fasticket
cd /srv/fasticket
git fetch --tags
git checkout v1.0.0-mvp
bun install --frozen-lockfile
bun run build
~~~

`bun run build` produces `apps/web/dist`, which Nginx serves.

### 5.2 Configure environment

Create `/srv/fasticket/.env` with the values from section 4. The production file must include at least:

~~~text
APP_ENV=production
POSTGRES_PASSWORD=<strong-password>
APP_DOMAIN=fasticket.ppu.co.id
SESSION_TTL_DAYS=7
PASSWORD_RESET_TTL_MINUTES=30
SESSION_COOKIE_SECURE=true
CORS_ORIGINS=https://fasticket.ppu.co.id
APP_URL=https://fasticket.ppu.co.id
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
TLS_CERT_DIR=/etc/letsencrypt/live/fasticket.ppu.co.id
~~~

`RESET_STATE_TOKEN` is intentionally absent in production.

### 5.3 Validate the stack

~~~bash
docker compose -f infra/compose.yaml -f infra/compose.prod.yaml config > /dev/null
~~~

The command must exit 0. It fails fast when a required variable is missing.

### 5.4 Build and start

~~~bash
docker compose -f infra/compose.yaml -f infra/compose.prod.yaml up -d --build
docker compose -f infra/compose.yaml -f infra/compose.prod.yaml ps
~~~

The proxy publishes 80 and 443. The API and database are not published. The API runs as uid 10001 with `no-new-privileges` and a dropped capability set.

### 5.5 Migrate and seed

Run migrations through the dedicated `migrate` image. The runtime API image does not contain `drizzle-kit`.

~~~bash
docker compose -f infra/compose.yaml -f infra/compose.prod.yaml \
  --profile tools run --rm migrate

docker compose -f infra/compose.yaml -f infra/compose.prod.yaml \
  --profile tools run --rm migrate bun src/shared/db/seed.ts
~~~

The seed creates the Admin, four roles, permissions, divisions, projects, and categories. It does not create demo tickets or demo users. Run it once, then remove `SEED_ADMIN_PASSWORD` from the host environment if the process environment is shared.

### 5.6 TLS

`compose.prod.yaml` mounts `infra/nginx.ssl.conf` and `TLS_CERT_DIR` at `/etc/nginx/certs`. The config listens on 443, redirects 80 to 443, enables HSTS, and terminates TLS 1.2/1.3. Certificate renewal is owned by the host (certbot or the hosting provider) and must reload or restart the proxy after renewal.

Verify the config before exposing it:

~~~bash
docker compose -f infra/compose.yaml -f infra/compose.prod.yaml \
  exec proxy nginx -t
~~~

### 5.7 Smoke test

~~~bash
curl -fsS https://fasticket.ppu.co.id/healthz
curl -fsS https://fasticket.ppu.co.id/readyz
curl -fsS -I https://fasticket.ppu.co.id/
curl -fsS -I http://fasticket.ppu.co.id/
~~~

Expected: `/healthz` returns `{"status":"ok"}`, `/readyz` returns ready with database and storage checks, `/` returns the SPA, and HTTP returns a 301 to HTTPS.

### 5.8 Forgot-password check

1. Open `/forgot-password` and submit a registered email.
2. Confirm the SMTP relay accepted the message and the link uses `APP_URL`.
3. Open the link, set a new password, and log in.
4. Reuse the same link and confirm `INVALID_OR_EXPIRED_TOKEN`.

If the relay rejects the message, check `docker compose logs api` for the SMTP error and verify TLS/STARTTLS and credentials. The API requires TLS for authenticated relays outside local Mailpit.

## 6. Release Updates

1. Merge the card PR into `dev`; verify CI, including the `image` job.
2. Promote `dev` to `main` after the checkpoint and tag the release.
3. On the VPS: `git fetch --tags && git checkout <release-tag>`.
4. Back up the database and uploads volume.
5. Run the `migrate` service.
6. Rebuild and restart: `docker compose ... up -d --build`.
7. Run the smoke test and check logs.

## 7. Rollback

1. Redeploy the previous tag.
2. If the migration was destructive, restore the pre-migration database backup.
3. Restart the stack and rerun the smoke test.
4. Record the rollback in the deployment notes.

Nginx configuration changes follow the same rule: keep the previous config and restore it if the new one fails.

## 8. Database Reset

- Dev and staging: `POST /__test/reset-state` with `x-reset-token` and `{"profile":"dev"|"qa"}`. The route is absent in production.
- Production: never reset. Restore from the pre-release backup instead.
- Manual dev reset: stop the API, drop and recreate the schema, run migrate and seed.

## 9. Backup and Restore

| Item | Method | Retention |
| --- | --- | --- |
| Database | `pg_dump` daily | 14 daily, 8 weekly, 6 monthly |
| Attachments | Snapshot of the `uploads-data` volume | same as database |
| Compose, Nginx, and `.env` template | Copy to the backup repository; never copy secrets in plain text | same as database |
| Off-box | restic or rclone to S3-compatible storage | provider retention plus policy |

Database backup:

~~~bash
docker compose -f infra/compose.yaml -f infra/compose.prod.yaml \
  exec -T db pg_dump -U fasticket -d fasticket | gzip > fasticket-$(date +%F).sql.gz
~~~

Uploads backup:

~~~bash
docker run --rm -v fasticket_uploads-data:/data:ro -v "$PWD":/backup alpine \
  tar czf /backup/uploads-$(date +%F).tar.gz -C /data .
~~~

Restore drill: restore to a fresh VPS before the first production release, then quarterly. RPO 24 hours; RTO 4 hours. A drill is complete only when the restored API passes `/readyz` and the smoke test.

## 10. Monitoring and Logs

- Host probe calls `/healthz` every minute and `/readyz` every five minutes.
- Docker healthchecks cover `db`, `api`, and the proxy config.
- Docker logs are the primary log source; rotate them.
- Alert on probe failure, disk above 80%, and backup failure.
- Slow queries above 200 ms are logged by PostgreSQL.

## 11. Security

- Only 80 and 443 are public; SSH is key-only.
- The database and API are not published.
- Secrets live in the host environment or a secret store, never in Git.
- The API image runs as a non-root user with `no-new-privileges`.
- HSTS is enabled after TLS verification.
- `TRUST_PROXY=true` only behind Nginx.
- The repository is private; the BA workbook is local-only.

## 12. External Dependencies

1. Production and staging domains and DNS records.
2. TLS certificates and automated renewal.
3. SMTP credentials and SPF/DKIM alignment.
4. BA UAT sign-off.

No internal engineering blocker remains for the first deploy. Staging deploy, TLS/SMTP verification, backup/restore drill, and BA UAT are external gates recorded in the release checklist.