# KOMPAK Sport Hub V2.1.0 — Realtime & Tata Tertib

Komunitas Pemuda Kedamin — turnamen futsal, pendaftaran publik tanpa login, tautan official privat, drawing sistem gugur, Match Center, dokumen, keuangan, arsip dan PWA.

**Upgrade dari V2.0.0–V2.0.3: satu SQL tambahan, 202612310010_v21_sync_rules.sql.** Jangan ulang migrasi 0001–0009.

## Mulai cepat
1. Backup repository, database dan Storage. Uji di staging dengan data fiktif.
2. Jalankan hanya `supabase/migrations/202612310010_v21_sync_rules.sql` di Supabase SQL Editor. Pastikan berhasil.
3. Ekstrak seluruh isi ZIP ke root repository yang sama, termasuk src, functions dan .github. Push main satu kali setelah uji.
4. Cloudflare Pages: npm run build, output dist, root default. Pertahankan URL/publishable key/secret server Supabase dan pengaturan lama.
5. Periksa V2.1.0 pada panel dan /api/users. Uji dua perangkat dan unggah PDF resmi melalui Event futsal → Kelola tata tertib (PDF). Uji unduhan daftar/edit tim dan satu lembar nametag.

[Panduan upgrade V2.1.0](docs/UPGRADE_V2.1.0.md) · [Pedoman operasional lengkap](docs/PEDOMAN_OPERASIONAL_V2.1.0.md). Untuk database lama sebelum V2.0, ikuti [panduan V2.0](docs/UPGRADE_V2.0.md) dan sejarah versi terkait terlebih dahulu.

## Tambahan V2.1.0
- Sinyal Supabase Realtime generik, pembacaan ulang sesuai hak akses, polling cadangan dan indikator status koneksi. PWA kembali sinkron saat dibuka lagi. Tidak ada pembaruan baris privat lewat kanal publik.
- Formulir yang terbuka dan pratinjau cetak tidak ditimpa otomatis; pengaman revisi/transaksi lama tetap digunakan. Pengguna diberi informasi konflik tanpa menghapus isian.
- Tata tertib PDF per event diunggah/diganti/ditarik oleh Admin Utama; unduhan pada formulir daftar dan edit, detail tim serta regulasi portal. File maks. 10 MB; tidak perlu login untuk PDF event publik. Isi PDF resmi ditetapkan organisasi.
- Panduan dan SOP diperbarui; lihat panduan upgrade untuk batasan dan checklist pengujian.

## Perbaikan V2.0.3
- Sidebar desktop dibatasi tinggi viewport dengan daftar menu yang dapat digulir terpisah dari halaman.
- Panduan Aplikasi dipisah dari daftar scroll agar bisa diakses langsung. Posisi scroll daftar dipertahankan saat panel dirender ulang.
- Navigasi layar kecil tetap horizontal dengan Panduan Aplikasi sebagai tombol tersendiri. Akses per peran dan format cetak tidak berubah.
- Tidak ada perubahan skema, data, autentikasi, atau workflow turnamen.

## Tambahan V2.0.2
- Lima bagian dalam Panduan Aplikasi: penggunaan aplikasi, SOP turnamen, tugas & wewenang, checklist operasional, pemeliharaan & keberlanjutan.
- 16 SOP dengan tanggung jawab, prasyarat, langkah kerja, bukti dan titik kontrol; 18 baris matriks kewenangan; 10 checklist; 7 prosedur pemeliharaan; 3 format register referensi.
- Pencarian, tampilan per peran, cetak panduan/checklist. Centang sementara per event/akun/peran dalam memori tab saja. Tidak mengubah Supabase, tidak menyimpan otomatis, bukan bukti persetujuan.
- Naskah pedoman lengkap di docs, dihasilkan dari sumber yang sama menggunakan npm run manual:export. Penetapan SOP tetap oleh pengurus.
- Seluruh fitur dan database V2.0.1 dipertahankan.

## Tambahan V2.0.1
- Pusat Bantuan berdasarkan peran Admin Utama, Panitia, Operator, Official dan Publik; pencarian topik, FAQ, tautan navigasi sesuai akses, cetak panduan dan riwayat versi.
- Cetak & Dokumen: nametag per orang, per tim atau seluruh tim resmi (Admin Utama/Panitia), pilihan 85,6 × 54 mm, 90 × 60 mm dan 90 × 120 mm, pratinjau A4 dan kelompok maksimal 80 kartu. Akses dan data diperiksa kembali sebelum klik print. Foto privat tetap privat, QR pemain membuka verifikasi petugas.
- Pusat dokumen DSP, rekap, technical meeting, jadwal, bagan per babak, berita acara pertandingan, statistik, sertifikat, bukti penerimaan dan LPJ sesuai kewenangan yang ada.
- Tidak ada perubahan skema, Auth, bucket, kebijakan akses, alur pembayaran atau fitur pertandingan.

## Tambahan V2.0
- Logo organisasi, pilihan palet, poster, logo dan foto tim. Gambar publik dipisahkan dari dokumen identitas dan pembayaran. Unggah serta tarik publikasi dari aplikasi.
- Draf isian teks pendaftaran secara manual di tab browser; tautan privat official tetap terpisah. Status dan kelengkapan panitia, peristiwa siklus event, refund dan arsip V1.7 tetap ada.
- Technical meeting: agenda, keputusan, kehadiran tim resmi, cetak.
- Jadwal otomatis sistem gugur dengan pratinjau, beberapa lapangan, durasi/jeda/istirahat dan pemeriksaan konflik di database.
- Match Center: penugasan petugas, DSP starter/cadangan, verifikasi manual/QR oleh petugas, gol, gol bunuh diri, kartu, fase, finalisasi serta adu penalti. Skor dihitung dari kejadian; pertandingan lama dapat tetap memakai skor manual.
- Statistik final, top skor, kartu, penanda ambang kartu, keputusan disiplin oleh panitia, penghargaan, sertifikat.
- Cetak agenda/berita acara meeting, drawing, jadwal, DSP, hasil pertandingan, statistik dan bukti penerimaan biaya yang telah diverifikasi. Laporan dan LPJ V1.7 tetap tersedia.

## Pengembangan dan verifikasi
Node ≥20: npm ci, npm test, npm run dev, npm run build:demo. Build cloud memerlukan Project URL dan publishable key. 79 tes Node lulus; build demo dan cloud dengan konfigurasi fiktif diperiksa. Tes database disposable dan E2E browser dijadwalkan dalam GitHub Actions; runtime PostgreSQL/Chromium lokal tidak tersedia. Validasi dengan Supabase staging dan HP/PWA nyata sebelum event. Tidak ada perubahan pada produksi.
