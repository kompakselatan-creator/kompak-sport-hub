# KOMPAK Sport Hub V2.0.3 — Responsive Sidebar Hotfix

Komunitas Pemuda Kedamin — turnamen futsal, pendaftaran publik tanpa login, tautan official privat, drawing sistem gugur, Match Center, dokumen, keuangan, arsip dan PWA.

**Upgrade dari V2.0.0 / V2.0.1 / V2.0.2: tanpa SQL tambahan.** Seluruh file Supabase tetap identik. Jangan menjalankan ulang migrasi 0001–0009 pada database yang sudah aktif.

## Mulai cepat
1. Backup repository dan data, uji di staging dengan data fiktif.
2. Ekstrak seluruh isi ZIP ke root repository yang sama, termasuk src, functions dan .github. Push main satu kali setelah uji.
3. Cloudflare Pages: npm run build, output dist, root default. Pertahankan URL/publishable key/secret server Supabase dan pengaturan lama.
4. Periksa V2.0.3 pada panel dan /api/users. Buka Panduan aplikasi serta Cetak & Dokumen.
5. Uji satu lembar nametag pada printer yang digunakan sebelum cetak massal.

[Panduan upgrade V2.0.3](docs/UPGRADE_V2.0.3.md) · [Pedoman operasional lengkap](docs/PEDOMAN_OPERASIONAL_V2.0.3.md). Untuk database lama sebelum V2.0, ikuti [panduan V2.0](docs/UPGRADE_V2.0.md) dan sejarah versi terkait terlebih dahulu.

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
Node ≥20: npm ci, npm test, npm run dev, npm run build:demo. Build cloud memerlukan Project URL dan publishable key. 72 tes Node lulus, build demo dan cloud dengan konfigurasi fiktif lulus, file supabase identik dengan V2.0.1. Tes E2E/print di Chromium tidak dapat dijalankan lokal karena binary tidak tersedia; test ditambahkan di GitHub Actions. Ukur satu lembar contoh sebelum mencetak massal. Tidak ada perubahan pada produksi.
