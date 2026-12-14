# Laporan Re-run FE-BE pada dev

- **Tanggal:** 14 Desember 2026
- **Checkout:** `dev` / `origin/dev` di `af206a8cea43dc6aef0e4d4f90137bc3af392fd1` (setelah PR #60 merged)
- **Metode:** Playwright live, Chrome, web dan API sungguhan, PostgreSQL 17 disposable dalam Docker. Tidak menggunakan HTTP stub. Database dev yang berjalan tidak disentuh.
- **Scope:** 23 user story dan 139 acceptance criteria in-scope. US-19 Workflow dan AC-19.01-12 removed by `docs/decisions/2026-12-14-us19-workflow-out-of-scope.md`.

## Hasil re-run live suite

Perintah: `bun run --cwd apps/web test:e2e:live`

| Hasil | Jumlah |
| --- | ---: |
| Lulus | 34 |
| Gagal | 0 |
| Skipped | 0 |
| Flaky | 0 |
| Durasi | 350.6 detik |

Sumber: `apps/web/test-results/live-results.json` (`expected 34, skipped 0, unexpected 0, flaky 0`).

Run sebelumnya pada `998cf8d` mencatat 40 lulus / 4 gagal. Tiga kegagalan adalah fixture/test harness (AC-01.01 total pagination, AC-01.12/14 email admin, AC-13.01-02 label assignment) dan sudah diperbaiki di PR #60. Kegagalan keempat berasal dari `us-review.live.ts` yang masih mengharapkan 404 untuk audit, workflow, dan reset; file stale itu dihapus. Tidak ada kegagalan aplikasi yang tersisa.

## Status per user story

| US | User story | AC in-scope | Hasil | Bukti |
| --- | --- | ---: | --- | --- |
| US-01 | Mengelola Data Pengguna | 16 | LULUS | `US-01-kelola-pengguna/AC-01.*.png` |
| US-02 | Mengelola Data Role Pengguna | 12 | LULUS | `US-02-kelola-role/AC-02.*.png` |
| US-03 | Mengelola Data Divisi | 10 | LULUS | `US-03-kelola-divisi/AC-03.*.png` |
| US-04 | Mengelola Data Project | 12 | LULUS | `US-04-kelola-project/AC-04.*.png` |
| US-05 | Mengelola Data Kategori Tiket | 10 | LULUS | `US-05-kelola-kategori/AC-05.*.png` |
| US-06 | Mendaftarkan Akun | 6 | LULUS | `US-06-registrasi-akun/AC-06.*.png` |
| US-07 | Login ke Sistem | 4 | LULUS | `US-07-login/AC-07.*.png` |
| US-08 | Membuat Tiket Baru | 9 | LULUS | `US-08-buat-tiket/AC-08.*.png` |
| US-09 | Melihat Daftar Tiket | 7 | LULUS | `US-09-daftar-tiket/AC-09.*.png` |
| US-10 | Filter Tampilan Daftar Tiket | 5 | LULUS | `US-10-filter-tiket/AC-10.*.png` |
| US-11 | Halaman Detail Tiket | 5 | LULUS | `US-11-detail-tiket/AC-11.*.png` |
| US-12 | Set Ticket Priority | 2 | LULUS | `US-12-priority-tiket/AC-12.*.png` |
| US-13 | Assign Issue Ticketing | 2 | LULUS | `US-13-assign-tiket/AC-13.*.png` |
| US-14 | Notifikasi Status | 2 | LULUS | `US-14-notifikasi/AC-14.*.png` |
| US-15 | Halaman Dashboard Pelaporan | 4 | LULUS | `US-15-dashboard/AC-15.*.png` |
| US-16 | Monitoring Ticket Status | 5 | LULUS | `US-16-monitoring-tiket/AC-16.*.png` |
| US-17 | Logout dari Sistem | 1 | LULUS | `US-17-logout/AC-17.*.png` |
| US-18 | Audit Trail System | 4 | LULUS | `US-18-audit-trail/AC-18.*.png` |
| US-20 | Memberi Komentar pada Tiket | 2 | LULUS | `US-20-komentar/AC-20.*.png` |
| US-21 | Pending dan Lanjutkan | 4 | LULUS | `US-21-pending/AC-21.*.png` |
| US-22 | Menandai Tiket Fixed | 2 | LULUS | `US-22-fixed/AC-22.*.png` |
| US-23 | Konfirmasi Penyelesaian Tiket | 4 | LULUS | `US-23-konfirmasi/AC-23.*.png` |
| US-24 | Lupa dan Reset Password | 11 | LULUS | `US-24-reset-password/AC-24.*.png` |

US-19 Workflow tidak ada di tabel karena sudah out of scope. Tidak ada klaim AC-19.

## Bukti screenshot per AC

- 139 dari 139 AC in-scope memiliki file `AC-xx.yy.png` di `docs/review-design/US-xx-*/`.
- 12 screenshot AC-19 dan halaman "belum tersedia" sudah dihapus dari `docs/review-design/`.
- `docs/review-design/AC-TEST-MATRIX.md` memetakan setiap AC ke screenshot dan test.
- Screenshot adalah indeks visual state aplikasi, bukan pengganti assertion perilaku. Beberapa AC yang state UI-nya sama memiliki gambar identik; assertion tetap ada di live/unit test.

## Batas verifikasi

- Ini adalah hasil gate lokal pada `dev`, bukan staging atau UAT BA.
- Staging deploy, TLS/SMTP staging, backup/restore drill, dan UAT BA adalah external gate di `docs/security-standards/04-release-gates.md` dan `docs/DEPLOYMENT_PLAN.md`.
- Tidak ada kegagalan aplikasi yang disembunyikan. Kegagalan fixture lama dan test stale dicatat di atas.

## Reproduce

```bash
git checkout dev
git pull origin dev
bun install --frozen-lockfile
bun run --cwd apps/web test:e2e:live
```

Hasil JSON: `apps/web/test-results/live-results.json`.