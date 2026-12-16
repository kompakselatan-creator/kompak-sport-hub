> **Arsip:** Untuk instalasi manual dan manajemen pengguna V1.4.1, gunakan [UPGRADE_V1.4.1.md](UPGRADE_V1.4.1.md). Jangan jalankan ulang migrasi lama pada database yang sudah digunakan.

> **Arsip versi sebelumnya:** Untuk V1.4, ikuti [UPGRADE_V1.4.md](UPGRADE_V1.4.md). Jangan jalankan ulang migrasi lama pada database yang sudah terpasang.

# Upgrade V1.3.0 — Edisi Futsal
## Untuk proyek KOMPAK yang sudah online dengan schema V1.2

### 1. Persiapan
- Simpan backup database dan commit/branch repository yang saat ini berjalan.
- Jangan jalankan ulang SQL awal dan migrasi V1.1/V1.2. V1.3 menggunakan schema 1.2 (14 tabel), tanpa perubahan SQL.
- Pada project baru saja, baca panduan pemasangan lama dan jalankan migrasi awal, V1.1, V1.2 secara urut; bootstrap Admin Utama. Jangan menjalankan file tes SQL di produksi.
- Pindah source melalui git/branch, bukan hapus repository atau database.

### 2. Push ke GitHub main
Ekstrak ZIP. Jika memakai GitHub browser, buka repository kompak-sport-hub, klik Add file → Upload files lalu upload isi hasil ekstrak, dalam root yang sama (bukan folder induk). Sertakan folder docs, functions, scripts, src, supabase, tests, package.json, package-lock.json dan README.md. Folder .github dan dotfiles dapat tersembunyi pada macOS; gunakan Git/GitHub Desktop untuk memastikan semuanya ikut. Jangan upload node_modules, dist, .env, .dev.vars, kredensial, data asli, atau ZIP itu sendiri.

GitHub CLI/Git Desktop: gunakan clone repository yang ada lalu salin isi paket ke root clone, review diff, commit dan push ke main. Jangan force push. Jangan membuat repository baru jika sudah terhubung Cloudflare. Jika ada modifikasi lokal lain, review dan gabungkan sebelum mengganti file.

### 3. Pengaturan Cloudflare Pages
Production branch main, build command npm run build, build output dist, root directory kosong. Pertahankan:
- SUPABASE_URL — Text, URL project Supabase yang sama.
- SUPABASE_PUBLISHABLE_KEY — Text, publishable key.
- SUPABASE_SERVICE_ROLE_KEY — Secret terenkripsi, service_role legacy atau sb_secret_ dari project yang sama; SUPABASE_SECRET_KEY juga dikenali sebagai alias bila nama utama belum diisi.
- KSH_TURNSTILE_SITE_KEY — Text opsional, wajib sesuai site key apabila CAPTCHA Supabase diaktifkan.

Ambil kunci dari Supabase Project Settings → API Keys. Jangan salin ke chat, screenshot, repository, console browser, atau frontend. Simpan di lingkungan Production (bukan hanya Preview) sebelum deployment. URL dan publishable key yang tertulis sebagai konfigurasi build juga dipakai runtime. Bila public binding tidak terbaca server, fungsi dapat memakai config.js publik hasil build; secret tidak pernah ditarik dari aset.

Supabase: Anonymous sign-ins aktif untuk official, email/password aktif untuk petugas. Tidak diperlukan OTP/WhatsApp provider. Nomor WA adalah kontak yang diperiksa manual oleh panitia, bukan verifikasi kepemilikan otomatis. Akun baru dari Admin Utama dibuat email_confirm=true dan dapat langsung login. Reset password tetap membutuhkan email yang dapat diakses.

### 4. Verifikasi deployment
Buka https://kompak-sport-hub.pages.dev/api/users:
    {"service":"KOMPAK Manajemen Pengguna","version":"1.3.0","edition":"futsal"}
