# Status pasangan FE + BE di dev

**Dicek:** 14 Desember 2026
**Branch:** `origin/dev` pada `af206a8` (setelah PR #60)
**Dasar:** merge history, task breakdown, live suite 34/34, dan AC-to-test matrix. Ini status integrasi di dev, bukan klaim UAT BA.

## Ringkasan

Semua 23 user story in-scope sudah memiliki pasangan FE dan BE yang merged ke `dev` dan lulus live suite. US-19 Workflow dihapus dari scope; tidak ada pasangan FE/BE yang diklaim.

| User story | Kartu FE | Kartu BE | Status di dev | Catatan |
| --- | --- | --- | --- | --- |
| US-01 Pengguna | FE-S1-01 | BE-S1-01 | Terintegrasi | Live pagination, CRUD, delete guard |
| US-02 Role | FE-S1-02 | BE-S1-02 | Terintegrasi | Permission matrix dan revoke session |
| US-03 Divisi | FE-S1-03 | BE-S1-03 | Terintegrasi | CRUD dan in-use guard |
| US-04 Project | FE-S1-04 | BE-S1-04 | Terintegrasi | Date range dan active-ticket guard |
| US-05 Kategori | FE-S1-05 | BE-S1-05 | Terintegrasi | CRUD dan delete guard |
| US-06 Registrasi | FE-S1-06/07/17 | BE-S1-06 | Terintegrasi | Auth group |
| US-07 Login | FE-S1-06/07/17 | BE-S1-07 | Terintegrasi | Session guard |
| US-08 Buat tiket | FE-S1-08 | BE-S1-08 | Terintegrasi | Multipart attachment dan ticket code |
| US-09 Daftar tiket | FE-S1-09/10 | BE-S1-09 | Terintegrasi | Scoped list dan pagination 6 |
| US-10 Filter tiket | FE-S1-09/10 | BE-S1-10 | Terintegrasi | Filter, search, sort |
| US-11 Detail tiket | FE-S1-11 | BE-S1-11 | Terintegrasi | Acknowledge, attachment download |
| US-12 Prioritas | FE-S1-12 | BE-S1-12 | Terintegrasi | Head of Division/Admin |
| US-13 Assign | FE-S1-13 | BE-S1-13 | Terintegrasi | Agent divisi tujuan, status In Progress |
| US-14 Notifikasi | FE-S1-14 | BE-S1-14 | Terintegrasi | Badge, list, read-all, polling |
| US-15 Dashboard | FE-S1-15 | BE-S1-15 | Terintegrasi | Scoped aggregates |
| US-16 Monitoring kode | FE-S1-16 | BE-S1-16 | Terintegrasi | Exact code lookup dan row scope |
| US-17 Logout | FE-S1-06/07/17 | BE-S1-17 | Terintegrasi | Cookie clear dan revoke |
| US-18 Audit | FE-S1-18 | BE-S1-18 | Terintegrasi | Audit table dan filter |
| US-20 Komentar | FE-S1-20 | BE-S1-20 | Terintegrasi | Append-only comments |
| US-21 Pending | FE-S1-21 | BE-S1-21 | Terintegrasi | Estimate/range/reason dan resume |
| US-22 Fixed | FE-S1-22 | BE-S1-22 | Terintegrasi | Pending guard dan notifikasi |
| US-23 Konfirmasi | FE-S1-23 | BE-S1-23 | Terintegrasi | Done/Reopen |
| US-24 Reset password | FE-S1-24 | BE-S1-24 | Terintegrasi | Forgot/reset, token single-use, SMTP |

## Bukti

- Full live suite: 34/34 lulus, 0 gagal, 0 flaky.
- `docs/review-design/AC-TEST-MATRIX.md`: 139 AC -> screenshot + test.
- `docs/review-design/LAPORAN-RE-RUN-FE-BE-DEV-af206a8.md`: hasil dan batas verifikasi.

## Batas verifikasi

- Staging deploy, TLS/SMTP staging, backup/restore drill, dan UAT BA belum dijalankan. Itu external gate di `docs/security-standards/04-release-gates.md`.
- Status ini membuktikan integrasi di `dev`, bukan penerimaan AC oleh BA.
- Daftar kartu mengikuti board 47 card; BE-S1-19 dan FE-S1-19 sudah dihapus.