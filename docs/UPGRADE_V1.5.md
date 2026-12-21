# KOMPAK Sport Hub V1.5.0 — Team Self-Service

## Tujuan
Official mendaftar sekali tanpa akun, password, atau OTP, lalu mengelola tim
melalui tautan privat. Tautan dapat dibuka dari HP/PWA/browser lain atau setelah
sesi hilang. Aplikasi menggunakan sesi Auth anonim secara otomatis di belakang
layar, bukan akun yang harus dibuat pengguna. Verifikasi resmi dan pembayaran
tetap dilakukan panitia/admin.

## Upgrade database yang sudah V1.4.x
**Cadangkan database dan repo; gunakan project/database uji dan deployment
preview terpisah dahulu. Jangan mengubah aplikasi saat pendaftaran ramai.**

1. Supabase → SQL Editor → New query. Jika database V1.4.x sudah berfungsi,
   jalankan HANYA:
   `supabase/migrations/202612210006_v15_team_self_service.sql`.
   Migrasi ini juga mencakup format bukti pembayaran V1.4.4, sehingga berlaku
   dari V1.4.2/V1.4.3/V1.4.4. Tidak perlu mengulang file SQL 0001–0005.
2. Cek melalui `supabase/check_existing_database.sql` (read-only). Marker
   team_access_keys_exists, team_access_grants_exists, team_claim_exists dan
   team_access_marker_exists seharusnya true.
3. Ekstrak seluruh isi ZIP ke root clone repository GitHub. Commit/push
   branch staging dahulu. Cloudflare Pages: `npm run build`, output `dist`,
   root kosong. Variabel SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY (Text)
   dan SUPABASE_SERVICE_ROLE_KEY (Secret) milik deployment yang sudah ada
   tetap sama. Service role tidak digunakan untuk akses tim.
4. Supabase Anonymous Sign-ins tetap aktif. Pertahankan rate limit dan
   CAPTCHA/Turnstile apabila sudah dipakai. Jangan mematikan keamanan.
5. Setelah semua uji berhasil, deploy main ketika event tidak sedang sibuk.
   /api/users melaporkan versi 1.5.0; tutup/buka kembali PWA jika cache lama.
   Integrasi migrasi otomatis Supabase tetap nonaktif (config.toml);
   jangan replay migrasi historis.
6. Jika basis sebelum V1.4, ikuti urutan upgrade historis terlebih dahulu,
   jangan langsung menjalankan 0006.

## Cara official memakai aplikasi
- Daftar dari portal publik dan simpan **tautan pengelolaan privat** yang
  tersedia di tanda terima. Ini berbeda dari link pelacakan status.
- Buka link dari HP/laptop lain, tekan Buka pengelolaan tim → Buka tim.
  Sesi teknis dibuat hanya jika diperlukan; CAPTCHA jika dikonfigurasi.
- Menu Pendaftaran saya selalu tersedia. Jika sesi hilang, tempel tautan
  pengelolaan privat. Sesi aktif akan kembali ke event yang memiliki tim.
- Detail → Edit data tim / roster: official, pelatih, medis, pemain, nomor
  punggung, posisi dan asal tim. Saat mendaftar pada event lain, gunakan
  data roster dari tim lama yang telah diberi akses (template).
- Detail → Unggah dokumen pemain atau Unggah bukti pembayaran. Bukti foto
  umum termasuk HEIC/HEIF, PDF, maksimal 5 MB. Dokumen pemain menerima
  PDF/JPG/PNG/WebP maksimal 5 MB. Status lunas tetap dikunci admin.
- Detail → Daftar susunan tim (DSP) → Cetak / simpan PDF.
  ID Card tersedia jika peserta telah disetujui dan lunas.
- Selama pendaftaran terbuka dan belum disetujui, data dapat diperbarui.
  Jika disetujui, panitia perlu membuka revisi sebelum batas waktu.
  Setelah batas waktu lewat, perubahan roster ditolak server; mengikuti
  status event, pembayaran, dan drawing untuk unggah dokumen.
- Data tim milik sendiri tetap di database setelah sesi hilang.

## Tim lama yang telah terdaftar
Tidak perlu mendaftar ulang. Bila official masih punya sesi asli dan tim
belum punya tautan pengelolaan, Detail → Buat tautan pengelolaan.
Bila sesi hilang, admin memilih Pendaftaran → event → Detail → Terbitkan
tautan pengelolaan. Konfirmasi official lewat kontak resmi yang telah
dicatat, isi catatan, centang konfirmasi, Terbitkan; salin dan kirim
tautan lewat WhatsApp pribadi. Aplikasi tidak mengirim WhatsApp otomatis.
Tautan pelacakan yang pernah dibagikan tetap hanya untuk status.
Jangan memberikan hak edit pada orang yang hanya tahu nama/nomor tim.

