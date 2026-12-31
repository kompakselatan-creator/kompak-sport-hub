# Standar wajib rilis dan pemeliharaan Panduan Aplikasi

KOMPAK Sport Hub menggunakan satu sumber konten panduan di aplikasi: alur kerja tiap peran (src/role-workflows.js), panduan penggunaan & FAQ (src/help-center.js), dan SOP, kewenangan, checklist serta pemeliharaan (src/operational-manual.js). Ekspor Markdown dibuat dari sumber yang sama. Panduan tidak memberikan akses tambahan dan bukan penetapan regulasi atau persetujuan resmi.

## Checklist pengembang untuk setiap perubahan kode
1. Baca kebutuhan dan perubahan fitur, menu, label, prasyarat, hak akses, status dan database. Tinjau dampaknya untuk Admin Utama, Panitia, Operator pertandingan, Official/manajer tim dan Pengunjung.
2. Perbarui alur kerja tiap peran yang terpengaruh: lokasi menu/tindakan, prasyarat, langkah, hasil, serah terima dan kondisi berhenti. Pastikan menu terlihat sesuai peran dan penugasan. Perbarui panduan penggunaan dan FAQ, SOP/kewenangan/checklist serta instruksi pemeliharaan yang terkait. Jangan mengklaim fitur yang tidak ada.
3. Ubah versi pada package.json, package-lock.json, src/edition.js, GUIDE_RELEASE pada src/role-workflows.js, versi server manajemen pengguna dan nama cache service worker sesuai rilis baru. MANUAL_VERSION mengikuti GUIDE_RELEASE. Catat perubahan aktual dalam GUIDE_RELEASE.changes dan jelaskan kebutuhan SQL atau tanpa migrasi. Perbarui README dan panduan upgrade.
4. Uji tampilan dan tindakan dengan data fiktif di semua peran, laptop dan HP/PWA, termasuk filter panduan, pencarian, tautan menu, cetak, akses privat dan pemulihan konflik.
5. Setelah peninjauan manusia selesai, jalankan `npm run manual:review -- --confirmed`. Ini menghasilkan ekspor pedoman sesuai versi dan checkpoint hash kode yang ditinjau. Commit file ekspor dan docs/guide-review.json bersama perubahan.
6. Jalankan `npm run manual:check`, `npm test`, `npm run build:demo`, dan build cloud dengan konfigurasi yang sesuai. GitHub Actions dan build Pages akan memeriksa sinkronisasi panduan sebelum deployment. Jangan melonggarkan gate atau memperbarui hash saja tanpa meninjau panduan.
7. Backup, uji staging, terapkan migrasi baru hanya jika perlu, lalu push main. Setelah deploy periksa versi panel, panduan, /api/users dan alur kerja nyata. Informasikan perubahan kepada seluruh petugas.

Gate mendeteksi perubahan file sumber, migrations, scripts, versi maupun ekspor yang tidak ditinjau. Gate tidak menilai kebenaran atau kelengkapan bahasa panduan secara otomatis; pengembang dan pengurus tetap wajib melakukan tinjauan substansi dan uji penerimaan. Tidak perlu menjalankan perintah manual:review di Cloudflare; checkpoint sudah harus ada dalam source yang dipush.
