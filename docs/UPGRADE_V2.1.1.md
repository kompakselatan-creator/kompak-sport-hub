# Upgrade KOMPAK Sport Hub V2.1.1 — Role-Based Operational Guide

## Pemasangan
Jika V2.1.0 telah diterapkan (termasuk migrasi 0010), **tidak ada SQL tambahan**. Jangan menjalankan ulang migrasi. Seluruh tabel, RPC dan Storage tetap seperti V2.1.0. Jika database masih V2.0.x, ikuti docs/UPGRADE_V2.1.0.md terlebih dahulu.

1. Backup source dan data seperti biasa; simpan commit versi sebelumnya.
2. Ekstrak isi ZIP lengkap ke root repository GitHub yang sudah tertaut ke Cloudflare Pages (bukan unggah ZIP sebagai satu file). Pastikan file baru src/role-workflows.js, scripts/manual-check.mjs, scripts/manual-content.mjs, docs/guide-review.json, docs/PEDOMAN_OPERASIONAL_V2.1.1.md dan file lainnya ikut dipush. Sertakan folder tersembunyi .github.
3. Push main sekali. Cloudflare Pages tetap npm run build, output dist dan konfigurasi Supabase sebelumnya. Build memeriksa keselarasan panduan.
4. Tunggu deployment selesai. Tutup/buka kembali aplikasi browser atau PWA untuk memuat versi baru; panel, /api/users dan Panduan Aplikasi harus menampilkan V2.1.1.
5. Buka Panduan aplikasi → Alur kerja (tab awal). Pilih tahap, cari kata kunci, baca lokasi menu, prasyarat, langkah, hasil dan serah terima. Tombol Buka menu hanya navigasi dan tidak memberikan akses baru. Saran langkah berikutnya didasarkan pada status event, bukan status pekerjaan yang sudah diselesaikan.
6. Admin dapat memilih jenis panduan dalam panel untuk mempelajari semua peran. Panitia/operator/official langsung melihat panduan masing-masing. Portal publik → Panduan dapat memilih Official / manajer tim atau Pengunjung tanpa login. Panduan dapat dicetak per bagian. Seluruh fitur sebelumnya termasuk Realtime, tata tertib PDF dan cetak nametag dipertahankan.

## Uji penerimaan (data fiktif, staging)
- Login masing-masing Admin Utama, Panitia, Operator, dan akses tim melalui tautan privat. Pastikan panduan memuat masing-masing alur, bukan hanya hak admin. Buka Panduan portal tanpa login.
- Uji filter tahap, pencarian 'tata tertib', 'nametag', 'DSP', 'konflik' dan 'LPJ' sesuai peran; uji pintasan menu dan cetak dari laptop/HP.
- Uji bahwa panduan Admin dapat beralih peran untuk referensi dan tidak mengubah hak akses. Akun Panitia/Operator resmi tidak boleh mendapatkan menu keuangan atau manajemen pengguna.
- Uji unduhan PDF tata tertib pada daftar dan edit tim, akses tanpa login, sinkronisasi HP–laptop, serta satu kartu nametag. Semua fitur tetap pada schema V2.1.0.
- Jika build menolak panduan yang belum ditinjau, pastikan file checkpoint dan ekspor lengkap ikut dipush. Jangan mematikan pemeriksaan. Jika memang mengubah source, ikuti docs/PEDOMAN_RILIS_PANDUAN.md sebelum rilis.

## Kebijakan pembaruan panduan
Setiap perubahan fitur, menu, hak akses atau alur harus ditinjau pada Panduan Aplikasi sebelum deploy berikutnya. Build akan menolak source yang berbeda dari checkpoint tinjauan atau versi/ekspor yang tidak sesuai. Ini adalah pengaman proses untuk pengembang; isi pedoman masih membutuhkan peninjauan nyata dan persetujuan regulasi oleh KOMPAK.
