# Upgrade V1.4.4 — Edit tim dan dukungan foto bukti pembayaran

Paket lengkap, kumulatif dari V1.4.2 dan V1.4.3. Jangan mengganti
saat pendaftaran ramai; lakukan pengujian staging dahulu.

## Cara melihat dan mengedit tim
- Admin Utama → Pendaftaran → pilih event → Detail atau Edit tim.
- Official/Manajer: dari browser dan sesi yang sama, Portal Publik →
  Pendaftaran saya → Detail → Edit data tim / roster.
- Tim disetujui harus dibuka revisinya dahulu oleh admin/panitia.
- Perubahan hanya saat pendaftaran terbuka dan batas waktu belum lewat.
  Nama dan referensi pembayaran terkunci ketika pembayaran lunas.
- Daftar pemain, official, pelatih/asisten/medis tetap tervalidasi dan
  memakai revision check database. Tidak mengubah mekanisme otorisasi.
- Tautan privat tanda terima hanya untuk status, bukan akses edit.
  Jika sesi hilang, manajer menghubungi panitia; tidak ada login/OTP baru.
- Panitia sesuai penugasan dapat memeriksa roster serta membuka revisi,
  tetapi pengeditan tetap milik admin/official tim.

## Foto bukti pembayaran
- JPG/JPEG, PNG, HEIC/HEIF, WebP, AVIF, GIF, BMP, TIFF/TIF dan PDF.
  MIME umum serta alias tipe foto ditangani; apabila browser tidak
  mengirim MIME, format dikenali dari ekstensi yang didukung.
- Batas 5 MB per file tetap; dokumen identitas tetap PDF/JPG/PNG/WebP.
- Unggah ketika daftar atau lewat Detail → Unggah bukti pembayaran.
- File tidak diubah ke format lain; admin dapat mengunduh file asli.
  Viewer lokal mungkin diperlukan untuk melihat beberapa format.
- HTML, SVG, APK, ZIP, executable dan format bukan foto/PDF ditolak.
  Pemeriksaan ekstensi/MIME bukan pemindai malware; dokumen tetap privat.
- Bukti opsional; kegagalan unggah tidak menghapus registrasi.
- Storage tetap privat, akses pemilik dan admin tidak diperluas.

## Urutan upgrade (database V1.4 sudah berjalan)
1. Backup database serta repo. Jangan melakukan reset atau migrasi awal.
2. Supabase → SQL Editor → New query: jalankan HANYA isi file
   supabase/migrations/202612210005_v144_payment_formats.sql.
   Upgrade ini memperluas daftar MIME pada bucket privat yang sudah ada
   dan mengizinkan ekstensi foto tambahan hanya untuk path pembayaran.
   Tidak menghapus peserta, mengubah akun, maupun membuka akses publik.
3. Ekstrak ZIP ke root repository GitHub, commit dan push main.
4. Cloudflare Pages: npm run build, output dist. Tidak ada perubahan
   environment variables. Tunggu deploy selesai dan buka ulang portal.
5. Uji pada event dan akun ujicoba: daftar tim, edit tim sebelum disetujui,
   upload HEIC dan PNG, cek dokumen admin serta akses yang ditolak dari publik.
6. Jika halaman masih versi lama, tutup/buka ulang PWA atau refresh browser.
   /api/users harus melaporkan 1.4.4.

## Verifikasi pembuatan
39 tes Node mencakup alur form dan edit simulasi, penerimaan format foto,
pembatasan format aktif dan konsistensi daftar ekstensi dengan SQL. Build demo
dan cloud dengan konfigurasi contoh diperiksa. Database/Supabase Storage
produksi dan perangkat iPhone fisik belum diuji. Gunakan staging dan
jangan mengirim pendaftaran fiktif ke event yang aktif.
