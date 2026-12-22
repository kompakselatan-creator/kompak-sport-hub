# KOMPAK Sport Hub V2.0.0 — Panduan upgrade dari V1.7

## Sebelum upgrade
- Jangan hapus proyek, event, akun Auth atau bucket lama. Backup database dan Storage; simpan arsip source V1.7.
- Idealnya gunakan Supabase staging dengan skema yang sama (tanpa menyalin identitas pribadi), dan repo/Pages Preview dengan konfigurasi staging. Buat tim dan pemain fiktif.
- Bila skema V1.7 dipasang manual, cek riwayat migrasi GitHub–Supabase. Jangan jalankan migrasi awal yang sudah membuat tabel. Jika integrasi Preview mencoba mengulang 0001, periksa riwayat di Supabase, koordinasikan penyesuaian riwayat yang cocok dengan keadaan aktual; jangan menghapus tabel agar CI hijau.
- Hanya satu mekanisme yang boleh menerapkan SQL upgrade 0009. Migrasi tidak menghapus pendaftaran lama. Pastikan V1.7 sehat terlebih dahulu.

## Langkah
1. SQL Editor: jalankan check_existing_database.sql untuk diagnostik; penanda lifecycle V1.7 harus tersedia.
2. Jalankan isi 202612220009_v20_matchday.sql. Skrip dibungkus transaksi. Bila gagal, jangan mengabaikan pesan SQL; kirim log ke pengembang.
3. Jalankan diagnostik kembali. Penanda V1.7 dan empat pemeriksaan V2.0 harus true.
4. Upload seluruh *isi* ZIP, bukan ZIP saja dan bukan direktori pembungkus, ke repository yang sama. Sertakan file tersembunyi .github melalui Git jika menggunakan upload web. Jangan commit .env atau secret.
5. Pages → Settings → Build, command npm run build, output dist, root kosong/default. Variables and secrets Production: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY sebagai Text, SUPABASE_SERVICE_ROLE_KEY sebagai Secret (atau SUPABASE_SECRET_KEY). Secret lama diperlukan untuk manajemen pengguna dan proxy gambar publik; tidak pernah dipakai oleh browser. Preview harus memakai database staging. Jika variabel runtime diubah, redeploy.
6. Buka deployment yang sesuai, refresh. Cek /api/users menghasilkan version 2.0.0; login Admin Utama dan lihat V2.0.0 serta menu Technical meeting, Match Center, Statistik. Uji pendaftaran dan foto.
7. Setelah staging lolos, jadwalkan waktu maintenance; backup, jalankan 0009 di produksi, push main sekali, cek deployment dan lakukan smoke test. Jangan jalankan tes DB dummy atau load script pada produksi.

## Alur operasional
- **Admin:** Pengaturan → identitas visual; Event futsal → buat atau perbarui event, poster dan pengaturan durasi/jeda. Logo resmi belum disertakan: gunakan aset organisasi sendiri. Palet tiga pilihan, ikon PWA masih ikon bawaan.
- **Official:** buka link publik dan daftar tanpa email/password/OTP; unggah logo, foto bersama dan foto/dokumen privat per orang secara opsional. Izin publikasi gambar tim terpisah. Simpan tautan pengelolaan. Draf manual di tab yang sama hanya teks; tidak menyimpan file, persetujuan, kredensial, atau tautan privat. Pada perangkat bersama hindari draf. Setelah pendaftaran berhasil, draf dihapus. Jika tutup tab, jangan mengandalkan draf.
- Pendaftaran → Detail → foto/logo tim, bukti bayar, identitas, roster. Edit roster sebelum batas revisi atau melalui revisi khusus Admin Utama sesuai aturan V1.7. Foto tim/logo dapat ditarik dari publikasi oleh pihak berwenang; perubahan gambar bukan perubahan roster. Logo/foto publik baru tampil ketika tim resmi. File bukti bayar lama tetap memakai format dan batas V1.4.4; identitas tetap privat.
- **Panitia:** verifikasi tim; Technical meeting → isi waktu WIB, agenda, keputusan, kehadiran. Cetak dan sahkan dokumen. Tutup pendaftaran, periksa masa revisi, drawing sistem gugur. Match Center → rencana jadwal otomatis dimulai tanggal/jam WIB dan daftar lapangan, periksa pratinjau sebelum menerapkan. Sistem tidak menjamin solusi jadwal optimal; pengelola menyetujui dan dapat memperbaiki jadwal.
- **Panitia/Operator:** tugaskan wasit, pengawas, meja pertandingan. Pilih pertandingan, edit DSP sesuai peran. Petugas cocokkan pemain yang hadir secara fisik. QR pada kartu pemain membuka halaman verifikasi melalui kamera bawaan ponsel; petugas harus masuk dan berwenang atas event. QR bukan bukti identitas/hadir secara mandiri.
- Mulai Match Center setelah DSP dan kehadiran kedua tim lengkap serta wasit ditugaskan. Catat gol/own goal/kartu, babak dan koreksi dengan alasan; skor diturunkan dari kejadian; sahkan hasil akhir dan penalti jika seri. Pemenang otomatis maju pada bagan. Jangan memasukkan skor manual pada mode detail. Laga lama/manual mempunyai hasil tanpa statistik pemain yang dibuat-buat. Pembukaan kembali hasil oleh Admin Utama mengikuti batas V1.7; laga lanjutan yang sudah mulai mengunci koreksi.
- Statistik menghitung kejadian sah pada laga final. Ambang kartu hanya peringatan untuk mempertimbangkan disiplin; keputusan skors/pemulihan manual berdasarkan peraturan turnamen, bukan penerapan otomatis regulasi FIFA. Catat penghargaan setelah selesai.
- Gunakan cetak browser → simpan sebagai PDF untuk dokumen, tambahkan tanda tangan/pengesahan sesuai keputusan organisasi. Keuangan, refund aktual dan LPJ terbatas pada Admin Utama; bukan transfer bank otomatis.
- Event ditunda/dibatalkan/diarsipkan sesuai V1.7. Draf kosong tetap dapat dihapus; draf dengan pengaturan/poster V2.0 dipertahankan sebagai riwayat (batalkan/arsipkan).

