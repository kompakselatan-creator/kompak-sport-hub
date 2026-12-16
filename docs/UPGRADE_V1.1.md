> **Arsip:** Untuk instalasi manual dan manajemen pengguna V1.4.1, gunakan [UPGRADE_V1.4.1.md](UPGRADE_V1.4.1.md). Jangan jalankan ulang migrasi lama pada database yang sudah digunakan.

# KOMPAK Sport Hub V1.1 — upgrade dari RC1

## 1. Yang berubah
- PWA: manifest, ikon sementara KOMPAK, instalasi dari portal dan panel, service worker dengan halaman offline.
- Link langsung `https://kompak-sport-hub.pages.dev/?register=UUID_EVENT` dan QR SVG lokal (tidak mengirim URL event ke penyedia QR).
- Official baru: nomor WhatsApp → OTP → login Supabase → formulir event. Akun dibuat otomatis bila belum ada; nomor terverifikasi mengisi kontak resmi. Buka link yang sama untuk pendaftaran berikutnya.
- Akun email lama: masuk dengan email dahulu, tautkan nomor WhatsApp melalui OTP agar UUID dan riwayat tim tidak berubah. Jangan membuat akun nomor baru jika data lama harus dipertahankan. Bila nomor sudah terkait akun lain, hubungi admin; tidak ada penggabungan otomatis.
- Admin, panitia dan operator tetap menggunakan akun email/password. Admin dapat memasukkan tim manual, tetapi tidak mendapat status OTP untuk kontak manual.
- Konfirmasi kepemilikan nomor bukan pembuktian identitas kependudukan: nama official, roster, domisili dan bukti transfer tetap diperiksa panitia/admin.
- Keuangan, sponsorship, LPJ, bagan, hasil, dan Panduan Aplikasi versi sebelumnya dipertahankan.

## 2. Sebelum mengubah produksi
Buat salinan/cadangan Supabase serta branch staging. Uji pada Supabase staging terpisah dan Cloudflare preview. Jangan gunakan data pemain, nomor telepon atau transaksi asli dalam simulasi. Saat ini paket belum menjalani pengujian OTP nyata, migrasi pada Supabase nyata, atau instalasi pada HP asli.

## 3. Konfigurasi WhatsApp OTP — Twilio
V1.1 memakai Phone Auth Supabase dan channel `whatsapp`, bukan pesan otomatis WhatsApp pribadi, bukan API palsu, dan tidak mengirim pesan sendiri dari browser. Penyedia bawaan yang mendukung channel WhatsApp adalah Twilio / Twilio Verify. Pilih sesuai kebutuhan organisasi. Biaya dan persetujuan sender WhatsApp mengikuti akun/vendor terkait.

1. Siapkan akun Twilio dan WhatsApp sender yang aktif (termasuk onboarding WhatsApp Business/Meta dan approved authentication template sesuai konfigurasi Twilio).
2. Untuk Twilio Verify, siapkan Verify Service yang mendukung WhatsApp; catat Account SID, Auth Token, dan Verify Service SID sesuai dashboard penyedia. Gunakan dokumentasi Twilio untuk onboarding sender.
3. Di Supabase project -> Authentication -> Sign In / Providers -> Phone: aktifkan Phone Auth dan pilih Twilio atau Twilio Verify. Masukkan kredensial sesuai field yang disediakan. **Wajib minta verifikasi nomor**, jangan aktifkan auto-confirm nomor; uji apakah kode benar-benar dikirim melalui WhatsApp.
4. Pastikan pengaturan signup mengizinkan official baru membuat akun. Tetapkan rate limit OTP per nomor/IP, interval resend, expiry, dan pembatasan biaya provider. Aplikasi memiliki batas permintaan ulang 60 detik di UI tetapi server/provider tetap wajib membatasi.
5. (Sangat disarankan produksi) buat Cloudflare Turnstile site + secret, daftar domain yang benar, aktifkan CAPTCHA di Supabase Authentication -> Bot and Abuse Protection dengan secret Turnstile. Cloudflare Pages variable publik `KSH_TURNSTILE_SITE_KEY` berisi site key (bukan secret). Build ulang. Uji alur OTP, login email, reset password dan kait nomor; aktifkan keduanya bersama-sama agar login lama tetap bekerja.
6. Site URL Supabase: domain produksi asli; Redirect URLs: allowlist domain produksi dan staging yang benar. Admin/panitia/operator gunakan email/password.
7. Uji aktivitas OTP dan cek log Supabase/Twilio.

Dokumentasi:
- https://supabase.com/docs/guides/auth/phone-login
- https://supabase.com/docs/reference/javascript/auth-signinwithotp
- https://supabase.com/docs/guides/auth/auth-captcha
- https://www.twilio.com/docs/verify/whatsapp

**Jangan simpan Auth Token Twilio, Turnstile secret, Service Role Key, password atau kredensial privat di GitHub maupun di frontend Cloudflare Pages.** Supabase publishable key dan site key Turnstile adalah konfigurasi publik yang berbeda dari secret.

