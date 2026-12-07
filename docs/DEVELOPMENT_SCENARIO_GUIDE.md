# Development Scenario Guide — FasTicket

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Active  
**Phase:** Build

Panduan skenario manual untuk demo, UAT, dan verifikasi AC sebelum kartu ditutup. Skenario menjadi executable saat kartu US terkait selesai; sampai saat itu, dokumen ini adalah naskah UAT.

## 1. Current Seed and Scenario Users

Seed development saat ini membuat **admin** dan master data. Belum ada User, Agent, atau Head of Division demo.

| User | Role | Division | Dibuat oleh |
| --- | --- | --- | --- |
| `admin` | Admin | HR | Seed (`Admin123!`) |
| `head.infra` | Head of Division | Infrastructure | Admin → Users, atau extend seed pada kartu US-01 |
| `agent.infra` | Agent | Infrastructure | Admin → Users |
| `user.hr` | User | HR | Register atau Admin → Users |
| `user.eng` | User | Engineer | Register atau Admin → Users |

Gunakan password development `Password123!` untuk user demo. Jangan pakai password ini di staging atau production.

Master data yang sudah di-seed:

| Tipe | Nilai |
| --- | --- |
| Divisions | HR, Infrastructure, Engineer, Marketing, Business Analyst, Project Management |
| Projects | JFAST, Catalog App |
| Categories | New Email Creation, Project Issue, Server Issue, Access Request |

## 2. Scenario A — Full Ticket Lifecycle

**Tujuan:** membuktikan US-08, US-11, US-13, US-20, US-21, US-22, US-23 dan state machine.

| Langkah | Actor | Aksi | Hasil yang diharapkan |
| --- | --- | --- | --- |
| 1 | `user.hr` | Login, buat tiket "Pembuatan Email PPU" ke Infrastructure, kategori New Email Creation | Status Open, kode `TKT-YYYYMMDD-NNNN`, notifikasi ke Head of Infrastructure |
| 2 | `head.infra` | Buka detail tiket | Status Acknowledged (AC-11.04) |
| 3 | `head.infra` | Assign `agent.infra` | Status In Progress, notifikasi ke Agent dan pembuat |
| 4 | `agent.infra` | Tambah komentar | Komentar tampil, audit `ticket.comment_added` |
| 5 | `agent.infra` | Pending dengan estimate 2 Days dan alasan | Status Pending, notifikasi ke pembuat |
| 6 | `agent.infra` | Lanjutkan | Status In Progress |
| 7 | `agent.infra` | Fixed | Status Fixed, notifikasi ke pembuat |
| 8 | `user.hr` | Done → No | Status In Progress |
| 9 | `agent.infra` | Fixed lagi | Status Fixed |
| 10 | `user.hr` | Done → Yes | Status Done, terminal |

**Bukti:** screenshot status, ticket code, komentar, notification badge, dan baris audit untuk setiap transisi.

## 3. Scenario B — Role and Permission

**Tujuan:** membuktikan US-02 dan permission matrix dinamis.

1. Login sebagai `admin`, buat role `Head of Sales` dengan permission Ticket Read, Role Read, User Read.
2. Assign role ke user baru.
3. Login sebagai user tersebut: menu Ticket dan Role terlihat, tombol Create/Assign tidak muncul.
4. Hapus permission Role Read dari role; sesi user tersebut di-revoke.
5. Login ulang: menu Role hilang.

**Bukti:** screenshot matrix, menu sebelum/sesudah, dan audit `role.permissions_changed`.

## 4. Scenario C — Workflow Automation

**Tujuan:** membuktikan US-19 dan urutan eksekusi.

1. Admin membuat workflow `Auto Assign Urgent`:
   - Trigger: From Open, To Acknowledged
   - Condition: Priority Urgent
   - Action: Assign `agent.infra`, Send Notification
   - Execution Order: 1, Active
