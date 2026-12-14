# User Stories — Ticketing Support System

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Corrected numbering from Gate 0.10b  
**Phase:** Spec

Source: the local BA workbook (gitignored; not committed). IDs follow the corrected mapping in `docs/decisions/2026-12-07-gate-10b-ba-resolution.md`.

| US ID | Title | Persona | Action | Business Value | FE | BE |
| --- | --- | --- | --- | --- | --- | --- |
| US-01 | Mengelola Data Pengguna | Admin | Menambah, melihat, mengubah, dan menghapus data pengguna | Data pengguna selalu valid dan sesuai struktur organisasi | Darrel | Mahes |
| US-02 | Mengelola Data Role Pengguna | Admin | Menambah, melihat, mengubah, dan menghapus role beserta permission | Setiap role mendapat menu dan fitur berbeda | Darrel | Mahes |
| US-03 | Mengelola Data Divisi | Admin | Menambah, melihat, mengubah, dan menghapus divisi | Divisi tersimpan dan jelas saat pembuatan tiket | Azis | Mahes |
| US-04 | Mengelola Data Project | Admin | Menambah, melihat, mengubah, dan menghapus project | Project aktif diketahui | Darrel | Mahes |
| US-05 | Mengelola Data Kategori Tiket | Admin | Menambah, melihat, mengubah, dan menghapus kategori tiket | Tiket memiliki kategori spesifik | Azis | Mahes |
| US-06 | Mendaftarkan Akun | User | Mendaftarkan akun ke sistem | Mendapatkan akses masuk | Azis | Mahes |
| US-07 | Login ke Sistem | Admin, User, Agent, Head of Division | Masuk dengan username dan password | Mengakses fitur sesuai akun | Azis | Mahes |
| US-08 | Membuat Tiket Baru | User, Agent, Head of Division | Membuat tiket dengan judul, deskripsi, kategori, project, divisi tujuan, dan lampiran | Divisi tujuan mengetahui masalah | Darrel | Mahes |
| US-09 | Melihat Daftar Tiket | Admin, User, Agent, Head of Division | Melihat daftar tiket sesuai peran | Memantau status dan progres | Azis | Mahes |
| US-10 | Filter Tampilan Daftar Tiket | Admin, User, Agent, Head of Division | Memfilter daftar tiket | Menemukan tiket tertentu | Azis | Mahes |
| US-11 | Halaman Detail Tiket | User, Agent, Head of Division | Melihat detail tiket yang relevan | Dasar untuk aksi lanjutan | Darrel | Mahes |
| US-12 | Set Ticket Priority | Head of Division | Mengatur prioritas tiket | Mengetahui urgensi | Darrel | Mahes |
| US-13 | Assign Issue Ticketing | Head of Division | Menunjuk Agent di divisinya | Tiket ditangani pihak yang dituju | Azis | Mahes |
| US-14 | Notifikasi Status | User, Agent, Head of Division | Menerima informasi tiket masuk, pending, dan fixed | Mengetahui info terbaru | Darrel | Mahes |
| US-15 | Halaman Dashboard Pelaporan | Admin, User, Agent, Head of Division | Melihat ringkasan statistik tiket | Gambaran beban kerja dan status | Darrel | Mahes |
| US-16 | Monitoring Ticket Status | Admin, User, Agent, Head of Division | Melihat status tiket dengan ticket code | Memantau status terbaru | Darrel | Mahes |
| US-17 | Logout dari Sistem | Admin, User, Agent, Head of Division | Keluar dari sistem | Berganti akun dan mencegah akses | Azis | Mahes |
| US-18 | Audit Trail System | Admin | Melihat catatan aktivitas sistem beserta pelaku, tanggal, dan jam | Memudahkan audit | Azis | Mahes |
| US-20 | Memberi Komentar pada Tiket | User, Agent, Head of Division | Mengirim komentar pada tiket yang relevan | Pembuat dan penangan bertukar informasi | Darrel | Mahes |
| US-21 | Mengirim Informasi Pending dan Melanjutkan Pengerjaan | Agent, Head of Division | Menandai Pending dengan estimasi dan alasan, lalu melanjutkan | Pembuat tahu tiket tertunda dan tiket tidak berhenti | Azis | Mahes |
| US-22 | Menandai Tiket Fixed | Agent, Head of Division | Menandai issue selesai dikerjakan | Pembuat tahu pekerjaan selesai | Darrel | Mahes |
| US-23 | Konfirmasi Penyelesaian Tiket | Pembuat tiket | Mengonfirmasi apakah masalah Fixed sudah selesai | Tiket hanya Done setelah dikonfirmasi | Darrel | Mahes |
| US-24 | Lupa dan Reset Password Mandiri | Admin, User, Agent, Head of Division | Meminta link reset dan membuat password baru | Masuk kembali tanpa bantuan Admin | Azis | Mahes |

**Scope:** 23 in-scope user stories. US-19 Workflow Management is removed by `docs/decisions/2026-12-14-us19-workflow-out-of-scope.md`; AC-19.01 to AC-19.12 are removed with it.
