# FasTicket

Aplikasi internal **PT. Perkasa Pilar Utama** (Product ID: **PRD-009**) untuk mengelola permintaan dukungan internal dalam satu alur tiket: pembuat mengirim tiket ke divisi tujuan, Head of Division mengakui dan menugaskan Agent, Agent memproses sampai Fixed, lalu pembuat mengonfirmasi Done. Sistem mencakup role dan permission dinamis, komentar, attachment, notifikasi in-app, dashboard, monitoring kode tiket, dan audit trail.

<table>
  <tr>
    <td align="center"><a href="https://github.com/aryanibos"><img src="https://avatars.githubusercontent.com/u/93307409?v=4" width="64" alt="aryanibos"/><br/><sub><b>Arya</b></sub></a><br/><sub>Tech Lead</sub></td>
    <td align="center"><a href="https://github.com/Derrr805"><img src="https://avatars.githubusercontent.com/u/202590901?v=4" width="64" alt="Derrr805"/><br/><sub><b>Darrel</b></sub></a><br/><sub>Frontend</sub></td>
    <td align="center"><a href="https://github.com/NasiHangat"><img src="https://avatars.githubusercontent.com/u/167967672?v=4" width="64" alt="NasiHangat"/><br/><sub><b>Azis</b></sub></a><br/><sub>Frontend</sub></td>
    <td align="center"><a href="https://github.com/InIRaden"><img src="https://avatars.githubusercontent.com/u/137896659?v=4" width="64" alt="InIRaden"/><br/><sub><b>Mahes</b></sub></a><br/><sub>Backend</sub></td>
  </tr>
</table>

**Status Repositori:** MVP selesai untuk **23 user story** dan **139 acceptance criteria**. Monorepo Bun workspaces, API Elysia dengan 50 operasi `OK`, shell SolidJS + Vite, schema Drizzle + migrasi, seeder idempoten, CI 5 job (quality, shared, api, web, image), live E2E Playwright 34 test hijau, Docker Compose + Nginx/TLS, dan Mailpit dev. Dokumen bisnis, 15 technical spec, 12 API spec, 47 card, coding standard, review checklist, dan security standard sudah tersedia.

Fitur bisnis sudah terintegrasi dari API sampai UI. Board berisi 23 US dan 139 AC; tidak ada operasi domain `TODO`, reset-state tetap `SCAFFOLD`, dan Workflow (US-19) `OUT-OF-SCOPE` sesuai `docs/decisions/2026-12-14-us19-workflow-out-of-scope.md`. Satu sprint 10 hari dengan spillover yang disetujui (`docs/decisions/2026-12-07-plan-single-sprint.md`); estimasi in-scope 85 dev-days.

> **Privasi:** repositori ini **private**. File BA asli disimpan **lokal** di `docs/business/Doc_BA_Ticketing_Support_System.xlsx` dan **tidak di-commit** (gitignored); jangan pindahkan ke repo public. `.env` juga tidak pernah di-commit.

---

## Quick Onboard Guide

Prasyarat: **Bun 1.4.3**, **Git**, dan **Docker Desktop**. Docker dipakai untuk PostgreSQL 17 lokal (host port **5433**) dan Mailpit (SMTP **1025**, Web UI **8025**).

### 1. Clone dan Install

```bash
git clone https://github.com/PT-Perkasa-Pilar-Utama/fasticket.git
cd fasticket
bun install
```

### 2. Environment

Salin template development. Jangan commit `.env`.

```bash
cp .env.example .env
# Windows: copy .env.example .env
```

Nilai penting:

| Variable | Development |
| --- | --- |
| `DATABASE_URL` | `postgres://fasticket:fasticket@localhost:5433/fasticket` |
| `APP_ENV` | `dev` |
| `SESSION_COOKIE_SECURE` | `false` |
| `CORS_ORIGINS` | `http://localhost:5173` |
| `SMTP_HOST` / `SMTP_PORT` | `localhost` / `1025` (Mailpit) |

### 3. Database, Migrasi, dan Seed

```bash
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml up -d db mailpit
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml ps

bun run db:migrate
bun run db:seed
```

Seeder membuat role, 33 permission, 6 divisi, 2 project, 4 kategori, dan admin development:

| Akun | Password |
| --- | --- |
| `admin` | `Admin123!` |

Ganti password admin sebelum staging atau production. Seeder idempoten; aman dijalankan ulang.

Untuk perubahan schema, generate migrasi baru lalu review SQL-nya:

