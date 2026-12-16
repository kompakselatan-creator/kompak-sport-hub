# KOMPAK Sport Hub V1.2

Komunitas Pemuda Kedamin — turnamen futsal/bola voli, sistem gugur, pendaftaran publik, kontrol pemain luar daerah, drawing, jadwal/live score, sponsor, keuangan dan LPJ. Supabase + GitHub + Cloudflare Pages. Prinsip: mudah digunakan, dirawat dan dikembangkan.

**Upgrade dari V1.1:** baca [docs/UPGRADE_V1.2.md](docs/UPGRADE_V1.2.md). Jangan ulangi migrasi awal di database yang sudah online. Backup dan uji staging. Gunakan migrasi tambahan V1.2 saja.

### Fitur baru
- Link & QR event membuka formulir publik langsung tanpa akun/password/OTP. Tidak memerlukan Twilio.
- Sesi tamu Supabase di balik layar menjaga kepemilikan dokumen. Link pelacakan privat hanya untuk status.
- Deadline WIB, slot aktif, idempotensi, lock per-event, kontrol revisi data.
- Admin Manajemen pengguna, penugasan event dan pengaktifan/nonaktif. Pages Function /api/users membutuhkan secret server; jangan letakkan di frontend.
- PWA tetap, akses transaksi online (offline hanya halaman aman), panduan dalam aplikasi.

### Pengembangan lokal
Node >=20. `npm ci`, `npm test`, `npm run dev`, `npm run build:demo`. Demo bukan lingkungan OTP/publik produksi; pengujian alur guest menggunakan fetch mock. Build Cloudflare Pages: `npm run build`, output `dist`. Variabel `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, opsional `KSH_TURNSTILE_SITE_KEY`; secret server `SUPABASE_SERVICE_ROLE_KEY`.

Lihat [panduan upgrade](docs/UPGRADE_V1.2.md) dan [uji integrasi RC1](docs/UJI_INTEGRASI.md). Dokumen versi lama hanya referensi arsip. QR encoder: src/vendor/QR-LICENSE.txt.

Status: build dan pengujian lokal berhasil; database dan platform produksi belum diuji langsung. Jalankan staging dan CI terlebih dahulu.
