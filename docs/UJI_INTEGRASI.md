> **Arsip:** Untuk instalasi manual dan manajemen pengguna V1.4.1, gunakan [UPGRADE_V1.4.1.md](UPGRADE_V1.4.1.md). Jangan jalankan ulang migrasi lama pada database yang sudah digunakan.

> **Arsip versi sebelumnya:** Untuk V1.4, ikuti [UPGRADE_V1.4.md](UPGRADE_V1.4.md). Jangan jalankan ulang migrasi lama pada database yang sudah terpasang.

# Checklist wajib staging sebelum event nyata

- [ ] Jalankan GitHub Actions; ketiga job frontend, database, browser lulus.
- [ ] Migrasi Supabase nyata berhasil, tidak ada ERROR; bucket ksh-documents berstatus PRIVATE; RLS aktif; schema ksh tidak terekspos.
- [ ] Admin Utama login ulang, peserta mendaftar, verifikasi email, reset password; uji iPhone Safari, Android Chrome, desktop.
- [ ] Event kosong dalam produksi; buat event futsal dan voli tes. Atur wilayah lokal, biaya, petunjuk pembayaran, batas roster, kuota, tanggal dan juara III.
- [ ] Uji tiga pemain luar lolos batas dan empat ditolak; uji edit roster, penarikan sebelum pembayaran/drawing, indikasi identitas ganda serta alasan persetujuan.
- [ ] Uji file JPG/PDF 5 MB dan penolakan jenis/ukuran salah; owner hanya mengunduh miliknya; panitia event hanya dokumen kelayakan, bukan bukti pembayaran; anon/operator tidak dapat membaca dokumen atau membuat signed URL. Uji URL/path tebakan dari event lain.
- [ ] Uji peserta/panitia/operator tidak bisa memanggil ksh_action untuk keuangan, penugasan atau verifikasi bayar; penugasan dibatasi per event; uji akun dengan role berbeda lintas event.
- [ ] Uji anon hanya event publik, nama tim resmi, skor dan jadwal; tidak ada roster, kontak, paymentRef, data master, dokumen, LPJ, finance, audit.
- [ ] Uji drawing manual/acak pada 2,3,5,24,32 tim; bye, juara III minimal empat tim, jumlah laga utama = n-1 dan kelolosan tidak lintas event.
- [ ] Uji skor futsal seri/penalti, voli best of 3/5, deuce dan set penentuan; dua operator mengirim skor yang sama/versi lama; final terkunci.
- [ ] Walkover membutuhkan pemenang dan alasan. Koreksi oleh Admin Utama hanya jika event belum selesai dan pertandingan lanjutan belum dimulai; audit memuat alasan dan hasil sebelum.
- [ ] Jadwal waktu yang sama pada lapangan/tim yang sama ditolak; periksa benturan durasi secara manual.
- [ ] Uji pembaruan portal (10 detik), event link, pengumuman, sertifikat setelah event finished, tautan verifikasi tanpa login.
- [ ] Uji anggaran dan saldo: penerimaan pendaftaran lunas dihitung sekali, transaksi dibatalkan tetap terlihat tetapi tidak masuk total; LPJ dan CSV hanya admin.
- [ ] Uji pengaturan DNS/HTTPS, CSP, branch protection GitHub, hak akses organisasi, backup Supabase dan pemulihan. Buat SOP privasi, izin data peserta, retensi dokumen, penghapusan file orphan dan penanganan sengketa.
- [ ] Setelah seluruh pengujian, ganti logo/warna resmi, pastikan event/test data tidak terbawa ke produksi, cek aturan turnamen yang disetujui dan dokumentasikan keputusan rilis.
