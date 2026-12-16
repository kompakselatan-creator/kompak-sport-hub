> **Arsip:** Untuk instalasi manual dan manajemen pengguna V1.4.1, gunakan [UPGRADE_V1.4.1.md](UPGRADE_V1.4.1.md). Jangan jalankan ulang migrasi lama pada database yang sudah digunakan.

> **Arsip versi sebelumnya:** Untuk V1.4, ikuti [UPGRADE_V1.4.md](UPGRADE_V1.4.md). Jangan jalankan ulang migrasi lama pada database yang sudah terpasang.

# Arsip panduan pemasangan awal RC1

> Untuk proyek V1.2 yang sudah terpasang, **ikuti [UPGRADE_V1.3_FUTSAL.md](UPGRADE_V1.3_FUTSAL.md)**. Jangan menjalankan ulang SQL dari dokumen arsip ini.

# Panduan memasang KOMPAK Sport Hub 1.0 RC1

Ikuti urutan di bawah. Gunakan akun yang dikelola KOMPAK. Jangan membagikan
password database, token GitHub, kode OTP, secret key atau service_role.

## 1. Supabase

1. Buka https://supabase.com/dashboard, buat project baru bernama
   `kompak-sport-hub`. Region Singapore bila tersedia.
2. Buka SQL Editor → New query. Salin seluruh isi
   `supabase/migrations/202612140001_initial.sql`, lalu Run. Migrasi
   menyertakan schema ksh, RLS, RPC, dan private bucket ksh-documents.
   Jalankan **sekali**, jangan dijalankan di database v0.1.0 yang sudah ada.
   Jangan jalankan SQL mock atau smoke pada project asli.
3. Authentication → Users → Add user. Buat akun Admin Utama dengan email
   organisasi, password kuat dan email terkonfirmasi sesuai proses Anda.
4. Salin user UUID akun tersebut. Di SQL Editor buka query baru, isi
   perintah berikut dengan UUID yang benar (bukan contoh).

       insert into ksh.admins(user_id)
       values ('GANTI-DENGAN-UUID-AUTH-ASLI'::uuid)
       on conflict do nothing;

   Pastikan ini UUID akun pengurus yang ditunjuk, bukan pengguna umum.
5. Project Settings → API Keys / Connect: salin Project URL seperti
   `https://PROJECT_REF.supabase.co` dan publishable key format
   `sb_publishable_...`. Keduanya diperlukan untuk build. Publishable
   key dirancang untuk sisi klien; tetap wajib memakai RLS. Jangan
   gunakan secret/service_role/database password.
6. Authentication → URL Configuration: setelah mendapat alamat Cloudflare,
   tetapkan Site URL dan Redirect URL yang persis dengan domain aplikasi
   (mis. https://kompak-sport-hub.pages.dev/). Pastikan pengiriman
   email konfirmasi/reset berjalan; gunakan SMTP organisasi jika perlu
   untuk produksi. Aktifkan konfirmasi email sebelum pendaftaran dibuka.

## 2. GitHub

Buat repository Private kosong bernama `kompak-sport-hub` pada
https://github.com/new. Jangan membuat README di repo kosong (paket sudah
menyediakan README). Ekstrak ZIP source. Pastikan folder akar yang
berisi package.json, .github, src, supabase, docs.
Jangan upload ZIP sebagai satu-satunya file; push semua isi folder root.
 
    git init
    git add .
    git commit -m "Release candidate KOMPAK Sport Hub 1.0"
    git branch -M main
    git remote add origin https://github.com/NAMA-AKUN/kompak-sport-hub.git
    git push -u origin main

Gunakan GitHub Desktop/terminal bila tersedia; periksa dotfiles .github
dan .gitignore turut masuk. Jangan commit `.env`, `dist` atau data asli.

Buka tab Actions. Tunggu frontend, database (Postgres 16 dengan mock
Supabase) dan browser E2E. Jika suatu job gagal, jangan langsung membuka
pendaftaran produksi. Kirim pesan error non-rahasia untuk perbaikan.
Uji mock tidak menggantikan pengujian pada Supabase nyata.

## 3. Cloudflare Pages (setelah CI)

1. Buka https://dash.cloudflare.com → Workers & Pages → Create application.
2. Pilih Get started / Continue to Pages, lalu Import an existing Git repository.
   Pilih GitHub, izinkan akses hanya ke repository `kompak-sport-hub`.
   Gunakan Git integration, bukan Direct Upload, agar push otomatis membangun
   aplikasi. Project Direct Upload lama harus dibuat ulang sebagai project Git.
3. Pilih repo dan konfigurasi:

| Pengaturan | Nilai |
|--|--|
| Project name | kompak-sport-hub |
| Production branch | main |
| Framework preset | None |
| Root directory | kosong (root repo, tempat package.json) |
| Build command | npm run build |
| Build output directory | dist |
| Node version jika perlu | 22 |

Tidak ada Deploy command untuk Pages. Paket ini tidak memakai file Wrangler
agar pengaturan Pages di dashboard menjadi sumber konfigurasi utama.
Jika repo sebelumnya berisi wrangler.jsonc dari paket Workers, hapus file itu.

Pada Environment variables sebelum build pertama, isi `SUPABASE_URL` dan
`SUPABASE_PUBLISHABLE_KEY` sesuai Supabase. Tidak diperlukan service role key.
Jika project sudah dibuat, buka Settings → Variables and Secrets, periksa
environment Production, simpan, lalu retry deployment. Build tidak akan
fallback ke demo jika konfigurasi cloud belum diisi.

4. Save and Deploy. Setelah berhasil, Cloudflare memberikan alamat pages.dev.
   Buka halaman, login dengan akun admin, pastikan tidak ada banner Mode Demo
   dan data contoh. Jika tidak, hentikan dan periksa konfigurasi.
5. Perbarui Site URL/Redirect URLs Supabase sesuai alamat Pages yang sebenarnya,
   uji signup, konfirmasi email dan reset password dengan akun tes.
6. Jalankan checklist UJI_INTEGRASI.md. Uji dahulu pada staging; sebaiknya
   branch preview menggunakan database staging, bukan database produksi.
7. Atur branch protection main. CI GitHub Actions dan build Pages dapat
   berjalan paralel, sehingga jangan mengandalkan CI sebagai gate otomatis
   tanpa pengaturan tambahan.

## 4. Operasional pertama

Admin Utama login, buat event dalam draf. Isi definisi pemain lokal,
maksimum pemain luar daerah, kuota, biaya, petunjuk pembayaran dan
regulasi. Ganti identitas visual resmi. Tambahkan panitia/operator
melalui UUID Auth dan menu Pengaturan pada event yang dipilih.
Panitia memvalidasi pemain; hanya Admin Utama memverifikasi pembayaran,
mengakses anggaran, sponsor dan LPJ. Setelah event siap, buka pendaftaran.

Dokumentasi resmi:
https://developers.cloudflare.com/pages/get-started/git-integration/
https://developers.cloudflare.com/pages/get-started/git-integration/configuration/
https://supabase.com/docs/guides/storage/security/access-control
