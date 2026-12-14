# Review desain per user story - 14 Desember 2026

**Branch:** `dev` @ `af206a8` (setelah PR #60)
**Metode:** live Playwright (`apps/web/e2e/live/*.live.ts`) dengan PostgreSQL 17 disposable, API dan web sungguhan, tanpa stub HTTP.
**Scope:** 23 user story dan 139 acceptance criteria in-scope. US-19 Workflow out of scope.
**Hasil:** **34/34 live test lulus**, 0 gagal, 0 skipped, 0 flaky (350.6 detik).

## Peta user story ke bukti

| US | User story | Hasil | Folder screenshot |
| --- | --- | --- | --- |
| US-01 | Mengelola Data Pengguna | OK | `US-01-kelola-pengguna/` |
| US-02 | Mengelola Data Role Pengguna | OK | `US-02-kelola-role/` |
| US-03 | Mengelola Data Divisi | OK | `US-03-kelola-divisi/` |
| US-04 | Mengelola Data Project | OK | `US-04-kelola-project/` |
| US-05 | Mengelola Data Kategori Tiket | OK | `US-05-kelola-kategori/` |
| US-06 | Mendaftarkan Akun | OK | `US-06-registrasi-akun/` |
| US-07 | Login ke Sistem | OK | `US-07-login/` |
| US-08 | Membuat Tiket Baru | OK | `US-08-buat-tiket/` |
| US-09 | Melihat Daftar Tiket | OK | `US-09-daftar-tiket/` |
| US-10 | Filter Tampilan Daftar Tiket | OK | `US-10-filter-tiket/` |
| US-11 | Halaman Detail Tiket | OK | `US-11-detail-tiket/` |
| US-12 | Set Ticket Priority | OK | `US-12-priority-tiket/` |
| US-13 | Assign Issue Ticketing | OK | `US-13-assign-tiket/` |
| US-14 | Notifikasi Status | OK | `US-14-notifikasi/` |
| US-15 | Halaman Dashboard Pelaporan | OK | `US-15-dashboard/` |
| US-16 | Monitoring Ticket Status | OK | `US-16-monitoring-tiket/` |
| US-17 | Logout dari Sistem | OK | `US-17-logout/` |
| US-18 | Audit Trail System | OK | `US-18-audit-trail/` |
| US-20 | Memberi Komentar pada Tiket | OK | `US-20-komentar/` |
| US-21 | Pending dan Lanjutkan | OK | `US-21-pending/` |
| US-22 | Menandai Tiket Fixed | OK | `US-22-fixed/` |
| US-23 | Konfirmasi Penyelesaian Tiket | OK | `US-23-konfirmasi/` |
| US-24 | Lupa dan Reset Password | OK | `US-24-reset-password/` |

US-19 Workflow tidak ada di tabel. AC-19 sudah dihapus dari scope dan evidence.

## Catatan per kelompok

### Master data admin (US-01 s/d US-05)
Semua layar list ter-render dengan data nyata dari PostgreSQL. Tabel users memakai total aktual, bukan angka hardcoded; pagination mencapai akun terakhir. Roles, Divisions, Projects, dan Categories menampilkan aksi sesuai permission.

### Auth (US-06, US-07, US-24)
Register, login, forgot-password, dan reset-password tersedia. Reset memakai Mailpit di development, token single-use, dan pesan generik untuk email tidak terdaftar. Screenshot AC-24 mencakup state valid dan invalid.

### Tiket (US-08 s/d US-17)
Pembuatan tiket, daftar, filter, detail, priority, assignment, notifikasi, dashboard, monitoring kode, dan logout terintegrasi. Assignment memilih Agent berdasarkan ID dan label unik, sehingga tidak salah sasaran.

### Audit, komentar, pending, fixed, konfirmasi (US-18, US-20 s/d US-23)
Audit screen menampilkan baris nyata dengan filter aktor dan tanggal. Komentar append-only. Pending/resume, Fixed, dan konfirmasi Done/Reopen diuji pada state machine nyata.

## Bukti

- `AC-TEST-MATRIX.md`: 139 AC -> screenshot + test.
- `LAPORAN-RE-RUN-FE-BE-DEV-af206a8.md`: hasil suite dan batas verifikasi.
- `apps/web/test-results/live-results.json`: 34 expected, 0 unexpected, 0 flaky.

## Reproduce

```bash
git checkout dev
bun install --frozen-lockfile
bun run --cwd apps/web test:e2e:live
```