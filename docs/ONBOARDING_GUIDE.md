# Onboarding Guide — FasTicket

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Active  
**Phase:** Build

Panduan ini membawa developer baru dari clone sampai siap mengambil card pertama.

## 0. Current Implementation Status

The in-scope MVP is implemented. After setup, verify:

- `/healthz` and `/readyz`
- login at `http://localhost:5173/login`
- the ticket list, dashboard, audit screen, and password reset flow
- Mailpit at `http://localhost:8025`

The seed creates the admin and master data. The live E2E fixtures create their own User, Agent, and Head of Division accounts in a disposable database, so a manual demo should create those users through the Admin screen or use the live suite.

## 1. Prerequisites

- **Bun 1.4.3** atau lebih baru.
- **Git**.
- **Docker Desktop** untuk PostgreSQL 17 dan Mailpit.
- Editor dengan dukungan TypeScript; Biome menjalankan lint dan format.
- Akses ke repo private `PT-Perkasa-Pilar-Utama/fasticket`.

## 2. Clone and Install

```bash
git clone https://github.com/PT-Perkasa-Pilar-Utama/fasticket.git
cd fasticket
git checkout dev
bun install
```

`main` adalah branch rilis; `dev` adalah branch integrasi harian. Semua card bercabang dari `dev`.

## 3. Environment

```bash
cp .env.example .env
# Windows: copy .env.example .env
```

Nilai development penting:

| Variable | Value |
| --- | --- |
| `APP_ENV` | `dev` |
| `DATABASE_URL` | `postgres://fasticket:fasticket@localhost:5433/fasticket` |
| `SESSION_COOKIE_SECURE` | `false` |
| `CORS_ORIGINS` | `http://localhost:5173` |
| `SMTP_HOST` / `SMTP_PORT` | `localhost` / `1025` |
| `UPLOAD_DIR` | `./.uploads` |

Jangan commit `.env`.

## 4. Database and Mailpit

```bash
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml up -d db mailpit
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml ps

bun run db:migrate
bun run db:seed
```

PostgreSQL terekspos di host port **5433** (bukan 5432) untuk menghindari konflik dengan PostgreSQL lokal. Mailpit: SMTP `1025`, Web UI `http://localhost:8025`.

Seeder development membuat:

| Item | Value |
| --- | --- |
| Admin | `admin` / `Admin123!` |
| Roles | Admin, User, Agent, Head of Division |
| Permissions | 33 keys |
| Divisions | 6 |
| Projects | 2 |
| Categories | 4 |

Ganti password admin sebelum staging atau production.

## 5. Run

Dua terminal:

```bash
bun run dev:api     # http://localhost:3000
bun run dev:web     # http://localhost:5173
```

Health:

```bash
curl http://localhost:3000/healthz
curl http://localhost:3000/readyz
```

Vite mem-proxy `/api` ke port 3000, sehingga browser memakai satu origin saat development.

## 6. Repository Tour

| Path | Isi |
| --- | --- |
| `apps/api/src/modules/` | identity, users, organization, tickets, workflow, notifications, audit, reporting |
| `apps/api/src/shared/` | env, database client, domain events |
| `apps/api/drizzle/` | migrasi dan metadata |
| `apps/web/src/routes/` | halaman |
| `apps/web/src/components/` | komponen UI |
| `apps/web/src/lib/` | Eden client, query keys, form adapter |
| `packages/shared/` | constants, schema TypeBox, tipe lintas track |
| `infra/` | compose, Dockerfile, Nginx |
| `docs/` | business, technical, API, board, standards, decisions |

Baca `CLAUDE.md` untuk aturan proyek, `docs/GLOSSARY.md` untuk istilah, dan `docs/technical-specs/03-repository-structure.md` untuk aturan layering.

## 7. Roles and Lifecycle

- **User** membuat tiket dan mengonfirmasi Done.
- **Agent** mengerjakan tiket yang di-assign, komentar, Pending, Fixed.
- **Head of Division** acknowledge, priority, assign Agent di divisinya, Pending/Fixed.
- **Admin** mengelola user, role, divisi, project, kategori, audit, dan semua tiket.

Lifecycle: Open → Acknowledged → In Progress → Pending → Fixed → Done.

## 8. Card Workflow

1. Baca `docs/task-breakdown/sprint-1.md`; setiap US in-scope punya satu card BE dan satu card FE. Workflow (US-19) out of scope.
2. Ambil card sesuai owner; jangan ambil card orang lain tanpa konfirmasi TL.
3. Branch dari `dev`: `<type>/<CARD-ID>-<slug>`.
4. Implementasi, tulis test, dan jalankan quality gate.
5. Commit dengan `Refs:` dan `AC:`.
6. Ajukan PR ke `dev` memakai `.github/PULL_REQUEST_TEMPLATE.md`.
7. Setelah merge, update status operasi di `docs/api-specs/_index.md` menjadi `OK`.
8. TL mempromosikan `dev` ke `main` setelah verifikasi.

Quality gate:

```bash
bun run typecheck
bun run lint
bun run format:check
bun run test
bun run build
bun run --cwd apps/api test:integration
bun run --cwd apps/web test:e2e:live
```

Atau sekaligus: `bun run check`. Pasang browser Playwright sekali dengan `bunx playwright install chromium`.

## 9. First-Day Checklist

- [ ] Clone, checkout `dev`, dan `bun install`.
- [ ] Salin `.env`, nyalakan DB + Mailpit, migrate, seed.
- [ ] Jalankan API dan web; cek `/healthz`, `/readyz`, dan Mailpit.
- [ ] Baca `CLAUDE.md`, `README.md`, `docs/GLOSSARY.md`.
- [ ] Baca `docs/task-breakdown/sprint-1.md`, `docs/coding-standard/`, `docs/code-review-checklist/`.
- [ ] Cek card pertama dengan TL dan buat branch.
- [ ] Buat PR kecil ke `dev`; minta review.

## 10. Common First-Run Issues

| Symptom | Fix |
| --- | --- |
| `password authentication failed` | Pastikan memakai port **5433**, bukan 5432 (PostgreSQL lokal bisa menempati 5432) |
| `EADDRINUSE :3000` | Hentikan proses API lain atau ganti `PORT` |
| DB tidak sehat | `docker compose ... ps`, lalu cek log `docker compose ... logs db` |
| Cookie tidak terkirim | `SESSION_COOKIE_SECURE=false` di dev; akses lewat `http://localhost:5173` |
| Mailpit kosong | Pastikan `SMTP_HOST=localhost`, `SMTP_PORT=1025`, dan service `mailpit` hidup |
| Lint gagal | `bun run format` lalu ulangi `bun run lint` |

Troubleshooting lengkap ada di `docs/TROUBLESHOOTING_GUIDE.md`.