```bash
bun run db:generate
bun run db:migrate
```

### 4. Start Development Servers

Dua terminal dari root repo:

```bash
bun run dev:api     # API di http://localhost:3000
bun run dev:web     # Web di http://localhost:5173
```

Health check:

```text
GET http://localhost:3000/healthz  -> {"status":"ok"}
GET http://localhost:3000/readyz   -> {"status":"ready", checks:{...}}
```

Mailpit Web UI: `http://localhost:8025`. Reset password memakai Mailpit di development.

Vite mem-proxy `/api` ke `http://localhost:3000`, jadi browser tetap memakai satu origin saat development.

### 5. Quality Checks

```bash
bun run typecheck   # tsc --noEmit untuk shared, api, web
bun run lint        # Biome lint + format check + complexity 10
bun run format      # Biome format write
bun run test        # bun:test (shared/api) + Vitest (web)
bun run build       # build web
bun run --cwd apps/api test:integration   # PostgreSQL nyata (butuh Docker)
bun run --cwd apps/web test:e2e:live      # Playwright live: web + API + PostgreSQL disposable
bun run check       # typecheck + lint + test + build
```

`bun run check` adalah gate sebelum membuka PR. CI menjalankan pemeriksaan yang sama dengan job `shared`, `api`, dan `web` yang difilter berdasarkan path.

---

## Stack

| Layer | Teknologi | Keterangan |
| --- | --- | --- |
| Runtime & Workspace | Bun 1.4.3 workspaces | Monorepo, satu lockfile |
| Bahasa | TypeScript 7 strict | `strict`, `noUncheckedIndexedAccess`, tanpa `any` |
| Backend | ElysiaJS 1.4 | REST modular monolith, TypeBox validation |
| Frontend | SolidJS 1.9 + Vite 8 | SPA, TanStack Query, TanStack Form, Kobalte, Tailwind 4 |
| Database | PostgreSQL 17 + Drizzle 0.45 | UUID PK, soft delete, partial unique index |
| Auth | Hashed server-side session | Cookie HttpOnly, Argon2id, RBAC dua lapis |
| Test | bun:test, Vitest, Playwright | Boundary, service, dan e2e per wiring card |
| Lint & Format | Biome 2.6 | Complexity 10, no `any`, no non-null assertion |
| Deployment | Docker Compose + Nginx/TLS | Satu VPS, satu domain, upload 15 MB |
| Email | SMTP perusahaan + Mailpit dev | Reset password, bukan notifikasi tiket |

---

## Repository Structure

```text
fasticket/
├─ apps/
│  ├─ api/                       # ElysiaJS on Bun
│  │  ├─ src/modules/            # identity, users, organization, tickets,
│  │  │                          # workflow, notifications, audit, reporting
│  │  ├─ src/shared/             # env, db client, events
│  │  ├─ drizzle/                # migrasi + metadata
│  │  └─ tests/
│  └─ web/                       # SolidJS + Vite
│     └─ src/
│        ├─ routes/              # halaman per fitur
│        ├─ components/          # komponen UI
│        ├─ lib/                 # Eden client, query keys, form binding
│        └─ styles/
├─ packages/
│  ├─ shared/                    # constants, TypeBox schema, tipe lintas track
│  └─ config/                    # base tsconfig
├─ infra/
│  ├─ compose.yaml               # api + db + nginx
│  ├─ compose.dev.yaml           # port db 5433 + Mailpit
│  ├─ api.Dockerfile
│  ├─ nginx.conf
│  ├─ nginx.ssl.conf.example
│  └─ Caddyfile                  # optional local only
├─ docs/
│  ├─ business/                  # US, AC, findings, sprint breakdown
│  ├─ technical-specs/           # 01-15
│  ├─ api-specs/                 # 01-12 + tracker
│  ├─ task-breakdown/            # board 35 card
│  ├─ coding-standard/           # 01-11
│  ├─ code-review-checklist/     # 01-07
│  └─ decisions/                 # decision log
├─ .claude/                     # skills + commands repo-local
├─ .github/workflows/ci.yml
├─ CLAUDE.md
├─ AGENTS.md
├─ README.md
├─ package.json
└─ bun.lock
```

---

## Developer Workflow

### 1. Pilih Card

Buka `docs/task-breakdown/sprint-1.md`. Satu card = satu branch = satu PR. Card pertama yang disarankan: `BE-S1-01` (identity schema/session) dan `FE-S1-00` (app shell + session guard).

### 2. Branch

