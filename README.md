# KOMPAK Sport Hub — 1.0.0-rc.1

Paket kandidat rilis produksi (release candidate) untuk Komunitas Pemuda Kedamin.
Ini bukan demo saja: aplikasi memiliki mode cloud yang menggunakan PostgreSQL,
Supabase Auth, dan Supabase Storage; source code disiapkan untuk GitHub dan
Cloudflare Pages. **Lakukan uji staging sebelum menggunakannya untuk event
dan data asli.** Belum ada project online atau kredensial nyata di paket ini.

## Mulai dari sini

Baca [PANDUAN DEPLOY](docs/PANDUAN_DEPLOY.md) dan [UJI INTEGRASI](docs/UJI_INTEGRASI.md).
Urutan utama: Supabase baru → migrasi SQL → akun Admin Utama → GitHub private →
CI lulus → Cloudflare Pages → uji staging → rilis operasional.

### Uji lokal

Node.js 22 disarankan. Tidak ada dependensi runtime eksternal. Dari folder akar:
 
    npm test
    npm run dev

Buka http://127.0.0.1:5173. Ini hanya mode simulasi browser dengan data fiktif.
Untuk build demo offline: `npm run build:demo`. Untuk mode cloud: buat file
`.env` sesuai contoh, kemudian `npm run build` dan `npm run preview`.
Build biasa selalu mengharuskan URL dan publishable key Supabase; tidak
otomatis beralih menjadi demo. Jangan mengisi secret/service_role.

## Modul paket

- Portal publik, manajer tim, Admin Utama, panitia event, operator skor.
- Multi-event futsal/voli, kategori, kuota, tarif, petunjuk pembayaran,
  domisili yang ditentukan di setiap event, batas pemain luar daerah yang
  dapat dikonfigurasi (default 3 pemain pada seluruh roster), format voli,
  juara III opsional. Nama dan logo sementara diganti saat aset resmi ada.
- Registrasi tim dan roster, perbaikan sebelum persetujuan, penarikan
  sebelum drawing jika belum membayar, data master tim dan atlet per pemilik
  akun, penggunaan kembali roster event terdahulu. Indikasi nama+domisili
  ganda adalah peringatan (wajib alasan jika tetap disetujui), bukan
  verifikasi identitas negara atau bukti bahwa orangnya sama.
- Dokumen kelayakan dan bukti pembayaran privat (PDF/JPG/PNG/WebP ≤5 MB).
  Panitia hanya dapat membaca dokumen kelayakan pada event penugasannya;
  Admin Utama memeriksa pembayaran. Unggah bukti tidak mengubah status
  menjadi lunas secara otomatis. Transfer/tunai/QRIS dicatat manual.
- Drawing otomatis/manual, bye, sistem gugur 2–128 tim, jadwal, pembatasan
  benturan waktu mulai yang sama, skor gol/penalti futsal dan set voli
  best-of-3/5, walkover dengan alasan, koreksi hasil sebelum pertandingan
  berikutnya mulai, kunci hasil setelah selesai. Versi skor mencegah
  penyimpanan input live yang sudah kedaluwarsa.
- Pengumuman publik, bagan, jadwal, hasil dengan penyegaran 10 detik,
  tautan event, rekap juara dan sertifikat tim dapat dicetak dengan tautan
  verifikasi berdasarkan ID pertandingan/rank setelah event diselesaikan.
- Keuangan khusus Admin Utama: rencana biaya (RAB), pemasukan otomatis
  pendaftaran lunas, sponsor diterima, pengeluaran, saldo, pembatalan
  transaksi dengan alasan dan audit, rekap LPJ dengan narasi, ekspor
  CSV yang dapat dibuka di Excel, cetak PDF melalui browser.
- Login/signup/reset password Supabase Auth, sesi per tab, tabel privat
  dengan RLS deny-by-default dan RPC yang memeriksa hak per event, RLS
  Storage, audit untuk verifikasi, perubahan hasil dan pembatalan keuangan.

### Batas cakupan dan keputusan yang perlu dikonfirmasi

- Peraturan resmi futsal dan voli, definisi wilayah lokal, limit roster,
  biaya, kategori, format set, metode pembayaran dan penentuan juara III
  diisi berdasarkan keputusan KOMPAK. Batas pemain luar diasumsikan
  berlaku pada seluruh roster; belum ada pembatasan pemain luar yang sedang
  berada di lapangan.
- Identitas visual masih sementara. Ganti `src/logo.svg`, palet CSS pada
  `src/style.css`, dan ikon sebelum peluncuran.
- Belum mencakup galeri foto/video, statistik individu pencetak gol/kartu,
  Hall of Fame lintas cabang, QR Code sertifikat, payment gateway otomatis,
  Excel native XLSX, LPJ formal bertanda tangan dan lampiran keuangan, PWA
  offline, atau WebSocket Supabase Realtime (live score memakai polling).
  Belum ada sengketa hasil setelah event selesai atau otomatisasi durasi
  pertandingan. Penyimpanan atlet tidak menyatukan identitas berbeda akun
  secara otomatis. Tidak ada bukti dokumen publik.
- Batas kapasitas event 128 tim. Karena status dan snapshot dimuat dalam
  satu RPC state, evaluasi performa dengan data historis besar sebelum
  peningkatan skala. Tidak ada migrasi data demo ke cloud.
- Retensi/penghapusan dokumen pribadi dan backup/restore dilakukan oleh
  pengelola Supabase berdasarkan SOP; file tidak dapat ditimpa/dihapus dari
  browser. Jika unggah gagal saat pelampiran, file orphan mungkin perlu
  dibersihkan oleh Admin Supabase. Jangan meminta NIK bila tidak diperlukan.
- Build dan tes unit serta smoke render JavaScript telah lulus lokal. CI
  SQL dan E2E Chromium disiapkan tetapi belum dijalankan pada lingkungan
  ini (tidak tersedia server Postgres/Chromium yang dapat dipakai). SQL
  tidak dinyatakan lulus sampai workflow GitHub/staging berhasil.

## Struktur

- `src/` — modul frontend, adapter REST, mesin turnamen simulasi, gaya.
- `scripts/` — build cloud/demo dan server lokal.
- `supabase/migrations/202612140001_initial.sql` — skema baru lengkap
  (jangan menjalankan bersama migrasi v0.1.0).
- `supabase/bootstrap_admin.sql` — contoh bootstrap Admin Utama.
- `supabase/tests/` — mock auth/storage + test SQL, **CI saja, jangan
  jalankan di project Supabase asli**.
- `tests/` — unit, smoke render dan browser E2E.
- `.github/workflows/ci.yml` — CI frontend, PostgreSQL dan browser.
- Konfigurasi Cloudflare Pages melalui dashboard (tidak memerlukan Wrangler).
- `docs/` — petunjuk deployment, uji dan operasional.

- Deployment menggunakan Cloudflare Pages.