2. Buat tiket Urgent ke Infrastructure.
3. Head of Division acknowledge.
4. Workflow assign berjalan; assignee menjadi `agent.infra`.
5. Buka Workflow → Test Workflow dengan kode tiket dan simulated status Acknowledged; hasil simulasi cocok, data tiket tidak berubah.
6. Buat workflow kedua dengan order 2 yang assign agent lain; jalankan event yang sama. Assign terakhir menang dan kedua eksekusi tercatat.

**Bukti:** execution log, notification, dan audit.

## 5. Scenario D — Search, Filter, and Dashboard

**Tujuan:** membuktikan US-09, US-10, US-15, US-16.

1. Buat minimal 7 tiket dengan status dan kategori berbeda.
2. Sebagai `user.hr`, cek daftar hanya berisi tiket miliknya.
3. Sebagai `agent.infra`, cek tiket assigned + miliknya.
4. Sebagai `head.infra`, cek tiket divisi Infrastructure + miliknya.
5. Sebagai `admin`, cek semua tiket.
6. Filter status Open + kategori Project Issue + sort Created Date descending.
7. Cek pagination 6 baris; halaman 2 berisi tiket ke-7 dan seterusnya.
8. Cari kode tiket di modal Search Tickets; cari kode milik divisi lain sebagai `user.hr` dan pastikan pesan "Tiket tidak ditemukan atau Anda tidak memiliki akses".
9. Bandingkan angka dashboard dengan daftar tiket yang terlihat oleh actor.

**Bukti:** screenshot list per role, filter, pagination, modal code lookup, dashboard.

## 6. Scenario E — Delete and Archive Guards

**Tujuan:** membuktikan soft delete dan guard AC.

1. Coba hapus divisi yang masih punya user → gagal `DIVISION_IN_USE`.
2. Coba hapus project dengan tiket aktif → gagal `PROJECT_HAS_ACTIVE_TICKETS`.
3. Coba hapus kategori dengan tiket aktif → gagal `CATEGORY_HAS_ACTIVE_TICKETS`.
4. Coba hapus user yang punya tiket → gagal `USER_HAS_TICKETS`.
5. Coba hapus akun sendiri sebagai Admin → tombol disabled atau `SELF_DELETE_FORBIDDEN`.
6. Setelah semua tiket Done, hapus kategori → berhasil; tiket Done tetap menampilkan nama kategori.
7. Cek daftar aktif tidak menampilkan data arsip.

**Bukti:** notifikasi error, status data, dan audit `*.deleted`.

## 7. Scenario F — Attachments

**Tujuan:** membuktikan US-08.

1. Upload satu JPG 2 MB + satu PNG 3 MB; total 5 MB → berhasil.
2. Upload DOCX → `ATTACHMENT_TYPE`.
3. Upload total 15 MB → `ATTACHMENT_TOO_LARGE`.
4. Download attachment sebagai actor yang berhak → file ter-download.
5. Download sebagai user di luar scope → 404.

**Bukti:** modal error, metadata attachment, dan header download.

## 8. Scenario G — Password Reset

**Tujuan:** membuktikan US-24.

1. Buka Forgot Password, masukkan email terdaftar.
2. Cek Mailpit `http://localhost:8025`; buka link.
3. Reset password; login dengan password baru.
4. Coba link yang sama lagi → `INVALID_OR_EXPIRED_TOKEN`.
5. Minta reset untuk email tidak terdaftar; respons harus sama generik.

**Bukti:** email Mailpit, notifikasi sukses, login baru, dan audit `auth.password_reset_completed`.

## 9. Evidence Checklist

- [ ] Screenshot setiap status tiket dan modal.
- [ ] Ticket code dan timestamp terlihat.
- [ ] Notification badge/list.
- [ ] Audit row untuk setiap aksi.
- [ ] Response API untuk error penting (`code`, status).
- [ ] Tidak ada mock di alur yang diuji.

## 10. Reset Data

- Dev/staging: `POST /__test/reset-state` dengan `x-reset-token` dan `{"profile":"dev"|"qa"}`.
- Alternatif: `bun run db:migrate && bun run db:seed` (idempoten) atau truncate tabel data lalu seed.
- Jangan reset production.