Branch dari `dev` terbaru. Pola: `<type>/<CARD-ID>-<slug>`.

```bash
git checkout dev
git pull origin dev
git checkout -b feat/BE-S1-01-identity-schema
```

`main` adalah branch utama/rilis dan tetap default branch di GitHub. `dev` adalah branch integrasi harian. Semua card masuk ke `dev` lewat PR; Tech Lead mempromosikan `dev` ke `main` setelah verifikasi.

### 3. Commit

Format Conventional Commits, imperative, maksimal 80 karakter per baris. Sertakan card dan AC.

```text
feat(identity): add session schema and Argon2id helpers

Refs: BE-S1-01
AC: AC-07.01, AC-07.02
```

Tanpa trailer atribusi, tanpa `git add -A`. Stage file secara eksplisit.

### 4. Implementasi dan Test

- Backend: `routes.ts` tipis, `service.ts` untuk aturan, `repository.ts` satu-satunya yang menyentuh Drizzle.
- Frontend: halaman di `routes/`, komponen di `components/`, HTTP hanya lewat `lib/api.ts`.
- Tulis test untuk setiap error condition dan AC yang disebut card.
- State transition diuji legal dan ilegal; ticket code diuji paralel.

### 5. Quality Gate

```bash
bun run check
```

Perbaiki semua error sebelum membuka PR.

### 6. Pull Request

Ajukan PR ke `dev`, bukan langsung ke `main`. Isi setiap bagian template PR: Task Reference, Target Branch, What Changed, Why, How to Test & Verification Evidence, dan Pre-PR Checklist. Jalankan checklist di `docs/code-review-checklist/`, termasuk satu item per kontrol `SEC-NN`. Perbarui status operasi di `docs/api-specs/_index.md` dari `TODO`/`SCAFFOLD` menjadi `OK` untuk endpoint yang selesai.

---

## Menambahkan Fitur Backend

Setiap modul mengikuti layering yang sama:

```text
apps/api/src/modules/<module>/
├─ index.ts        # registrasi route ke app
├─ routes.ts       # validasi input, guard, panggil satu service
├─ service.ts      # aturan bisnis, state machine, row scope
├─ repository.ts   # satu-satunya akses Drizzle
├─ events.ts       # event domain yang dimiliki modul
└─ service.test.ts
```

Modul resmi hanya delapan: `identity`, `users`, `organization`, `tickets`, `workflow`, `notifications`, `audit`, `reporting`. Tidak ada modul baru tanpa keputusan.

Aturan penting:

1. Handler tidak berisi SQL atau aturan bisnis.
2. Modul tidak mengimpor repository atau internal modul lain.
3. Tabel hanya ditulis oleh modul pemiliknya.
4. Perubahan status tiket hanya lewat satu fungsi transisi.
5. Ticket code dibuat dalam transaksi dengan counter harian.
6. Audit dan notifikasi yang menyertai perubahan ikut transaksi yang sama.
7. Tidak ada panggilan SMTP di dalam transaksi database.

Detail ada di `docs/technical-specs/05-module-definitions.md` dan `docs/technical-specs/06-data-model.md`.

---

## Menambahkan Fitur Frontend

```text
apps/web/src/
├─ routes/<Fitur>.tsx       # halaman
├─ components/<fitur>/      # komponen UI
└─ lib/                     # Eden client, query keys, form adapter
```

Aturan penting:

1. Teks UI, pesan error, dan label tombol mengikuti AC verbatim. Teks tanpa AC ditandai `[COPY-TBD Q-NN]`.
2. Semua HTTP lewat `apps/web/src/lib/api.ts`; `fetch` langsung di komponen dilarang.
3. Server state di TanStack Query; local state di Solid signals.
4. Form memakai TanStack Form + TypeBox adapter; error server dipetakan ke field.
5. Halaman responsif untuk desktop dan mobile.

Detail ada di `docs/technical-specs/05-module-definitions.md` dan `docs/coding-standard/03-structure-and-layering.md`.

---

## Common Commands

```bash
# Development
bun run dev:api          # API http://localhost:3000
bun run dev:web          # Web http://localhost:5173

# Database (PostgreSQL host port 5433)
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml up -d db mailpit
bun run db:generate      # generate migrasi dari schema
bun run db:migrate       # terapkan migrasi
bun run db:seed          # seed development idempoten

# Quality
bun run typecheck
bun run lint
bun run format
bun run test
bun run build
bun run check
```

---

## Peta Dokumentasi