## Jika tautan hilang atau tersebar
Admin → Pendaftaran → Detail → Terbitkan ulang tautan atau Nonaktifkan
tautan, dengan catatan konfirmasi. Rotasi membatalkan kunci lama dan
seluruh grant perangkat yang berasal dari generasi sebelumnya,
termasuk sesi asli setelah penerbitan kunci pertama via admin. Kirim
tautan BARU kepada official; tim yang lain tidak terpengaruh.
Tautan aktif adalah kredensial privat. Jangan kirim ke grup publik.
Sesi pengelolaan diberi grant 7 hari (buka ulang link untuk memperbarui),
tautan sendiri tetap berlaku sampai dinonaktifkan atau diterbitkan ulang.
Tautan dan data yang telah difoto/disalin/diunduh tidak dapat ditarik
kembali dari penerimanya.

## Keamanan dan pemeliharaan
- Dua kunci acak 256 bit yang berbeda: pelacakan dan pengelolaan; URL
  menyimpan rahasia pada fragment, hash kunci disimpan server; key
  management dihapus dari address bar setelah klaim. Audit tidak menyimpan
  kunci. Jangan menyalin raw link ke catatan verifikasi / log.
- RLS bucket privat dan grant per registration_id; admin tetap punya akses
  sesuai kewenangan. Hak edit tidak berdasarkan nama, WA atau ID saja.
- Tautan diaktifkan dengan RPC yang memverifikasi hash, sesi anonim, grant
  terkini dan masa berlaku. Tidak mengubah pemilik data, mengimpersonasi
  pengguna lain, membuka tabel untuk publik, atau memberikan service key.
- PostgreSQL memeriksa revision dan mengunci operasi per event untuk
  menjaga konsistensi multi-device. Jika ada konflik, muat ulang sebelum
  mengedit. Penerbitan, klaim, pencabutan dan perubahan roster tercatat
  di Laporan & arsip → Audit aktivitas (maksimum riwayat 300 terbaru
  dalam state, 30 per event ditampilkan).
- Migrasi tambahan menambah tiga tabel akses privat, mengganti fungsi
  internal yang telah ada dengan penyesuaian otorisasi, dan melanjutkan
  format bukti pembayaran. Tidak menghapus peserta atau akun. Jika fungsi
  di DB telah dimodifikasi di luar paket standar, bandingkan dahulu.
- Jangan menghapus user anonim secara massal: data registrasi dan master
  memakai foreign key pengguna. Tidak ada migrasi penghapusan data.
- Jika upgrade gagal, transaksi migrasi rollback; jangan menjalankan ulang
  migrasi awal. Jika perlu rollback setelah berhasil, gunakan backup dan
  bantuan admin database, pertimbangkan agar data pendaftaran baru tidak
  hilang.

## Checklist uji staging
1. Daftar satu tim fiktif di event uji. Simpan dua tautan; link status hanya
   memberi status, tidak membuka edit.
2. Buka link pengelolaan dari browser privat/HP lain, edit pemain, upload
   identity PDF dan pembayaran HEIC/PNG, lihat DSP.
3. Dua perangkat edit revisi yang sama: perangkat kedua ditolak; muat ulang.
4. Buktikan pengunjung atau tautan tim lain tidak dapat baca/edit/upload.
5. Terbitkan ulang tautan dari admin. Link lama dan akses lama harus gagal.
   Link baru dapat membuka tim yang sama. Nonaktifkan, uji kembali.
6. Coba tim lama V1.4 yang belum punya key, ambil link dari admin tanpa daftar ulang.
7. Setujui dan lunaskan tim: ID Card tersedia, roster dan pembayaran terkunci.
8. Pastikan pendaftaran event lain, kuota, skor, manajemen pengguna, PWA,
   keuangan, dan laporan tidak berubah.

## Hasil pengujian pembuatan
44 tes Node lulus (termasuk alur UI simulasi, klaim lintas sesi, unggah,
akses privat, pemisahan kunci dan versi). Build demo dan cloud dengan
konfigurasi fiktif berhasil diverifikasi. Tes SQL PostgreSQL
dan E2E browser ada dalam workflow GitHub Actions. PostgreSQL/Supabase
produksi dan iPhone fisik belum diuji di lingkungan pembuatan; hasil Node
bukan bukti kebijakan SQL sudah berjalan pada project Anda.
