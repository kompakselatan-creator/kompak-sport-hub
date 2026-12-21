# KOMPAK Sport Hub V1.6.0 — Digital Player Identity · Futsal

Komunitas Pemuda Kedamin: pendaftaran publik tanpa akun, pengelolaan tim melalui tautan privat, roster pemain/personel, foto, dokumen, DSP, kartu peserta, sistem gugur, jadwal, skor, keuangan dan PWA.

**Upgrade V1.5 → V1.6: satu SQL tambahan, tidak perlu daftar ulang.** Lihat [Panduan upgrade V1.6](docs/UPGRADE_V1.6.md).

## Mulai cepat
1. Backup database dan repository; uji pada staging terpisah. Jika memakai SQL Editor manual, nonaktifkan automatic migration dari integrasi GitHub Supabase (bukan Cloudflare). `supabase/config.toml` tetap menonaktifkan migrasi otomatis.
2. Jalankan `supabase/check_existing_database.sql`. Jika V1.5 sudah aktif, jalankan HANYA `supabase/migrations/202612210007_v16_player_identity.sql`. Jangan mengulang migrasi 0001–0006. Bila versi database lebih lama, ikuti urutan panduan upgrade masing-masing.
3. Setelah SQL berhasil, ekstrak seluruh ZIP ke root repository (termasuk folder functions, src, supabase). Commit/push branch pengujian dahulu.
4. Cloudflare Pages: build command `npm run build`, output `dist`, root kosong/default. Variabel Production SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY (Text), SUPABASE_SERVICE_ROLE_KEY (Secret) tetap. Jangan menyimpan secret di GitHub.
5. Verifikasi /api/users version 1.6.0, periksa layar Admin Utama dan Official. Uji event fiktif sebelum main/produksi.

## Fitur baru
- **Tim & atlet:** edit langsung per pemain, pengelolaan foto dan dokumen dari daftar event.
- **Revisi:** batas pendaftaran dan batas revisi terpisah, alasan penguncian, pengecualian khusus tim oleh Admin Utama, audit. Drawing memerlukan penutupan jadwal revisi.
- **Identitas:** unggah foto opsional dan dokumen per pemain/official/pelatih/asisten/medis; foto dikompresi JPEG di browser. ID Card memanfaatkan foto; DSP dapat dicetak dengan atau tanpa foto. Data lama tidak wajib foto.
- **Privasi:** Storage bucket privat baru, akses berdasarkan kepemilikan/grant tim atau peran panitia yang ditugaskan. Tautan status tidak mengakses roster. Foto dan dokumen tidak disalin otomatis antar-event; roster dapat digunakan sebagai template.
- **Konsistensi:** revision compare-and-set untuk perubahan roster, pemberian revisi khusus, dan lampiran. Batas waktu dicek server.
- Fitur V1.5 dan versi sebelumnya tetap: akun petugas dibuat melalui aplikasi, pembayaran dan LPJ Admin Utama, PWA, pengumuman, drawing, jadwal, skor dan arsip.

## Pengembangan dan tes
Node >=20: `npm ci`, `npm test`, `npm run dev` (demo), `npm run build:demo`. Build cloud membutuhkan project URL dan publishable key. Mode demo tidak mendukung unggah privat atau pengecualian revisi khusus.

50 tes Node lulus termasuk simulasi UI/cloud, kebijakan tanggal/revisi, slot personel, kompresi foto dan struktur SQL. Build demo/cloud diperiksa dengan konfigurasi fiktif. Uji PostgreSQL/Supabase sebenarnya dan Chromium E2E lengkap belum dapat dijalankan pada lingkungan pembuatan; tes tersedia dalam CI. Uji staging dan HP fisik diperlukan. Panduan versi lama merupakan arsip teknis.
