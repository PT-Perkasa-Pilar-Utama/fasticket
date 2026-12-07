# Troubleshooting Guide — FasTicket

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Active  
**Phase:** Build

Cari gejala, penyebab yang paling mungkin, lalu perbaikan. Untuk deploy, lihat juga `docs/DEPLOYMENT_PLAN.md`.

## 1. Environment and Startup

| Gejala | Penyebab | Perbaikan |
| --- | --- | --- |
| `Missing required environment variable` | `.env` belum ada atau `DATABASE_URL` kosong | `cp .env.example .env`, isi nilainya, restart API |
| `EADDRINUSE :3000` | API lain memakai port 3000 | Hentikan proses lain atau ubah `PORT` |
| `EADDRINUSE :5173` | Vite lain masih hidup | Hentikan proses Vite lama |
| API jalan tapi DB error | Compose DB belum healthy | `docker compose ... ps`, cek log `db`, tunggu healthcheck |
| `bun: command not found` | Bun belum terpasang | Install Bun 1.4.3, buka terminal baru |

## 2. Database

### 2.1 `password authentication failed for user "fasticket"`

Penyebab paling umum: koneksi mengarah ke PostgreSQL lokal di port **5432**, bukan container di **5433**.

~~~bash
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml ps
# Pastikan mapping 5433->5432
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml port db 5432
~~~

Pastikan `.env` memakai `localhost:5433`. Jika volumecontainer sudah terlanjur dibuat dengan password lain, hapus volume dev lalu ulangi migrate/seed.

### 2.2 DB healthy tetapi tabel tidak ada

~~~bash
bun run db:migrate
bun run db:seed
~~~

Cek `apps/api/drizzle/` berisi file migrasi. Jangan menjalankan SQL manual di luar migration ledger.

### 2.3 Migrasi gagal di production image

`infra/api.Dockerfile` memakai `--production`, sehingga `drizzle-kit` tidak tersedia. Jalankan migrasi lewat migrate stage/release workspace, atau pindahkan `drizzle-kit` ke dependencies. Lihat `docs/DEPLOYMENT_PLAN.md` bagian pre-deploy.

### 2.4 Seed gagal karena role/permission duplikat

Seeder idempoten; ulangi perintah. Jika `APP_ENV=production`, `SEED_ADMIN_PASSWORD` wajib diisi. Jangan memakai `Admin123!` di production.

## 3. API, Session, and Authorization

| Kode | Arti | Perbaikan |
| --- | --- | --- |
| `401 UNAUTHENTICATED` | Cookie tidak ada/expired | Login ulang; cek `ft_session` |
| `401 INVALID_CREDENTIALS` | Username/password salah | Cek kredensial; rate limit mungkin aktif |
| `403 FORBIDDEN` | Permission tidak ada | Cek matrix role; role change me-revoke session, login ulang |
| `403 CSRF_REJECTED` | Origin/Referer tidak cocok | Akses lewat origin yang ada di `CORS_ORIGINS` |
| `404 NOT_FOUND` | Baris tidak ada atau di luar row scope | Jangan ubah status menjadi 403; row scope memang 404 |
| `409 CONFLICT` | State berubah atau duplikat | Refresh data, ulangi aksi |
| `422 INVALID_TRANSITION` | Transisi status tidak legal | Cek state machine di `06-data-model.md` |
| `429 RATE_LIMITED` | Terlalu banyak percobaan | Tunggu `Retry-After` |
| `503 SERVICE_UNAVAILABLE` | DB/storage tidak siap | Cek `/readyz` dan log API |

### 3.1 Cookie tidak terkirim

- Dev: `SESSION_COOKIE_SECURE=false`; akses `http://localhost:5173`.
- Production: `SESSION_COOKIE_SECURE=true` dan HTTPS.
- `SameSite=Lax` memblokir request lintas origin; gunakan proxy satu domain.
- `TRUST_PROXY=true` hanya di belakang Nginx.

### 3.2 Semua request jadi 403 setelah ganti role

Perubahan role/permission sengaja me-revoke session. Login ulang untuk memuat permission baru.

## 4. SMTP and Password Reset

