> **Arsip:** Untuk instalasi manual dan manajemen pengguna V1.4.1, gunakan [UPGRADE_V1.4.1.md](UPGRADE_V1.4.1.md). Jangan jalankan ulang migrasi lama pada database yang sudah digunakan.

> **Arsip versi sebelumnya:** Untuk V1.4, ikuti [UPGRADE_V1.4.md](UPGRADE_V1.4.md). Jangan jalankan ulang migrasi lama pada database yang sudah terpasang.

> ARSIP V1.2. Untuk upgrade dari V1.2 ke edisi futsal, gunakan [panduan V1.3](UPGRADE_V1.3_FUTSAL.md); tidak ada migrasi SQL baru.

# KOMPAK Sport Hub V1.2 — panduan upgrade
## Kondisi awal yang diperiksa
Hasil pemeriksaan CSV pengguna: V1.1 terpasang, 12 tabel, RLS aktif, bucket dokumen private, 1 Admin Utama, 0 event, 0 pendaftaran. Gunakan database yang sudah ada.

## Ringkasan perubahan
- PWA dan QR tetap. Official membuka link event dan mengisi formulir langsung: tanpa pembuatan akun, password, OTP atau Twilio.
- Sesi anonim Supabase dibuat otomatis saat submit untuk menjaga pemilik data dan penyimpanan bukti privat. Nomor WhatsApp adalah kontak, **bukan nomor terverifikasi**.
- Bukti pembayaran dapat diunggah saat pendaftaran atau setelahnya melalui sesi browser yang sama. Tanda terima/link privat memuat nama tim, event, status kelayakan dan pembayaran; hanya pemegang link dapat melihat status. Tidak berisi kontak, roster atau file. Simpan link sebelum mengakhiri sesi. Link hanya untuk pelacakan lintas perangkat, bukan hak untuk mengubah roster. Untuk revisi gunakan sesi asli atau hubungi panitia. Jangan bagikan link pelacakan di grup umum. Satu sesi tamu dapat mendaftarkan satu tim aktif per event; untuk tim lain, simpan link, akhiri sesi lalu gunakan link event lagi.
- Batas pendaftaran harus diisi saat membuat event (WIB/Asia Pontianak). Pemeriksaan dilakukan database setelah lock, berdasarkan jam server; ketika deadline lewat, portal otomatis menampilkan ditutup. Panitia tidak harus menekan tutup manual untuk drawing. Slot dihitung dari seluruh pendaftaran aktif (bukan hanya yang disetujui/lunas); tim ditarik melepaskan slot.
- Transaksi per-event, unique constraint dan validasi quota tetap digunakan. Receipt ID/token membuat pengiriman ulang dari sesi sama idempotent. Perubahan event, roster, verifikasi, pembayaran dan pertandingan memakai revisi/versi untuk menolak perubahan basi. Jangan berbagi akun antar petugas; gunakan akun sendiri dengan peran sama dan penugasan event. Jika muncul konflik, muat ulang dan periksa hasil operator lain dahulu.
- Menu Manajemen pengguna khusus Admin Utama. Buat akun panitia/operator (email dan password awal minimal 12 karakter), pilih event, atur penugasan dan aktif/nonaktif. Penonaktifan memblokir akses aplikasi melalui data RPC dan dokumen. Tidak menghapus akun atau data historis. Ubah password sendiri tersedia. Admin Utama awal tetap menggunakan akun sekarang, tidak ditambah lewat menu petugas.

## 1. Backup dan staging
Simpan cadangan Supabase dan branch GitHub sebelumnya. Untuk staging, gunakan project Supabase uji terpisah, data fiktif, dan Cloudflare Preview. Jangan jalankan SQL pengujian dalam database produksi. Jangan hapus proyek atau ulangi migrasi awal. Siapkan periode pemeliharaan; fitur baru tidak digunakan selama frontend dan database berbeda versi.

## 2. Supabase (konfigurasi satu kali)
Buka Authentication → Sign In / Providers, aktifkan **Anonymous sign-ins** (Allow anonymous sign-ins). Biarkan email/password bagi petugas. Jika Phone Auth/OTP sebelumnya aktif, dapat dinonaktifkan setelah memastikan Admin Utama menggunakan email/password. Tidak diperlukan Twilio.

Untuk pendaftaran publik yang akan dibagikan luas:
- Aktifkan CAPTCHA Turnstile melalui Supabase Authentication → Bot and Abuse Protection; buat site key dan secret pada Cloudflare Turnstile dengan domain produksi/staging. Masukkan secret Turnstile hanya di Supabase. Tambahkan site key publik di Cloudflare Pages variable `KSH_TURNSTILE_SITE_KEY` sebelum deploy. CAPTCHA tidak meminta akun/OTP official.
- Atur rate limit anonymous sign-in yang wajar untuk lonjakan pendaftaran, terutama bila banyak peserta berbagi NAT/IP. Uji batas secara realistis. Jangan mematikan semua proteksi spam. Tanpa CAPTCHA, risiko bot mengisi kuota dan pembengkakan sesi tamu lebih tinggi.
- Pastikan Site URL/Redirect URLs sesuai domain aplikasi untuk reset password petugas, serta email delivery berfungsi. Jangan menghapus Auth user anonim yang masih memiliki pendaftaran: ownership dan riwayat bergantung pada UID tersebut.
Dokumentasi: https://supabase.com/docs/guides/auth/auth-anonymous dan https://supabase.com/docs/guides/auth/auth-captcha .