## Privasi media dan data
- Aplikasi menormalkan gambar ke JPG/PNG, menghapus metadata melalui canvas, maksimal 2 MB. Dukungan HEIC bergantung decoder browser; jika gagal gunakan JPG/PNG dari perangkat.
- Bucket ksh-public-media **private**; public /api/media hanya mengambil gambar dengan path sah, yang sudah disetujui RPC publik untuk logo organisasi, poster event bukan draf, atau tim resmi. Dokumen identitas, foto individual dan pembayaran bukan bagian dari bucket ini.
- Foto tim dapat dilihat publik setelah dipublikasikan, termasuk oleh orang yang tidak login. Gunakan izin anggota/wali; jangan unggah KTP atau data sensitif. Jika publikasi ditarik, server tidak lagi memberikan versi lama; cache browser dapat bertahan sampai 60 detik dan salinan yang diunduh tidak dapat ditarik. Objek lama tetap ada di bucket privat; Admin dapat melakukan pembersihan terencana setelah mengecek referensi dan masa simpan.
- Timeline publik menunjukkan tim/nomor punggung tanpa nama pemain atau ID asli. Petugas berwenang melihat data yang diperlukan; nama penghargaan publik harus berizin.

## Checklist staging (wajib)
- [ ] Diagnostik V1.7 dan V2.0 benar; data/akun/event lama tetap.
- [ ] Admin buat akun panitia/operator tanpa konfirmasi email; nonadmin tidak bisa mengelola akun/keuangan.
- [ ] Pendaftaran via iPhone/Android, jaringan lambat, file, link privat dibuka sesudah refresh, draf tab; tim berbeda tidak bisa melihat dokumen privat.
- [ ] Logo, poster, foto tim: pending tidak publik, tim resmi publik, tarik publikasi, file identitas tidak dapat diakses via /api/media.
- [ ] Dua perangkat menyimpan roster atau score revision yang sama: satu revisi diterima, yang lain diminta reload; pengiriman ulang kejadian sama tidak menggandakan gol.
- [ ] Kuota dan batas waktu, jadwal dua lapangan, penolakan jadwal bentrok dan durasi.
- [ ] Drawing 3/5/16/64 tim, bye, DSP, QR, skor/penalti, koreksi dan final; statistik serta dokumen cetak.
- [ ] Penundaan/pembatalan, refund, laporan dan arsip.
- [ ] Deployment CI hijau termasuk PostgreSQL; lakukan tes 80 pendaftar/kuota 64 hanya pada database disposable; periksa limit, error/latensi dari Supabase/Cloudflare sesuai kapasitas paket.

## Batas verifikasi rilis
62 pengujian Node lulus pada lingkungan lokal; build demo dan cloud dengan konfigurasi fiktif diuji. SQL V2.0 dan tes CI PostgreSQL disediakan tetapi tidak dijalankan pada database nyata oleh pengembang di sesi ini. Pengujian perangkat fisik, browser end-to-end, keamanan produksi, jumlah pengguna konkuren dan uji beban real harus diselesaikan di staging. Tidak dijanjikan bebas konflik/error pada semua kondisi. Backup tidak otomatis; gunakan prosedur backup/restore sesuai paket Supabase. Rollback paling aman adalah source V1.7 + pemulihan backup yang telah diuji; jangan menjalankan DROP pada produksi. Jika data V2.0 sudah dicatat, pertahankan data tersebut dan koordinasikan perbaikan ke depan, bukan restore yang menghapus transaksi baru.
