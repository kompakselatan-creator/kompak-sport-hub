> **Arsip:** Untuk instalasi manual dan manajemen pengguna V1.4.1, gunakan [UPGRADE_V1.4.1.md](UPGRADE_V1.4.1.md). Jangan jalankan ulang migrasi lama pada database yang sudah digunakan.

# Panduan upgrade V1.4.0 Futsal
Untuk proyek KOMPAK yang telah memakai database V1.2 atau V1.3.

## 1. Database — satu migrasi tambahan
Jadwalkan pemeliharaan saat tidak ada pendaftaran aktif. Backup database, bucket dokumen dan commit aplikasi. Uji pada salinan/staging lebih dahulu.
Buka Supabase → SQL Editor → New query. Salin isi `supabase/migrations/202612160004_v14_personnel.sql`, lalu Run. Jangan jalankan SQL awal atau migrasi lama pada database yang sudah digunakan. Jangan menjalankan file tes SQL pada project nyata.

Verifikasi di SQL Editor:
```sql
select public.ksh_state()->>'schemaVersion' as schema_dasar,
       public.ksh_state()->>'rosterVersion' as versi_roster;
```
Hasil yang diharapkan: 1.2 dan 1.4. Migrasi menambah fungsi dan atribut JSON, bukan tabel baru. Tidak menghapus data lama. Pada instalasi kosong saja, jalankan keempat migrasi secara berurutan, kemudian bootstrap Admin Utama sesuai panduan lama.

## 2. GitHub
Ekstrak ZIP. Gunakan clone repository yang sudah terhubung dari GitHub Desktop/Git atau GitHub Upload files. Salin isi paket ke root repository (bukan folder induk); sertakan docs, functions, scripts, src, supabase, tests, package.json, package-lock.json, README.md, .github dan dotfiles. Ganti file bernama sama. Periksa modifikasi khusus Anda sebelum commit. Push main tanpa force push. Jangan menghapus repo, database, atau bucket. Jangan upload ZIP itu sendiri, dist, node_modules, .env, .dev.vars atau kredensial.

## 3. Cloudflare Pages
Production main, build command npm run build, build output dist, root directory kosong. Pertahankan:
- SUPABASE_URL — Text, URL project yang sama.
- SUPABASE_PUBLISHABLE_KEY — Text, publishable key project yang sama.
- SUPABASE_SERVICE_ROLE_KEY — Secret server (atau alias SUPABASE_SECRET_KEY bila nama utama tidak diisi). Jangan memasukkan secret ke GitHub, frontend atau chat.
- KSH_TURNSTILE_SITE_KEY — opsional, sesuaikan jika CAPTCHA Supabase aktif.

Supabase Auth: Anonymous sign-ins aktif untuk formulir publik, email/password untuk petugas. Tidak perlu OTP atau konfirmasi email; pembuatan akun internal memakai email_confirm=true. Reset password tetap memerlukan email yang dapat diakses.
Deploy ulang. Periksa https://kompak-sport-hub.pages.dev/api/users: version 1.4.0 dan edition futsal. Login Admin → Manajemen pengguna → Periksa server. Jika PWA masih menampilkan versi lama, tutup dan muat ulang dengan internet.

## 4. Pengaturan turnamen dan pengujian
- Buat event draf fiktif, isi wilayah lokal, biaya, kuota tim, batas pendaftaran dan aturan jumlah pemain. Default 5–14 pemain; nomor punggung 1–99 unik; maksimal tiga pemain luar daerah. Posisi opsional.
- Isi batas pelatih, asisten pelatih dan medis tim masing-masing 0–3 orang. Default satu per peran. Official wajib satu orang sebagai penanggung jawab. Nama pendamping opsional; angka 0 menonaktifkan peran. Setelah registrasi pertama, batas personel terkunci.
- Publikasikan event, bagikan link/QR. Lakukan pendaftaran dari perangkat privat tanpa login/OTP. Isi asal tim, official dan WhatsApp, personel, pemain, pembayaran serta persetujuan. Uji nomor punggung ganda, jumlah personel berlebih, empat pemain luar (ditolak bila batas tiga), batas waktu dan kuota. Simpan link privasi tanda terima. Nomor WA bukan bukti otomatis kepemilikan nomor; panitia mengonfirmasi manual.
- Tes dua perangkat mendaftar bersamaan dalam event pengujian, ulangi kirim jika respons terputus, cek tidak ada duplikasi dan kuota tidak terlampaui.
- Admin/Panitia yang ditugaskan: buka Pendaftaran dan detail. Periksa data pemain/personel serta dokumen, hubungi WA official, beri status kelayakan. Admin memverifikasi pembayaran. Tim resmi jika disetujui dan lunas.
- Cetak DSP dari detail (draf jika belum resmi); saat resmi, cetak ID Card untuk pemain, official, pelatih, asisten dan medis. Gunakan Print / Save as PDF pada browser. Menu pendaftaran menyediakan rekap personel lengkap dari event dan CSV sesuai izin.
- Tes operator tidak dapat melihat roster privat, pengunjung hanya melihat tim resmi dan jadwal/skor, panitia event lain tidak melihat data tim ini. Keuangan/sponsor/LPJ tetap hanya Admin Utama.
- Uji drawing gugur, jadwal, pertandingan, gol/penalti, WO, rekap, publikasi dan pemasangan PWA. Offline tidak mengantrikan transaksi.

## 5. Kompatibilitas dan keputusan desain
Data lama dipertahankan, tanpa mengarang nama personel atau nomor punggung. Jika detail lama belum ada, tampilan menggunakan tanda kosong; lengkapi melalui prosedur perubahan roster yang diizinkan, bukan SQL langsung. Jangan mengedit roster disetujui tanpa membuka verifikasi sesuai aturan. Pembaruan roster tetap tunduk pada tenggat pendaftaran. Peraturan yang sudah terkunci tidak diubah agar adil bagi tim lama.
Data event cabang lain tetap tersimpan tetapi edisi hanya menampilkan futsal. Pendaftaran V1.4 menyimpan metadata tambahan dalam record yang sama. Klien lama tidak boleh dipakai untuk mengubah/mendaftarkan data di event yang memakai format baru. Jika ada kendala, hentikan pendaftaran dan perbaiki pada staging; jangan downgrade untuk menerima event V1.4, jangan menghapus migrasi atau tabel.
DSP berarti daftar skuad/pendamping terdaftar, bukan starting line-up setiap pertandingan. ID Card adalah dokumen cetak berbasis nama, nomor, peran dan tim (tanpa foto individu; bukan kartu signed/terverifikasi QR). Tampilan menggunakan logo sementara yang sudah ada. Pembayaran dan WA tetap manual. Tidak ada akun individual untuk pemain atau personel.

## 6. Status pengujian
27 tes Node lokal dan build demo/cloud simulasi. Tes PostgreSQL asli, termasuk skenario concurrency dan migrasi baru, serta browser E2E disertakan di GitHub Actions. Belum dijalankan terhadap Supabase dan Cloudflare nyata. Lanjut ke acara resmi hanya setelah uji staging berhasil dan Admin memastikan hasil cetak sesuai regulasi panitia.
