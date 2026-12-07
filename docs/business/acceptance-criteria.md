# Acceptance Criteria — Ticketing Support System

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Corrected numbering from Gate 0.10b  
**Phase:** Spec

Source: the local BA workbook (gitignored; not committed). The AC IDs below use the corrected US/AC mapping from `docs/decisions/2026-12-07-gate-10b-ba-resolution.md`. The five missing criteria after AC-11.04 are intentional (finding F-04).

| AC ID | US | Scenario |
| --- | --- | --- |
| AC-01.01 | US-01 | Mengakses menu "Users" |
| AC-01.02 | US-01 | Melihat modal Add User |
| AC-01.03 | US-01 | Menambahkan pengguna baru |
| AC-01.04 | US-01 | Batal menambahkan pengguna baru |
| AC-01.05 | US-01 | Melihat modal Edit User |
| AC-01.06 | US-01 | Mengedit pengguna yang telah ditambahkan |
| AC-01.07 | US-01 | Batal mengedit pengguna yang telah ditambahkan |
| AC-01.08 | US-01 | Melihat modal konfirmasi penghapusan pengguna |
| AC-01.09 | US-01 | Menghapus pengguna yang telah ditambahkan |
| AC-01.10 | US-01 | Batal menghapus pengguna yang telah ditambahkan |
| AC-01.11 | US-01 | Gagal menambahkan pengguna karena username duplikat |
| AC-01.12 | US-01 | Admin tidak bisa menghapus akun milik sendiri |
| AC-01.13 | US-01 | Mengosongkan field "Role" saat menambahkan pengguna baru |
| AC-01.14 | US-01 | Gagal menghapus pengguna yang terhubung dengan tiket |
| AC-01.15 | US-01 | Gagal menambahkan pengguna karena field wajib belum diisi |
| AC-01.16 | US-01 | Gagal menambahkan pengguna karena email sudah dipakai |
| AC-02.01 | US-02 | Mengakses menu "Roles" |
| AC-02.02 | US-02 | Muncul modal "Create Role" |
| AC-02.03 | US-02 | Melihat Section Permission di modal "Create Role" |
| AC-02.04 | US-02 | Menambahkan role pengguna baru |
| AC-02.05 | US-02 | Muncul modal "Edit Role" |
| AC-02.06 | US-02 | Melihat Section Permission di modal "Edit Role" |
| AC-02.07 | US-02 | Mengedit role pengguna yang telah ditambahkan |
| AC-02.08 | US-02 | Batal mengedit role |
| AC-02.09 | US-02 | Melihat modal konfirmasi penghapusan role |
| AC-02.10 | US-02 | Menghapus role pengguna yang telah ditambahkan |
| AC-02.11 | US-02 | Batal menghapus role yang telah ditambahkan |
| AC-02.12 | US-02 | Melihat permission dari masing-masing role |
| AC-03.01 | US-03 | Mengakses menu "Division Management" |
| AC-03.02 | US-03 | Melihat modal Add Division |
| AC-03.03 | US-03 | Membuat divisi yang baru |
| AC-03.04 | US-03 | Batal membuat divisi baru |
| AC-03.05 | US-03 | Melihat modal Edit Division |
| AC-03.06 | US-03 | Mengubah divisi yang telah ditambahkan |
| AC-03.07 | US-03 | Melihat modal konfirmasi penghapusan divisi yang sudah ditambahkan |
| AC-03.08 | US-03 | Menghapus divisi yang telah ditambahkan |
| AC-03.09 | US-03 | Batal menghapus divisi |
| AC-03.10 | US-03 | Gagal menghapus divisi yang masih memiliki pengguna |
| AC-04.01 | US-04 | Mengakses menu "Projects" |
| AC-04.02 | US-04 | Melihat modal Add Project |
| AC-04.03 | US-04 | Menambahkan project yang baru |
| AC-04.04 | US-04 | Melihat modal Edit Project |
| AC-04.05 | US-04 | Mengubah project yang sudah ditambahkan |
| AC-04.06 | US-04 | Batal mengubah project |
| AC-04.07 | US-04 | Melihat modal konfirmasi penghapusan project |
| AC-04.08 | US-04 | Menghapus project yang sudah ditambahkan |
| AC-04.09 | US-04 | Batal menghapus project yang sudah ditambahkan |
| AC-04.10 | US-04 | Menambahkan project yang masih aktif dikerjakan |
| AC-04.11 | US-04 | Gagal menyimpan project dengan tanggal akhir yang diatur sebelum tanggal mulai project |
| AC-04.12 | US-04 | Gagal menghapus project yang terhubung dengan tiket |
| AC-05.01 | US-05 | Mengakses menu "Category Management" |
| AC-05.02 | US-05 | Melihat modal Add Category |
| AC-05.03 | US-05 | Membuat kategori yang baru |
| AC-05.04 | US-05 | Batal membuat kategori baru |
| AC-05.05 | US-05 | Melihat modal Edit Category |
| AC-05.06 | US-05 | Mengubah kategori yang telah ditambahkan |
| AC-05.07 | US-05 | Melihat modal konfirmasi penghapusan kategori yang sudah ditambahkan |
| AC-05.08 | US-05 | Menghapus kategori yang telah ditambahkan |
| AC-05.09 | US-05 | Batal menghapus kategori |
| AC-05.10 | US-05 | Gagal menghapus kategori yang terhubung dengan tiket yang masih aktif |
| AC-06.01 | US-06 | Mengakses halaman "Register" |
| AC-06.02 | US-06 | Mendaftarkan akun pengguna |
| AC-06.03 | US-06 | Pengguna mendapatkan role User secara default by sistem |
| AC-06.04 | US-06 | Gagal mendaftarkan akun karena ada field yang belum diisi |
| AC-06.05 | US-06 | Gagal mendaftarkan akun karena ada username yang sama sudah terdaftar |
| AC-06.06 | US-06 | Gagal mendaftarkan akun karena email sudah terdaftar |
| AC-07.01 | US-07 | Login berhasil dengan kredensial yang valid |
| AC-07.02 | US-07 | Sesi pengguna tetap aktif setelah menutup tab browser |
| AC-07.03 | US-07 | Login gagal karena kredensial salah |
| AC-07.04 | US-07 | Akses halaman terproteksi tanpa otentikasi |
| AC-08.01 | US-08 | Mengakses menu "New Ticket" |
| AC-08.02 | US-08 | Membuat tiket baru untuk pembuatan email baru |
| AC-08.03 | US-08 | Copy Ticket code |
| AC-08.04 | US-08 | Membuat tiket baru untuk issue project |
| AC-08.05 | US-08 | Bisa menambahkan beberapa file attachment dengan total ukuran file 10 Mb |
| AC-08.06 | US-08 | Ticket Code ter-generate oleh sistem ketika membuat tiket baru |
| AC-08.07 | US-08 | Gagal menyimpan tiket karena ada field mandatory yang belum diisi |
| AC-08.08 | US-08 | Gagal menyimpan tiket karena format file tidak sesuai |
| AC-08.09 | US-08 | Gagal menyimpan tiket karena total ukuran file melebihi 10 Mb |
| AC-09.01 | US-09 | Mengakses halaman "All Tickets" |
| AC-09.02 | US-09 | Melihat tiket yang ditugaskan kepada saya |
| AC-09.03 | US-09 | Melihat tiket yang saya buat |
| AC-09.04 | US-09 | Administrator dapat melihat tiket dari seluruh divisi |
| AC-09.05 | US-09 | Paginasi memuat data halaman berikutnya dengan benar |
| AC-09.06 | US-09 | Tampilan halaman saat tidak ada tiket yang bisa ditampilkan |
| AC-09.07 | US-09 | Head of Division melihat semua tiket yang ditujukan ke divisinya |
| AC-10.01 | US-10 | Melihat opsi filter di section Filter |
| AC-10.02 | US-10 | Melihat isi dropdown filter by status |
| AC-10.03 | US-10 | Melihat isi dropdown filter sort by |
| AC-10.04 | US-10 | Melihat isi dropdown filter by Order |
| AC-10.05 | US-10 | Mengaplikasikan filter |
| AC-11.01 | US-11 | Melihat detail tiket yang saya buat untuk pembuatan email baru PPU |
| AC-11.02 | US-11 | Melihat detail tiket yang saya buat untuk issue project |
| AC-11.03 | US-11 | Melihat detail tiket yang ditujukan untuk saya |
| AC-11.04 | US-11 | Perubahan status saat divisi yang dituju sudah melihat detail tiket |
| AC-11.10 | US-11 | Melihat detail tiket yang ditugaskan kepada saya (Agent) |
| AC-12.01 | US-12 | Menentukan Prioritas Tiket |
| AC-12.02 | US-12 | Prioritas default untuk tiket baru |
| AC-13.01 | US-13 | Assign member untuk menangani tiket |
| AC-13.02 | US-13 | Perubahan status ketika head of division melakukan assign member |
| AC-14.01 | US-14 | Menerima notifikasi setiap tiket masuk yang ditujukan untuk saya |
| AC-14.02 | US-14 | Menerima notifikasi setiap ada update informasi terbaru dari tiket yang saya buat |
| AC-15.01 | US-15 | Melihat halaman Dashboard |
| AC-15.02 | US-15 | Melihat Recent Tickets |
| AC-15.03 | US-15 | Melihat detail tiket di Recent Tickets |
| AC-15.04 | US-15 | Data Dashboard sesuai tiket yang dapat diakses pengguna |
| AC-16.01 | US-16 | Fitur search yang ditampilkan dalam Floating Search Bar |
| AC-16.02 | US-16 | Melihat modal "Check Ticket Status" |
| AC-16.03 | US-16 | Monitoring progress tiket yang dibuat |
| AC-16.04 | US-16 | Mencari tiket dengan kode yang tidak ada |
| AC-16.05 | US-16 | Mencari tiket yang tidak dapat diakses oleh pengguna |
| AC-17.01 | US-17 | Logout Akun |
| AC-18.01 | US-18 | Melihat audit trail secara keseluruhan |
| AC-18.02 | US-18 | Melihat audit trail berdasarkan tanggal |
| AC-18.03 | US-18 | Melihat audit trail berdasarkan process's owner |
| AC-18.04 | US-18 | Sistem mencatat aktivitas secara otomatis |
| AC-19.01 | US-19 | Mengakses menu Workflow |
| AC-19.02 | US-19 | Melihat modal "Create Workflow" |
| AC-19.03 | US-19 | Menambahkan workflow yang baru |
| AC-19.04 | US-19 | Mengatur status aktivasi workflow |
| AC-19.05 | US-19 | Melihat modal "Edit Workflow" |
| AC-19.06 | US-19 | Mengubah workflow yang sudah ditambahkan |
| AC-19.07 | US-19 | Melihat modal konfirmasi penghapusan workflow |
| AC-19.08 | US-19 | Menghapus workflow yang sudah ditambahkan |
| AC-19.09 | US-19 | Batal menghapus workflow |
| AC-19.10 | US-19 | Melihat modal "Test Workflow" |
| AC-19.11 | US-19 | Menguji workflow yang sudah dibuat |
| AC-19.12 | US-19 | Batal menguji workflow yang dibuat |
| AC-20.01 | US-20 | Memberi komentar |
| AC-20.02 | US-20 | User membalas komentar |
| AC-21.01 | US-21 | Melihat modal Pending |
| AC-21.02 | US-21 | Memberi keterangan pending |
| AC-21.03 | US-21 | Perubahan status saat divisi yang dituju mengirim informasi pending tiket |
| AC-21.04 | US-21 | Melanjutkan pengerjaan tiket yang sedang Pending |
| AC-22.01 | US-22 | Submit penyelesaian issue |
| AC-22.02 | US-22 | Tombol Fixed tidak dapat digunakan saat tiket Pending |
| AC-23.01 | US-23 | Melihat modal konfirmasi penyelesaian tiket |
| AC-23.02 | US-23 | Menutup tiket setelah dikonfirmasi selesai |
| AC-23.03 | US-23 | Mengembalikan tiket ke pengerjaan karena masalah belum selesai |
| AC-23.04 | US-23 | Tombol Done hanya dapat digunakan saat tiket Fixed |
| AC-24.01 | US-24 | Mengakses halaman Lupa Password dari halaman Login |
| AC-24.02 | US-24 | Meminta link reset password dengan email terdaftar |
| AC-24.03 | US-24 | Meminta link reset password dengan email tidak terdaftar |
| AC-24.04 | US-24 | Gagal meminta link reset password karena email kosong atau format salah |
| AC-24.05 | US-24 | Membuka link reset password yang valid |
| AC-24.06 | US-24 | Reset password berhasil |
| AC-24.07 | US-24 | Login menggunakan password baru setelah direset |
| AC-24.08 | US-24 | Login menggunakan password lama setelah direset |
| AC-24.09 | US-24 | Membuka link reset password yang tidak valid atau kedaluwarsa |
| AC-24.10 | US-24 | Gagal reset password karena field belum diisi |
| AC-24.11 | US-24 | Gagal reset password karena konfirmasi tidak sama |