| Gejala | Penyebab | Perbaikan |
| --- | --- | --- |
| Mailpit kosong | `SMTP_HOST/PORT` salah | Dev: `localhost:1025`; cek `mailpit` hidup |
| Email tidak terkirim di staging | Kredensial/relay SMTP salah | Cek log API dan kredensial IT |
| Respons reset selalu sama | Anti-enumeration | Ini benar; cek Mailpit untuk email terdaftar |
| Link invalid | Token dipakai/expired | Minta link baru; default 30 menit |
| Reset sukses tapi tidak bisa login | Password baru salah ketik | Ulangi reset; cek audit |

## 5. Web and Frontend

| Gejala | Penyebab | Perbaikan |
| --- | --- | --- |
| `fetch` 404 di `/api` | Vite proxy/API mati | Jalankan API di 3000; cek `vite.config.ts` |
| Halaman blank | Error runtime | Buka console browser; cek log Vite |
| Route refresh 404 | SPA fallback belum aktif | Nginx `try_files ... /index.html` |
| Tailwind tidak muncul | Plugin/build | Pastikan `@tailwindcss/vite` dan `@import "tailwindcss"` |
| `tsc` gagal | Tipe tidak sinkron | Jalankan `bun run typecheck`; perbaiki tipe, jangan `any` |

## 6. Tickets, Files, and Workflow

| Gejala | Penyebab | Perbaikan |
| --- | --- | --- |
| Tiket tidak terlihat | Row scope | Cek role/divisi/assignee; 404 memang disengaja |
| `INVALID_TRANSITION` | Tombol usang | Refresh detail; state machine menolak |
| Ticket code bentrok | Counter/unique constraint | Retry sekali; jangan pakai `COUNT(*) + 1` |
| Upload ditolak | Tipe/ukuran | Hanya JPEG/PNG, total 10 MB |
| Attachment 404 | Di luar scope | Cek parent ticket |
| Workflow tidak jalan | Nonaktif/trigger tidak cocok | Cek `is_active`, from/to/trigger, order; pakai Test Workflow |
| Workflow assign menimpa | Semua match berurutan | Last assignment wins; cek execution log |

## 7. CI and Pull Requests

| Gejala | Penyebab | Perbaikan |
| --- | --- | --- |
| `quality` gagal | Biome lint/format | `bun run format` lalu `bun run lint` |
| `shared/api/web` gagal | Typecheck/test/build | Jalankan perintah job secara lokal |
| `bun install --frozen-lockfile` gagal | Lockfile berubah | `bun install`, commit `bun.lock` |
| PR terblokir | Required check lama `ci-gate` | Ganti required checks ke `quality`, `shared`, `api`, `web` |
| CI tidak jalan di `dev` | Branch filter | Workflow sekarang push `main` dan `dev`; cek file terbaru |

## 8. Deployment

| Gejala | Penyebab | Perbaikan |
| --- | --- | --- |
| 502 Bad Gateway | API mati/port salah | `docker compose ps`, log API, `proxy_pass` ke `api:3000` |
| 413 Request Entity Too Large | Upload limit | `client_max_body_size 15m` di Nginx |
| TLS error | Sertifikat/domain | Cek DNS, certbot, `nginx -t` |
| Migrasi tidak jalan | Image tanpa `drizzle-kit` | Pakai migrate stage/release workspace |
| Data hilang | Volume/backup | Restore backup; jangan reset production |
| Disk penuh | Attachment/log | Bersihkan log, cek `/readyz` storage, backup lalu hapus arsip |

## 9. Reset and Recovery

~~~bash
# Dev: reset via endpoint (jika API hidup)
curl -X POST http://localhost:3000/__test/reset-state \
  -H "x-reset-token: dev-token" \
  -H "Content-Type: application/json" \
  -d '{"profile":"dev"}'

# Atau reset manual
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml down -v
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml up -d db mailpit
bun run db:migrate && bun run db:seed
~~~

Production: restore dari backup, bukan reset.

## 10. Escalation

Sertakan saat melapor:
- waktu dan environment,
- `requestId` dari response error,
- langkah reproduksi,
- status `/healthz` dan `/readyz`,
- log container yang relevan tanpa token/password,
- commit hash dan branch.