| Dokumen | Deskripsi |
| --- | --- |
| [User Stories](docs/business/user-story.md) | 23 US in-scope dengan ID hasil koreksi Gate 0.10b |
| [Acceptance Criteria](docs/business/acceptance-criteria.md) | 139 AC in-scope; gap yang disengaja tetap terlihat |
| [BA Findings](docs/business/BA_FINDINGS.md) | Temuan dokumen BA dan statusnya |
| [Sprint Breakdown](docs/business/sprint-breakdown.md) | Satu sprint 10 hari, spillover diterima |
| [Technical Specs](docs/technical-specs/_index.md) | Arsitektur, modul, data model, security, NFR, auth, environment (01-15) |
| [API Specs](docs/api-specs/_index.md) | 55 operasi REST + Operation Status Tracker |
| [Task Breakdown](docs/task-breakdown/_index.md) | 47 card (23 BE + 24 FE), satu per US in-scope + app shell |
| [Deployment Plan](docs/DEPLOYMENT_PLAN.md) | VPS, Nginx, TLS, backup, release, rollback |
| [Onboarding Guide](docs/ONBOARDING_GUIDE.md) | Setup lokal, repo tour, first-day checklist |
| [Development Scenario Guide](docs/DEVELOPMENT_SCENARIO_GUIDE.md) | Skenario UAT/demo per alur |
| [E2E Testing](docs/E2E_TESTING.md) | Live Playwright: konvensi dan perintah |
| [Coding Standard](docs/coding-standard/_index.md) | 11 section aturan + enforcement |
| [Code Review Checklist](docs/code-review-checklist/_index.md) | 7 section, 43 item SEC |
| [Security Standard](docs/security-standards/_index.md) | Mapping OWASP API Top 10, OWASP Web Top 10, ASVS, dan release gate |
| [Troubleshooting Guide](docs/TROUBLESHOOTING_GUIDE.md) | Gejala dan perbaikan per seam |
| [Glossary](docs/GLOSSARY.md) | Istilah domain, role, status, workflow, dan istilah teknis |
| [Decision Log](docs/decisions/_index.md) | 26 keputusan bertanggal |
| [CLAUDE.md](CLAUDE.md) | File kanonik proyek untuk agent dan kontributor |
| [AGENTS.md](AGENTS.md) | Adapter yang menunjuk ke CLAUDE.md |

AC screenshots dan AC-to-test matrix disimpan di workspace review di luar repositori. Folder itu tidak di-commit ke `dev` atau `main`.

Dokumen berikut belum ditulis dan tidak diklaim ada: security standard. Dokumen itu masuk backlog dokumentasi setelah card pertama berjalan.

---

## Keamanan dan Privasi

- Repo wajib **private**; file BA berisi data internal client.
- `.env` di-ignore; jangan pernah commit kredensial.
- Session memakai cookie HttpOnly, SameSite=Lax, Secure di production.
- Password Argon2id; token session dan reset disimpan sebagai hash SHA-256.
- Semua route terproteksi memakai permission guard dan row scope.
- Upload hanya JPEG/PNG, total 10 MB; Nginx membatasi 15 MB.
- Production memakai Nginx satu domain, TLS, dan header forwarding yang di-overwrite proxy.
- Reset-state hanya terdaftar di dev/test/staging dan tidak ada di production.

Kontrol lengkap ada di `docs/technical-specs/07-security.md` (SEC-01 sampai SEC-43).

---

## AI Agent Usage

- [CLAUDE.md](CLAUDE.md): file kanonik. Berisi source doc, constraint, work model, routing skill, context recovery, stack, dan status.
- [AGENTS.md](AGENTS.md): adapter tipis yang hanya menunjuk ke CLAUDE.md. Jika keduanya berbeda, CLAUDE.md menang.
- `.claude/skills/` dan `.claude/commands/`: skill dan command repo-local untuk task harian. Wajib dipakai; skill pribadi/global dilarang.
- `docs/decisions/`: keputusan bertanggal; keputusan terbaru menggantikan asumsi lama.
- `docs/task-breakdown/sprint-1.md`: card yang boleh dieksekusi, dan hanya atas perintah eksplisit Tech Lead.
- `docs/coding-standard/` dan `docs/code-review-checklist/`: aturan yang dipakai reviewer.

Agent tidak menulis kode aplikasi atau mengeksekusi card build tanpa perintah eksplisit Tech Lead. Pipeline TL yang dulu dipakai untuk menghasilkan dokumen ini tidak wajib ada di clone; hasilnya sudah menjadi file di `docs/`.

