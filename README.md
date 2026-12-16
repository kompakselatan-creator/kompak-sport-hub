# KOMPAK Sport Hub V1.4.0 — Edisi Futsal

Pusat pengelolaan turnamen futsal Komunitas Pemuda Kedamin: pendaftaran tanpa akun, official, pelatih, asisten pelatih, medis, pemain, sistem gugur, verifikasi, DSP, ID Card, jadwal, skor, keuangan, arsip dan PWA.

**Upgrade dari V1.2/V1.3:** jalankan hanya migrasi tambahan `supabase/migrations/202612160004_v14_personnel.sql` setelah backup dan uji staging, lalu deploy source V1.4. Migration ini menambah fungsi validasi/penyimpanan metadata roster, tidak menghapus tabel, event, akun, pembayaran atau riwayat. Jangan jalankan ulang SQL awal, V1.1 atau V1.2.

## Mulai cepat
1. Ikuti [Panduan upgrade V1.4](docs/UPGRADE_V1.4.md). Verifikasi SQL: schemaVersion 1.2 dan rosterVersion 1.4.
2. Ekstrak semua isi ZIP ke root clone GitHub yang ada (folder package.json), review perubahan dan push main. Jangan mengunggah ZIP, .env, kredensial, dist, atau node_modules.
3. Cloudflare Pages: branch main, build command `npm run build`, output `dist`, root kosong.
4. Pertahankan SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY sebagai Text, serta SUPABASE_SERVICE_ROLE_KEY sebagai Secret di Production. Deploy ulang.
5. Periksa /api/users: version 1.4.0, edition futsal. Admin → Manajemen pengguna → Periksa server.
6. Uji pada staging event fiktif sebelum menerima pendaftaran sungguhan.

## Fitur V1.4
- Satu formulir: identitas tim, asal tim, satu official/manajer dan WhatsApp, personel pendamping (pelatih/asisten/medis), daftar pemain, nomor punggung unik 1–99, posisi opsional, pembayaran.
- Jumlah pelatih/asisten/medis dapat ditetapkan per event antara 0–3 masing-masing (default 1, boleh kosong). Aturan personel terkunci ketika registrasi sudah ada. Jumlah pemain default 5–14, dan batas maksimal 3 pemain luar daerah hanya untuk pemain.
- Data pendaftaran menjadi DSP, ID Card dan rekap personel tanpa input ulang. ID Card hanya tim resmi (kelayakan disetujui dan lunas). Cetak/simpan PDF melalui browser. Kartu berbasis teks; tidak ada foto individual. DSP adalah daftar skuad terdaftar, bukan susunan pemain awal per pertandingan.
- Admin dan panitia yang ditugaskan melihat roster privat; operator dan publik tidak melihat identitas personel. Official melihat roster miliknya dengan sesi pendaftaran yang sama. Link tanda terima privat hanya menunjukkan status.
- Pendaftaran tanpa OTP/email/password; WA dikonfirmasi manual. Akun petugas dibuat Admin Utama dan langsung aktif tanpa email konfirmasi.
- Supabase menjaga transaksi, batas waktu, kuota, revisi dan idempotensi; konfigurasi PWA, penjadwalan, bagan gugur, skor, keuangan Admin, pengumuman dan panduan aplikasi dipertahankan.
- Data V1.2/V1.3 tetap terbaca; detail baru pada data lama bisa kosong sampai roster diperbarui melalui alur yang diizinkan. Cabang olahraga lain tidak dihapus.

## Pengembangan dan tes
Node >=20: `npm ci`, `npm test`, `npm run dev` (demo), `npm run build:demo`. Build cloud membutuhkan URL dan publishable key asli. Jangan simpan data nyata di demo.
27 tes Node lulus; build demo dan cloud simulasi diperiksa. Tes PostgreSQL (termasuk concurrency dan metadata baru) serta E2E Chromium disertakan dalam CI; eksekusi database dan browser penuh belum dilakukan di lingkungan pembuatan. Uji staging diperlukan. Panduan versi lama hanya arsip teknis.
