> **Arsip:** Untuk perbaikan error layanan manajemen pengguna, ikuti [UPGRADE_V1.4.2.md](UPGRADE_V1.4.2.md). Tidak ada SQL upgrade baru.

# V1.4.1 Futsal — perbaikan Supabase Preview dan manajemen pengguna

## A. Penyebab masalah GitHub
Pesan `relation "admins" already exists (SQLSTATE 42P07)` berasal dari Supabase Preview, pada migrasi awal 202612140001_initial.sql. Tabel ksh.admins sudah tersedia pada database yang sedang dimigrasi, tetapi integrasi mencoba menjalankan CREATE TABLE lagi. Kemungkinan riwayat migrasi tidak cocok dengan schema karena SQL lama dijalankan langsung melalui SQL Editor.

**Tidak ada migrasi database baru pada V1.4.1.** Empat file migrasi terdahulu dipertahankan byte-for-byte; jangan menghapus tabel, menjalankan ulang SQL awal, reset produksi, atau menambahkan IF NOT EXISTS secara massal.

### Jalur yang dipilih: SQL Editor manual untuk database yang sudah ada
1. Backup database dan simpan commit produksi saat ini. Sebelum push, buka settings integrasi GitHub di dashboard **Supabase** (bukan GitHub/Cloudflare). Nonaktifkan automatic branching/migration atau disconnect integrasi GitHub milik Supabase bila database dikelola manual. Jangan putus koneksi GitHub dari Cloudflare Pages. Periksa apakah ada preview branch tersendiri; jangan reset/hapus produksi.
2. Paket menyediakan supabase/config.toml dengan db.migrations.enabled=false dan db.seed.enabled=false, agar branching tidak menjalankan kembali SQL historis secara otomatis. Kami tetap menyimpan migrasi untuk CI/fresh install. Konfigurasi ini tidak mengubah history yang sudah terlanjur tidak sinkron dan bukan pengganti pemutusan integrasi yang tidak digunakan.
3. Buka SQL Editor pada project produksi yang benar, jalankan supabase/check_existing_database.sql (hanya pemeriksaan, tanpa perubahan). Bila semua fungsi/tabel utama true dan kedua indikator roster V1.4 true, lanjutkan deploy tanpa SQL tambahan. Jumlah tabel yang diharapkan dari instalasi ini 14. Bila roster V1.4 false dan fungsi V1.2 telah terpasang lengkap, gunakan migrasi 202612160004_v14_personnel.sql setelah backup & staging. Bila admin_check/user_manage/managed_users tidak ada, hentikan dan periksa schema dulu; jangan jalankan ulang migrasi lama hanya berdasarkan satu tabel.
4. Hasil Supabase Preview pada commit lama tidak berubah dengan mengunggah patch. Setelah integrasi manual dimatikan, periksa deployment Cloudflare, bukan status Preview lama. GitHub Actions CI tetap menguji semua migrasi pada database PostgreSQL bersih.

### Bila ingin menggunakan migrasi GitHub otomatis lagi (opsional, bukan syarat)
Ikuti https://supabase.com/docs/guides/deployment/database-migrations dan https://supabase.com/docs/guides/deployment/branching/github-integration. Hubungkan CLI ke database/branch yang tepat, jalankan supabase migration list --remote; bandingkan schema nyata dengan setiap file. Hanya setelah diverifikasi seluruh perubahan sebuah versi benar-benar ada, gunakan `supabase migration repair --status applied <versi> --remote` pada versi yang hilang. Jangan menandai semua versi applied tanpa verifikasi, dan jangan reset database hidup. Setelah history konsisten, baru aktifkan kembali migrations. CLI repair hanya mengoreksi catatan, tidak melakukan SQL isi migrasi. Jika ragu, tetap gunakan jalur manual di atas.

## B. GitHub + Cloudflare
Ekstrak paket, salin semua isi ke root repository main yang sudah terhubung. Pastikan folder functions (termasuk _shared), docs, scripts, src, supabase, tests, .github, package.json, package-lock.json, .gitignore dan .env.example ikut. Gunakan Git/GitHub Desktop agar file tersembunyi ikut. ZIP tidak boleh diunggah sebagai satu file.
Hapus dari repository dua tes usang V1.1 (tests/v11-ui.test.mjs dan tests/v11.test.mjs) bila masih ada; script npm test kini menjalankan tes aktif saja, sehingga sisa file usang tidak menggagalkan CI. File SQL V1.1 tetap dipertahankan sebagai migrasi historis.
Cloudflare Pages Settings → Production:
- Branch main; Build command npm run build; Build output dist; Root directory kosong.
- SUPABASE_URL (Text), SUPABASE_PUBLISHABLE_KEY (Text).
- SUPABASE_SERVICE_ROLE_KEY (Secret, bukan Text): sb_secret_ atau legacy JWT service_role. Alias SUPABASE_SECRET_KEY didukung. Harus dari project yang sama. Jangan kirim key ke chat/GitHub, jangan masuk ke src/config.js. URL/publishable config dibundel juga pada Pages Function ketika build, secret hanya dibaca di runtime.
Simpan sebelum buat deployment baru. Jangan mengganti key yang masih baik. Endpoint https://kompak-sport-hub.pages.dev/api/users harus mengembalikan JSON version 1.4.1. Jika HTML/404, periksa folder functions, root, routing dan deploy. Jika PWA masih versi lama, tutup aplikasi lalu muat ulang online.

## C. Buat akun langsung dari aplikasi
1. Login Admin Utama → Manajemen pengguna → Periksa server. Hasil kesiapan menunjukkan pesan spesifik; tidak akan membuat akun.
2. Klik Buat akun petugas. Aplikasi memeriksa konfigurasi terlebih dahulu. Isi nama, email aktif, password minimal 12 karakter, peran Panitia/Operator, dan event bila ada. Klik Buat akun.
3. Akun dibuat melalui Auth Admin API server dengan email_confirm=true. Penugasan tersimpan dengan RPC admin-only; email/password tidak perlu dimasukkan lagi ke SQL Editor. Login akun petugas dari jendela privat. Jangan gunakan akun bersama.
4. Jika akun Auth sempat terbentuk tetapi penugasan gagal, muat ulang daftar pengguna. Jika belum masuk daftar, klik Hubungkan akun lama, isi email yang sama, nama, peran, dan event. Server mencari email persis pada akun Auth aktif, hanya Admin Utama boleh melakukannya, dan tidak mengirim daftar Auth ke browser. Pencarian dibatasi 2.000 akun pertama untuk menghindari permintaan berlebih; akun yang sudah aktif/terhubung dikelola dari daftar. Akun lama yang belum dikonfirmasi tidak diaktifkan diam-diam.
5. Uji peran, akses event dan nonaktif/aktif. Official pendaftaran tetap tanpa akun, password, atau OTP.
Secret Cloudflare merupakan syarat keamanan, bukan pekerjaan per akun. Bila Periksa server menyatakan secret belum terbaca, masukkan Secret pada Production lalu deploy ulang. Jangan memakai publishable key sebagai secret.

## D. Pengujian
29 tes Node lokal lulus; termasuk admin-only, akun baru auto-confirm, pemeriksaan schema, pemulihan akun via email, dan penolakan non-admin. Build demo/cloud simulasi serta keamanan bundle diuji. Tidak ada akses langsung ke project Supabase/Cloudflare asli, sehingga pemeriksaan kesiapan dan pembuatan akun nyata harus dilakukan oleh Admin Utama setelah deploy. CI memuat pengujian PostgreSQL dan browser, belum dijalankan di server sebenarnya.
