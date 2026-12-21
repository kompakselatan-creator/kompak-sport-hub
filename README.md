# KOMPAK Sport Hub V1.7.0 — Event Lifecycle & High Traffic Reliability · Futsal

Komunitas Pemuda Kedamin: pendaftaran publik tanpa akun, pengelolaan tim melalui tautan privat, roster pemain/personel, foto, dokumen, DSP, kartu peserta, sistem gugur, jadwal, skor, keuangan dan PWA.

**Upgrade V1.6 → V1.7 hanya membutuhkan satu SQL tambahan.** Tidak perlu membuat proyek Supabase/GitHub/Cloudflare baru atau mendaftar ulang. Lihat [Panduan upgrade V1.7](docs/UPGRADE_V1.7.md).

## Mulai cepat
1. Backup database dan repository; gunakan staging terpisah. Bila menjalankan SQL manual, pastikan migrasi otomatis integrasi GitHub–Supabase tidak mengulang migrasi awal yang sudah diterapkan. Cloudflare Pages tetap menggunakan GitHub.
2. Jalankan `supabase/check_existing_database.sql`. Pastikan penanda V1.6 tersedia. Jalankan **hanya** `supabase/migrations/202612210008_v17_event_lifecycle.sql`. Jangan mengulang 0001–0007. Jika dari versi lama, ikuti panduan masing-masing.
3. Ekstrak semua isi ZIP ke root repository (termasuk folder tersembunyi .github, functions, src, supabase). Commit/push branch uji terlebih dahulu.
4. Cloudflare Pages: build command `npm run build`, output `dist`, root kosong/default. Variabel Production SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY (Text), SUPABASE_SERVICE_ROLE_KEY (Secret) tetap; jangan menaruh secret di GitHub. Jika staging memakai Preview, gunakan kredensial database staging.
5. Verifikasi /api/users version 1.7.0, status V1.7.0 pada panel, dan hasil diagnostik SQL. Uji dengan data fiktif sebelum push main.

## Fitur V1.7
- **Siklus event**: tunda dengan atau tanpa jadwal baru, hentikan atau tetap buka pendaftaran, aktifkan kembali dengan tanggal baru, batalkan secara final, arsipkan atau keluarkan arsip, hapus permanen draf kosong saja. Admin Utama, alasan serta audit wajib. Data tim dan hasil tetap ada.
- **Portal dan official**: pemberitahuan status event, jadwal baru, pembatasan pendaftaran/drawing/roster sesuai status, jumlah refund pada detail tim dan link pelacakan.
- **Pengembalian biaya**: catat transfer aktual penuh/sebagian, cegah jumlah melebihi biaya diterima, referensi unik per tim, koreksi catatan tanpa menghapus histori. Saldo keuangan dan LPJ mengurangi refund otomatis. Bukan sistem transfer otomatis.
- **Ketahanan data**: lock transaksi per event dan compare-and-set revision yang diwarisi V1.6, pemeriksaan status oleh database dalam lock, retry lampiran/refund dengan ID/path yang sama, indeks tambahan. Polling portal menggunakan digest, interval acak dan backoff. Statistik koneksi lokal dan audit admin.
- **Fitur V1.6 dan semua versi terdahulu tetap tersedia**: akun petugas dari aplikasi, pendaftaran tanpa OTP, tautan tim privat, pendamping dan dokumen per pemain, PWA, drawing/skor, panduan aplikasi.

## Pengembangan
Node >=20: `npm ci`, `npm test`, `npm run dev` (demo), `npm run build:demo`. Build cloud memerlukan Project URL dan publishable key. Demo hanya simulasi lokal; bukan pengujian concurrency multi-perangkat.

56 tes Node lulus pada lingkungan pengembangan. Build demo dan cloud format fiktif diperiksa. Skrip PostgreSQL lifecycle dan uji beban 80 pendaftaran (kuota 64) tersedia dalam CI; belum dijalankan pada PostgreSQL/Supabase sebenarnya di lingkungan pembuatan ini. Uji staging, HP fisik, koneksi lambat, batas layanan Supabase dan browser aktual sebelum pembukaan resmi. **Tidak ada jaminan kapasitas tanpa hasil uji infrastruktur tersebut.**