## 4. Migrasi database (proyek RC1 yang sudah online)
1. Buka `supabase/migrations/202612160002_v11_whatsapp.sql` atau gunakan SQL yang disediakan terpisah.
2. Setelah backup/staging dan konfigurasi OTP siap, jalankan melalui **SQL Editor → New query → Run** pada project Supabase yang benar, satu kali.
3. Migrasi tidak menghapus tabel maupun mengubah data lama. Ia memindahkan fungsi RPC lama ke schema privat, membuat pengganti dengan nama API sama, membaca nomor terkonfirmasi dari `auth.users`, dan mewajibkan verifikasi sebelum official mendaftarkan/memperbarui roster tim.
4. Jangan jalankan ulang migrasi awal RC1 di database yang sudah berisi data. Jangan jalankan file di `supabase/tests/` pada database asli. Untuk proyek benar-benar baru saja: jalankan migrasi awal, lalu V1.1, kemudian bootstrap admin dengan UUID akun Admin Utama.
5. Jika migrasi gagal, transaksi dibatalkan; catat pesan error dan jangan menjalankan sebagian SQL secara manual. Jika ingin kembali ke RC1 setelah migrasi berhasil, frontend rollback saja tidak menghapus validasi nomor baru. Hubungi pengembang untuk rollback database terkendali. Jangan hapus atau buat ulang database.

## 5. Upload GitHub dan Cloudflare Pages
1. Ekstrak ZIP. Di repository `kompakselatan-creator/kompak-sport-hub`, upload isi folder paket langsung ke root repository (jangan upload folder induk tambahan). Gantikan file/folder dengan nama sama; pastikan khususnya `src/vendor/`, semua ikon PNG, `manifest.webmanifest`, `sw.js`, `offline.html`, `src/_headers`, `src/app.js`, `src/api.js`, `src/phone.js`, `src/pwa.js`, `src/qr.js`, `src/captcha.js`, `src/index.html`, `src/style.css`, `package.json`, `package-lock.json`, `scripts/`, `docs/`, `supabase/`, dan `tests/` masuk. Sertakan `.github/workflows/`, `.gitignore`, `.env.example` bila upload melalui Git CLI; jangan upload `.env` atau `dist`.
2. Commit changes pada branch staging dahulu; Cloudflare Pages build `npm run build`, output directory `dist`, root kosong (jika package.json ada di root), branch produksi `main`.
3. Variabel produksi yang lama tetap: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`. Opsional `KSH_TURNSTILE_SITE_KEY` sesuai langkah di atas. Staging memakai project Supabase staging, bukan production.
4. Jika seluruh pengujian staging berhasil, migrasikan database produksi dan commit/merge ke main. Tunggu deploy berhasil. Buka ulang halaman. Install aplikasi dari tombol Pasang aplikasi atau menu browser; PWA adalah akses online dengan offline landing, **bukan** sistem offline untuk menyimpan skor/pendaftaran.
5. Tampilan footer V1.1 menandakan frontend baru. Cek Settings → status deployment, jangan masukkan data sungguhan sebelum semua uji lulus.

## 6. Uji siap operasional (staging)
- Admin email lama login, buat event draf, pastikan publik tak melihatnya. Setup akun petugas & akses tiap event. Cek keuangan hanya admin.
- Buka pendaftaran event uji. Klik QR/link. Pindai SVG dari poster di HP lalu pastikan event tepat. Link event tutup / draf / UUID salah tidak dapat mendaftarkan tim.
- Uji nomor lokal 08, +62, format tidak valid, nomor luar negeri dengan kode negara. Cek kode nyata WhatsApp masuk, OTP keliru/kedaluwarsa/ulang/limit/captcha ditolak, kode benar masuk ke formulir event tanpa password.
- Uji akun email lama: login lama, tautkan WhatsApp → pastikan UUID dan tim tetap sama. Uji nomor yang telah digunakan akun lain; jangan menggabungkan data secara manual.
- Periksa nomor terkonfirmasi otomatis terbaca pada formulir (readonly); coba spoof nomor melalui API, pastikan fungsi server mengganti dengan nomor terkonfirmasi. Official email yang belum verifikasi tidak boleh daftar atau edit roster; admin manual tidak memiliki badge terverifikasi. Anon dan operator tidak boleh melihat nomor/roster.
- Uji ulang batas tiga pemain luar, kuota, duplikasi roster, biaya lunas, upload bukti 5 MB, drawing, skor futsal/voli, WO, laporan, keuangan dan akses data seperti `UJI_INTEGRASI.md`.
- Android Chrome/desktop Chrome/Edge: coba Pasang aplikasi. iPhone Safari: Bagikan → Tambahkan ke Layar Utama. Cek ikon, mode standalone, navigasi, logout, URL event. Matikan koneksi: hanya halaman offline aman; tidak ada private API/OTP/dokumen disimpan Cache Storage. Hidupkan koneksi dan coba kembali. Cek tidak ada stale skor.
- Uji QR dengan pemindai perangkat. Uji login dan pemulihan password setelah mengaktifkan CAPTCHA. Uji pengiriman OTP nyata dan monitor biaya.

Paket telah lulus 14 pengujian lokal, termasuk tes API dengan fetch mock, QR, format nomor/OTP dan kebijakan service worker; tes SQL dan browser CI disiapkan untuk dijalankan di GitHub Actions.
