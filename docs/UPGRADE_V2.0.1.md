# KOMPAK Sport Hub V2.0.1 — Integrated Help Center & Print Center

## Upgrade dari V2.0.0
**Tidak ada migrasi SQL baru.** Schema, RPC, Storage dan kebijakan akses V2.0.0 tidak diubah.
1. Simpan salinan repository V2.0.0 dan backup data/Storage sesuai kebijakan organisasi. Gunakan staging atau event simulasi terlebih dahulu.
2. Ekstrak isi ZIP ke root repository kompak-sport-hub yang sama (bukan upload ZIP saja). Termasuk src, functions, scripts, tests, docs, supabase, package.json, package-lock.json, .github. Jangan memasukkan node_modules, dist, .env atau secret.
3. Commit dan push main satu kali setelah staging lolos. **Jangan jalankan ulang SQL 0001–0009** pada database V2.0 yang sudah berfungsi. Folder supabase hanya disertakan untuk repository lengkap/fresh install. Jika integrasi GitHub–Supabase bermasalah karena riwayat SQL manual, periksa riwayat migrasi sebelum tindakan; jangan hapus tabel.
4. Cloudflare Pages: build command npm run build; output dist; root default/kosong. Pertahankan SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY dan SUPABASE_SERVICE_ROLE_KEY atau SUPABASE_SECRET_KEY (Secret server). Pertahankan pengaturan Turnstile yang telah aktif. Tidak perlu proyek, bucket atau variabel baru.
5. Setelah deploy sukses, refresh dan periksa V2.0.1 pada panel serta /api/users. Jika PWA masih menampilkan versi lama, tutup/buka kembali atau refresh aplikasi.
6. Jika source sebelumnya belum V2.0.0, ikuti UPGRADE_V2.0.md terlebih dahulu. V2.0.1 tidak menggantikan migrasi database 0009.

## Pusat Bantuan
Menu Panduan aplikasi berisi langkah praktis sesuai peran, pencarian kata kunci, FAQ, tautan langsung ke menu yang berhak diakses dan cetak panduan. Admin dapat membaca panduan semua peran, tetapi pilihan panduan tidak mengubah hak akses akun. Portal publik menampilkan panduan pengunjung dan official saja. Panduan pemeliharaan/backup hanya pada peran Admin Utama.

## Cetak & Dokumen
1. Login Admin Utama atau panitia yang ditugaskan. Official membuka tautan pengelolaan privat, lalu pilih event.
2. Pilih Cetak & Dokumen → Nametag / ID Card.
3. Pilih cakupan Satu orang, Satu tim, atau Seluruh tim resmi (khusus admin/panitia). Jika Satu orang, tentukan tim dan nama. Tim harus disetujui dan lunas; event draf/ditunda/dibatal/diarsip tidak dapat mencetak nametag.
4. Pilih format dan Pratinjau nametag:
   - Kartu dompet 85,6 × 54 mm: 8 kartu per lembar A4.
   - Standar 90 × 60 mm: 8 kartu per lembar A4.
   - Kartu gantung 90 × 120 mm: 4 kartu per lembar A4.
5. Gunakan Cetak / simpan PDF, pilih A4, skala 100% / Actual size, margin halaman 12 mm, header/footer browser nonaktif, cetak grafik latar. Printer/driver kadang menyesuaikan skala; cetak satu lembar contoh dan ukur fisik sebelum produksi massal. Ukuran adalah target CSS, bukan jaminan hasil pada semua printer.
6. Untuk lebih dari 80 kartu, pilih kelompok berikutnya setelah kelompok sekarang tercetak. Setiap kelompok maksimal 80 kartu; pilihan kelompok dan ukuran tidak disimpan ke DB.
7. Nama, foto individu jika telah diunggah, nomor punggung pemain, peran, nama/asal tim, logo organisasi, logo tim resmi, kategori dan kode kartu bersumber dari event dan roster. QR hanya untuk pemain dengan identitas atlet yang valid, memakai URL verifikasi petugas. Foto kosong tampil sebagai placeholder; foto gagal dimuat dapat dicetak tanpa foto setelah konfirmasi. Label tim/event yang sangat panjang dapat diringkas secara visual pada kartu kecil, pertimbangkan format gantung.
8. Tombol cetak pada pratinjau baru memeriksa ulang data dan akses server. Jika status/roster/akses berubah, periksa preview lagi. Cetakan, PDF dan salinan yang sudah diunduh tidak dapat dicabut jarak jauh. Jangan menyebarkan foto privat. QR bukan bukti identitas mandiri. Cetakan adalah dokumen yang belum disahkan.

Cetak & Dokumen juga menyediakan DSP roster, rekap personel (Admin/Panitia), DSP laga, berita acara pertandingan, berita acara technical meeting (Admin/Panitia), jadwal, bagan per babak (bukan bagan horizontal berukuran besar), statistik, sertifikat juara setelah final, bukti penerimaan yang diizinkan, dan akses LPJ khusus Admin Utama. Operator tidak mencetak identitas seluruh peserta; official terbatas pada timnya sendiri. Jalur lama Pendaftaran → Detail → ID Card semua personel tetap tersedia dan dapat membuka pusat cetak untuk ukuran baru.

## Checklist uji sebelum penggunaan resmi
- [ ] Panel dan /api/users menampilkan 2.0.1. Data dan fitur V2.0.0 lama tetap.
- [ ] Panduan tiap peran benar; FAQ dan pencarian berfungsi; publik tidak mendapat materi infrastruktur admin.
- [ ] Satu orang, satu tim, seluruh tim resmi (kelompok) terpilih benar. Uji tim pending, belum lunas, ditarik, dan event ditunda.
- [ ] Official dari tim A tidak dapat melihat personel tim B. Operator tidak dapat membuat kartu pribadi peserta.
- [ ] Cetak ketiga ukuran di Chrome/Chromium dan browser yang digunakan panitia; periksa foto/logo/QR, kartu dengan nama sangat panjang, halaman dan ukuran dengan penggaris.
- [ ] Uji di HP dan laptop, unduh PDF, scan QR (hanya petugas berwenang), dokumen pertandingan dan pembaruan data dari perangkat lain.
- [ ] Uji state server yang berubah sebelum print; pastikan preview lama tidak dipakai.
- [ ] Pengujian CI browser telah diperluas untuk menu cetak, ukuran fisik CSS, dokumen PDF dan pencarian. Lihat status GitHub Actions.

## Status uji rilis
68 tes Node lulus (regresi fitur lama, uji pemilihan kartu, pagination, otorisasi UI, ukuran A4 matematis, dan pencarian panduan). Build demo dan Cloudflare dengan konfigurasi fiktif lulus. Seluruh file supabase identik dengan V2.0.0. Browser runner Chromium di lingkungan pembuatan tidak memiliki binary yang dapat dijalankan, sehingga tes E2E browser dan cetak PDF fisik belum dapat dilakukan di sini; CI browser tersedia. Tidak ada perubahan pada Supabase, GitHub atau Cloudflare produksi yang dilakukan oleh pengembang.