Penanda ini hanya menunjukkan versi server, bukan kesiapan key. Setelah login, buka **Manajemen pengguna → Periksa server**. Pemeriksaan hanya dilakukan setelah verifikasi Admin Utama, menguji Auth admin API tanpa membuat akun, serta tidak menampilkan user atau secret. Jika secret belum terbaca, tambahkan sesuai nama di atas; jika ditolak, periksa key dan project sama. Simpan konfigurasi dan deploy ulang. Jika endpoint lama masih menampilkan "Metode tidak didukung", cek commit main dan Deployment produksi. 

### 5. Alur uji staging sebelum pelaksanaan
- **Admin Utama:** buat event futsal draf fiktif. Isi wilayah lokal yang tegas, jumlah pemain sesuai keputusan technical meeting (default 5–14), maksimal 3 luar daerah, kuota, fee, tanggal/jam batas daftar WIB, dan petunjuk pembayaran. Pastikan event voli tidak muncul pada edisi ini. Uji pendaftaran buka/tutup.
- **Manajemen pengguna:** klik Periksa server, buat akun petugas fiktif dengan email aktif dan password awal >=12 karakter, login tanpa konfirmasi, tugaskan ke event. Tes pengguna berbeda, akses sesuai peran, status aktif/nonaktif. Jangan berbagi akun.
- **Official:** buka QR/link dari jendela privat, isi roster dan kontak WhatsApp; tanpa login/password/OTP. Coba 3 pemain luar dan 4 pemain luar (ditolak jika batas 3), batas minimal/maksimal roster, nama ganda, deadline dan kuota. Simpan link receipt privat. Uji dua perangkat yang mendaftar bersamaan dan kirim ulang setelah timeout; jangan lakukan uji beban pada event nyata.
- **Panitia:** hubungi official lewat WhatsApp bila dibutuhkan; periksa identitas dan bukti kelayakan secara manual. Admin Utama memeriksa pembayaran, kemudian tandai lunas. Tim resmi = kelayakan disetujui dan lunas. Buka technical meeting setelah pendaftaran tertutup, drawing acak/manual. Periksa bye dan perebutan juara III jika dipilih.
- **Operator:** atur penugasan, input gol live, sahkan final; untuk gol seri isi hasil adu penalti. Uji WO dan koreksi admin ketika kondisi memungkinkan. Periksa hasil final otomatis ke bagan berikutnya.
- **Admin Utama:** tes anggaran, sponsor, LPJ, hasil/sertifikat, ekspor CSV/cetak PDF. Data keuangan tidak boleh tampil pada akun operator/panitia/public. Periksa dua perangkat agar data basi ditolak server.
- **PWA:** pasang di Android/iOS; saat offline transaksi tidak diantrikan. Uji pergantian versi dan refresh. Gunakan koneksi untuk transaksi.

### 6. Pilihan desain dan batas rilis
- Edisi hanya menampilkan dan membuat event futsal melalui aplikasi. Database tetap dapat menyimpan cabang lain untuk pengembangan mendatang; tidak dihapus atau diubah. Penyaringan frontend bukan pembatas keamanan server. Jika sebelumnya ada event non-futsal, tidak akan muncul dalam aplikasi edisi ini; link pelacakan privat yang sudah ada tetap dapat memeriksa status berdasarkan izin token.
- Aturan minimum/maksimum pemain tetap dapat disesuaikan panitia, default 5–14, maksimal tiga pemain luar. Database memvalidasi batas per event dan kuota/versi/lock sesuai migrasi V1.2. Tidak ada migrasi baru karena ingin menjaga data lama.
- Logo dan warna sementara yang digunakan oleh V1.2 dipertahankan; identitas resmi dapat dimasukkan setelah aset KOMPAK tersedia.
- Pembayaran dan verifikasi kontak manual; tidak ada payment gateway maupun OTP.
- 23 tes Node lokal dan build demo/cloud simulasi lulus. E2E Chromium penuh dan tes PostgreSQL tersedia di GitHub Actions, tetapi browser/database lokal tidak tersedia pada lingkungan pembuatan. Uji produksi/staging nyata belum dilakukan pengembang.
- Setelah uji lulus, buat turnamen resmi; jangan menggunakan data fiktif pada event asli. Jika masalah serius, kembali ke commit/deploy sebelumnya tanpa menghapus database.
