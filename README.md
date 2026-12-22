# KOMPAK Sport Hub V2.0.0 — Integrated Futsal

Komunitas Pemuda Kedamin. Sistem turnamen futsal: portal publik, pendaftaran tanpa akun, akses official melalui tautan privat, dashboard panitia/operator, drawing gugur, Match Center, dokumen, keuangan dan arsip.

## Upgrade V1.7 → V2.0
**Satu migrasi tambahan; tidak membuat database baru dan tidak mengulang 0001–0008.**
1. Backup database, Storage dan repository. Uji di database/branch staging terpisah.
2. Jalankan `supabase/check_existing_database.sql` untuk memastikan penanda V1.7. Jalankan `supabase/migrations/202612220009_v20_matchday.sql` saja di SQL Editor (atau melalui satu mekanisme migrasi yang sudah dikelola; jangan gunakan keduanya bersamaan).
3. Periksa lagi diagnostik. Pastikan matchday_table_exists, matchday_action_exists, matchday_marker_exists, media_proxy_rpc_exists bernilai true.
4. Ekstrak isi ZIP ke root repository yang sama. Sertakan folder functions, src, supabase, scripts, tests, docs dan .github. Cloudflare Pages: build `npm run build`, output `dist`, root kosong/default.
5. Variabel Production: SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY (Text), SUPABASE_SERVICE_ROLE_KEY (Secret server saja; bisa gunakan SUPABASE_SECRET_KEY server). Pertahankan konfigurasi Turnstile yang sudah ada. Jangan masukkan secret atau database password ke GitHub.
6. Uji staging terlebih dahulu. Setelah dinyatakan aman, satu push GitHub main untuk V2.0, satu migrasi tambahan pada database produksi, deploy Pages. Jangan membuka pendaftaran resmi sebelum checklist selesai.

Lihat [Panduan lengkap V2.0](docs/UPGRADE_V2.0.md). Seluruh panduan historis versi sebelumnya disertakan sebagai referensi; bukan instruksi untuk mengulang migrasi.

## Tambahan V2.0
- Logo organisasi, pilihan palet, poster, logo dan foto tim. Gambar publik dipisahkan dari dokumen identitas dan pembayaran. Unggah serta tarik publikasi dari aplikasi.
- Draf isian teks pendaftaran secara manual di tab browser; tautan privat official tetap terpisah. Status dan kelengkapan panitia, peristiwa siklus event, refund dan arsip V1.7 tetap ada.
- Technical meeting: agenda, keputusan, kehadiran tim resmi, cetak.
- Jadwal otomatis sistem gugur dengan pratinjau, beberapa lapangan, durasi/jeda/istirahat dan pemeriksaan konflik di database.
- Match Center: penugasan petugas, DSP starter/cadangan, verifikasi manual/QR oleh petugas, gol, gol bunuh diri, kartu, fase, finalisasi serta adu penalti. Skor dihitung dari kejadian; pertandingan lama dapat tetap memakai skor manual.
- Statistik final, top skor, kartu, penanda ambang kartu, keputusan disiplin oleh panitia, penghargaan, sertifikat.
- Cetak agenda/berita acara meeting, drawing, jadwal, DSP, hasil pertandingan, statistik dan bukti penerimaan biaya yang telah diverifikasi. Laporan dan LPJ V1.7 tetap tersedia.

## Pengembangan
Node ≥20: `npm ci`, `npm test`, `npm run dev`, `npm run build:demo`. Mode demo bukan database bersama; gambar cloud memerlukan Supabase.
62 tes Node lulus, termasuk 56 regresi lama. Build demo dan cloud dengan kredensial fiktif diperiksa. GitHub Actions mencakup pengujian PostgreSQL terisolasi, concurrency V1.7, migrasi V2.0 dan automasi browser. SQL/CI PostgreSQL, HP fisik dan kapasitas produksi belum divalidasi langsung di lingkungan pembuatan. Jangan gunakan data nyata untuk uji beban.
