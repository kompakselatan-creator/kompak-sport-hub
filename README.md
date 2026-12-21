# KOMPAK Sport Hub V1.5.0 — Team Self-Service · Futsal

Pusat pengelolaan turnamen futsal Komunitas Pemuda Kedamin: pendaftaran tanpa akun, official, pelatih, asisten pelatih, medis, pemain, sistem gugur, verifikasi, DSP, ID Card, jadwal, skor, keuangan, arsip dan PWA.

**V1.5 — Team Self-Service.** Tautan pengelolaan tim privat terpisah dari pelacakan status, pemulihan akses lintas perangkat, penerbitan/rotasi/pencabutan link oleh Admin Utama, serta audit perubahan. Semua fitur V1.4.4 dipertahankan. **Butuh satu SQL tambahan kumulatif dari V1.4.x, bukan instalasi ulang database.** Panduan lengkap: [UPGRADE V1.5](docs/UPGRADE_V1.5.md).

## Mulai cepat
1. Backup. Jika Supabase memakai SQL Editor manual, nonaktifkan integrasi GitHub/automatic branching Supabase (bukan Cloudflare). Paket menyediakan `supabase/config.toml` dengan migrasi otomatis nonaktif.
2. Jalankan `supabase/check_existing_database.sql` untuk memeriksa database. Jika V1.4 sudah terpasang, jalankan HANYA migrasi baru supabase/migrations/202612210006_v15_team_self_service.sql melalui SQL Editor. Jika basis lama belum V1.4, ikuti panduan upgrade berurutan dahulu.
3. Ekstrak seluruh isi ke root clone repository GitHub main. Cloudflare Pages: build command `npm run build`, output `dist`, root kosong. 
4. Pastikan SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY (Text) serta SUPABASE_SERVICE_ROLE_KEY (Secret) di Production. Deploy ulang.
5. Buka /api/users untuk version 1.5.0. Admin Utama → Manajemen pengguna → Periksa server → Buat akun petugas. Akun dibuat tanpa konfirmasi email; hubungkan akun lama dengan email, bukan UUID. Uji staging dahulu.

## Fitur V1.5 (kumulatif)
- Satu formulir: identitas tim, asal tim, satu official/manajer dan WhatsApp, personel pendamping (pelatih/asisten/medis), daftar pemain, nomor punggung unik 1–99, posisi opsional, pembayaran.
- Jumlah pelatih/asisten/medis dapat ditetapkan per event antara 0–3 masing-masing (default 1, boleh kosong). Aturan personel terkunci ketika registrasi sudah ada. Jumlah pemain default 5–14, dan batas maksimal 3 pemain luar daerah hanya untuk pemain.
- Data pendaftaran menjadi DSP, ID Card dan rekap personel tanpa input ulang. ID Card hanya tim resmi (kelayakan disetujui dan lunas). Cetak/simpan PDF melalui browser. Kartu berbasis teks; tidak ada foto individual. DSP adalah daftar skuad terdaftar, bukan susunan pemain awal per pertandingan.
- Admin dan panitia yang ditugaskan melihat roster privat; operator dan publik tidak melihat identitas personel. Official dapat melihat dan mengelola tim yang diberikan hak akses melalui link pengelolaan privat; link tanda terima hanya menunjukkan status. Admin dapat menerbitkan ulang link untuk tim lama tanpa registrasi baru.
- Pendaftaran tanpa OTP/email/password; WA dikonfirmasi manual. Akun petugas dibuat Admin Utama dan langsung aktif tanpa email konfirmasi.
- Supabase menjaga transaksi, batas waktu, kuota, revisi dan idempotensi; konfigurasi PWA, penjadwalan, bagan gugur, skor, keuangan Admin, pengumuman dan panduan aplikasi dipertahankan.
- Data V1.2/V1.3 tetap terbaca; detail baru pada data lama bisa kosong sampai roster diperbarui melalui alur yang diizinkan. Cabang olahraga lain tidak dihapus.

## Pengembangan dan tes
Node >=20: `npm ci`, `npm test`, `npm run dev` (demo), `npm run build:demo`. Build cloud membutuhkan URL dan publishable key asli. Jangan simpan data nyata di demo.
44 tes Node lulus; build demo dan cloud simulasi diperiksa. Tes PostgreSQL (termasuk concurrency dan metadata baru) serta E2E Chromium disertakan dalam CI; eksekusi database dan browser penuh belum dilakukan di lingkungan pembuatan. Uji staging diperlukan. Panduan versi lama hanya arsip teknis.
