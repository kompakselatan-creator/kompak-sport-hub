# V2.0.3 — Responsive Sidebar Hotfix

## Masalah
Daftar menu Admin Utama lebih tinggi dari viewport desktop pada zoom 100% dan tidak bisa digulir secara mandiri, sehingga menu paling bawah terpotong.

## Perbaikan
- Daftar menu dapat digulir vertikal di desktop, terpisah dari konten.
- Tombol Panduan Aplikasi berada di luar wilayah daftar scroll, tetap mudah dijangkau.
- Posisi scroll daftar dipertahankan saat render ulang.
- Layar kecil tetap menggunakan navigasi horizontal; tombol panduan dipisah. Sidebar tidak tampil pada hasil cetak.
- Tidak mengubah hak pengguna ataupun workflow dan data Supabase.

## Upgrade
Gunakan paket lengkap. Backup repository, uji di staging, lalu salin seluruh isi ZIP ke root repository lama. Commit ke main satu kali; pertahankan konfigurasi Cloudflare Pages yang sudah bekerja. Tidak ada SQL baru pada V2.0.3; jangan ulang migrasi. Setelah deploy, refresh aplikasi/PWA dan periksa nomor versi 2.0.3.

## Uji penerimaan
Buka Chrome zoom 100%, misalnya viewport 1366 × 650; gulir daftar menu sidebar hingga Pengaturan/Manajemen pengguna. Pastikan Panduan Aplikasi tetap terlihat, klik dan periksa menu aktif. Uji pada layar lebih kecil, HP dan saat refresh konten. Cetak panduan untuk memastikan sidebar tidak tercetak. Tes browser E2E untuk viewport kecil ditambahkan dalam CI; perlu uji langsung setelah deploy.