## 3. SQL
Jika database sudah V1.1 **jalankan hanya** `supabase/migrations/202612160003_v12_public.sql` (juga tersedia sebagai SQL terpisah) lewat Supabase SQL Editor → New query → Run satu kali setelah staging.
Migrasi menambah tabel receipt dan managed_users serta mengganti fungsi RPC; tidak menghapus tabel/data lama. Fungsi lama verifikasi nomor tetap privat dan tidak dipakai sebagai syarat pendaftaran. Jika SQL error, transaksi dibatalkan; jangan eksekusi bagian-bagian secara manual. Backup sebelum rilis.
Verifikasi:
```sql
select public.ksh_state()->>'schemaVersion' as versi;
select count(*) as tabel from information_schema.tables
where table_schema='ksh' and table_type='BASE TABLE';
```
Harapan: versi 1.2, 14 tabel. RLS aktif dan bucket ksh-documents PRIVATE.
Untuk proyek baru (bukan kondisi pengguna saat ini): instal migrasi awal, V1.1, kemudian V1.2 secara berurutan; bootstrap Admin Utama.

## 4. Cloudflare Pages — secret khusus Manajemen pengguna
Pembuatan akun Auth membutuhkan server-side Auth Admin API. Fungsi `functions/api/users.js` memeriksa JWT admin melalui RPC terlebih dahulu; service role hanya dipakai server.
Pada project Pages → Settings → Variables and secrets → Production → Add:
- Name: `SUPABASE_SERVICE_ROLE_KEY`
- Type: **Secret/Encrypt**
- Value: service_role key proyek Supabase (atau Supabase secret API key yang mendukung admin API; uji staging).
Ambil melalui Supabase project settings → API Keys. Simpan di Cloudflare secret, **jangan di GitHub, source code, config.js, chat, screenshot, atau variable frontend**. Jangan ganti publishable key yang lama. Tanpa secret, menu pembuatan akun mengembalikan pesan konfigurasi belum lengkap; pendaftaran publik tetap bisa digunakan. Jika Auth user dibuat tetapi penugasan gagal, pesan menampilkan UUID; Admin dapat memilih Hubungkan akun lama pada Manajemen pengguna dengan UUID dan peran.
Dokumentasi: https://developers.cloudflare.com/pages/functions/bindings/ dan https://supabase.com/docs/reference/javascript/auth-admin-createuser .

## 5. Upgrade GitHub
Ekstrak ZIP. Upload isi ZIP langsung ke root repo `kompakselatan-creator/kompak-sport-hub` (bukan folder induk atau ZIP itu sendiri), menggantikan file dengan nama sama. Pastikan folder **functions/**, **src/** (termasuk src/_routes.json, vendor, ikon, manifest dan sw.js), **supabase/**, **scripts/**, **tests/**, **docs/**, package.json, package-lock.json dan README.md ikut. Sertakan .github/workflows untuk CI (Git CLI bila browser menyembunyikan folder dot), .gitignore dan .env.example. Jangan upload .env atau dist.
Build command `npm run build`; output `dist`; root kosong bila package.json di root; branch produksi `main`; URL dan publishable key Supabase lama tetap. Jika memakai Preview, konfigurasikan variabel dan secrets staging terpisah. Merge ke production hanya setelah lulus uji. Production footer V1.2.

## 6. Uji wajib
- Admin lama dapat login, buat event futsal/voli draf lalu isi batas tanggal/jam WIB, buka pendaftaran. Pastikan draf tidak publik, link valid dan QR dipindai.
- Buka link dari browser/incognito/device tanpa login. Isi roster, no WhatsApp, biaya, bukti; tidak ada OTP. Pastikan tim resmi hanya setelah verifikasi kelayakan dan pembayaran. Status receipt bisa dibuka di device lain, tetapi tidak dapat membaca roster/dokumen. Salah token tidak mengembalikan data.
- Uji 3 pemain luar lolos, 4 ditolak; uji kuota hampir penuh dengan 2 pendaftar serentak; uji klik ulang/timeout dan tidak ada duplikasi; pendaftaran setelah jam batas harus ditolak. Periksa due time pada perangkat timezone berbeda.
- Uji 2 akun panitia/operator, 2 perangkat, edit event atau status tim dari layar lama, edit jadwal/skor dari layar lama. Periksa pesan konflik dan data tidak tertimpa. Uji drawing, bye, skor, laporan/LPJ, keuangan admin-only seperti UJI_INTEGRASI.md.
- Admin buat akun dari menu, tugaskan/cabut penugasan, nonaktifkan saat petugas masih login; pastikan akses event, keuangan dan dokumen terbatas. Uji jika CAPTCHA aktif untuk login petugas dan reset.
- PWA pada HP (Safari Bagikan → Tambahkan ke Layar Utama, Chrome/Android instal). Saat offline hanya pemberitahuan; skor, dokumen dan pendaftaran harus online. Logo sementara masih digunakan.
- Catat hasil. Jangan gunakan turnamen nyata sebelum uji staging lulus.

## Status pengujian
16 pengujian lokal, simulasi alur registrasi tanpa login dan endpoint akun admin, build demo/cloud dengan data fiktif berhasil. Tes migrasi dan transaksi serentak pada PostgreSQL disediakan di CI, belum dijalankan di Supabase nyata. Pengiriman email reset dan Pages Function pada platform nyata, login anonim, upload, PWA/QR di HP fisik belum diuji. Frontend dan SQL belum diterapkan ke production oleh pengembang. 
