# Panduan upgrade KOMPAK Sport Hub V1.7.0
## Sebelum upgrade
- Tidak perlu membuat ulang akun, event, bucket, atau mengubah URL.
- Backup data database dan storage sesuai kemampuan proyek. Catat commit GitHub V1.6 yang berjalan. Gunakan proyek staging tersendiri dan Preview Pages untuk uji.
- Pilih waktu sepi jika sedang membuka pendaftaran. Migrasi bersifat tambahan dan transaksional, namun pembuatan indeks dan pergantian RPC dapat menunggu transaksi aktif. Hindari upgrade saat puncak pendaftaran.
- Jika menggunakan SQL Editor manual, jangan biarkan GitHub Supabase menerapkan ulang migrasi 0001–0007 yang sudah ada di database. Jika pengelolaan menggunakan migration history resmi, jalankan melalui alur migration yang konsisten.
## SQL dan deploy
1. SQL Editor Supabase, jalankan `supabase/check_existing_database.sql`. Periksa identity_marker_exists, person_assets_exists, team_revision_windows_exists = true.
2. Jalankan isi `supabase/migrations/202612210008_v17_event_lifecycle.sql` saja. Jika error, jangan melanjutkan deploy main. Salin pesan error untuk diagnosis. Jangan drop tabel atau mengulang migrasi awal.
3. Jalankan ulang diagnostik read-only; lifecycle_marker_exists, refunds_exists, public_pulse_exists harus true.
4. Ekstrak ZIP, unggah seluruh isi root ke repository yang sama (termasuk .github), bukan ZIP atau satu folder pembungkus. Jangan commit .env atau secret; pertahankan files konfigurasi khusus yang tidak diganti paket ini. Build Pages: npm run build, dist, root default. SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY harus benar; SUPABASE_SERVICE_ROLE_KEY runtime secret tidak berubah.
5. Deploy ke branch staging, uji, lalu push main. Refresh browser dan PWA jika versi lama masih muncul. Jangan menjalankan test beban di database asli.
## Pengelolaan status
| Kondisi | Tindakan | Akibat |
|---|---|---|
| Aktif, jadwal mundur | Tunda event | Simpan data. Boleh pilih pendaftaran tetap buka hanya sebelum drawing, dengan deadline mendatang. Bila tanggal belum pasti, kosongkan kedua tanggal baru. Drawing dan skor diblok. |
| Ditunda, jadwal sudah pasti | Aktifkan kembali | Masukkan tanggal baru. Jika drawing ada, lanjutkan status berlangsung; jika belum, pilih buka/tutup pendaftaran. Jadwal laga lama tidak otomatis digeser; atur ulang di Pertandingan. |
| Event batal | Batalkan event | Final, pendaftaran/roster/skor/drawing terkunci, pengumuman status di portal dan link pelacakan. Data dan histori tetap ada. |
| Selesai atau batal | Arsipkan | Pisahkan dari daftar aktif; tetap dapat dibuka dalam arsip publik. Keluarkan arsip tidak membuka ulang event. |
| Salah buat draf | Hapus draf | Hanya jika tidak memiliki peserta, petugas, jadwal, transaksi, pengumuman, laporan atau refund. Audit draf terhapus tetap disimpan. |
Alasan tunda, aktifkan kembali dan batal tampil ke publik. Jangan memasukkan nomor telepon, identitas atau rekening di alasan. Catatan arsip dan hapus internal. WhatsApp tetap manual; aplikasi tidak otomatis mengirim WA. ID Card untuk event batal/ditunda/arsip tidak diterbitkan ulang; DSP historis diberi status event.
## Pengembalian biaya
Admin Utama > Keuangan & sponsor > event dibatalkan > Catat pengembalian. Transfer nyata dilakukan di luar aplikasi. Isi nominal, tanggal WIB, referensi unik per tim dan catatan. Status lunas awal tetap tercatat; pengembalian sebagian dapat disusul transaksi lainnya dengan referensi berbeda. Tidak dapat melebihi tarif yang semula dicatat lunas. Jangan catat ulang sebagai pengeluaran buku kas. Jika catatan salah, koreksi dengan alasan; koreksi tidak menarik dana kembali. Refund dan referensi privat hanya Admin Utama, tim melihat jumlahnya. Tim tanpa status lunas perlu klarifikasi manual kepada panitia sebelum pembatalan; aplikasi tidak menganggap bukti transfer yang belum diverifikasi sebagai penerimaan.
## Ketahanan & pengujian
- Semua operasi penting menggunakan transaction lock per event dan revision/version pengecekan. Berbagai tim dapat mengirim bersamaan; penentuan kuota dilakukan di server. Dua pengeditan tim dengan revision sama tidak menimpa diam-diam. Yang kalah konflik harus memuat ulang data dan meninjau sebelum mengirim ulang.
- Pembatalan/penundaan mengambil lock yang sama, sehingga tidak bertabrakan dengan pendaftaran/drawing/skor yang sedang commit. Transaksi yang sudah berhasil sebelum pembatalan tetap tersimpan.
- Klik ganda pendaftaran dilindungi oleh ID/token tanda terima. Upload file dilakukan terpisah dari roster karena Storage bukan transaksi PostgreSQL yang sama. Jika file gagal, roster tetap ada; periksa dan ulangi hanya file yang belum tercatat. Upload yang berhasil tetapi belum terlampir mungkin menjadi file orphan privat; jangan hapus manual saat pendaftaran aktif.
- Polling portal publik: digest status/kuota/tim resmi/skor/pengumuman, jeda 27–40 detik dengan jitter; jika tidak berubah tidak mengambil state lengkap. Backoff maksimum 120 detik saat gagal; tidak polling tab tersembunyi, form terbuka atau saat menyimpan. Pengguna login tetap mengambil state sesuai interval. Ini bukan realtime subdetik.
- Kesehatan koneksi di Event futsal adalah agregat perangkat/sesi (tanpa data pribadi); bukan log server terpusat. Untuk pemantauan semua peserta, Admin perlu melihat Analytics Cloudflare, Logs Supabase Auth/API/Postgres/Storage dan pemakaian resource. Audit aplikasi adalah catatan tindakan yang berhasil, bukan semua error.
- CI `supabase/tests/v17_lifecycle.sql` menguji status, privasi, refund dan penghapusan. `supabase/tests/v17_load.mjs` menggunakan PostgreSQL lokal palsu, empat gelombang 20 koneksi / total 80 tim untuk 64 slot, replay tanda terima, race revisi. Script menolak target selain localhost/ksh_test dengan flag eksplisit. CI bukan simulasi jaringan HP atau kuota Auth/Storage produksi.
### Checklist staging
- [ ] 2 tim dari HP berbeda mendaftar, bukti pembayaran dan foto/dokumen tersimpan.
- [ ] Dua perangkat mengedit tim sama dengan revision awal sama: satu diterima, satu diminta muat ulang.
- [ ] Pendaftaran tepat batas waktu ditolak oleh database; kuota tidak berlebih.
- [ ] Tunda event tanpa jadwal, dengan dan tanpa pendaftaran tetap terbuka. Coba buka link tim dan drawing/score.
- [ ] Aktifkan kembali dengan jadwal baru; atur ulang laga jika perlu.
- [ ] Pembatalan: data dan dokumen tetap bisa dilihat oleh pihak berhak; tidak bisa diedit; portal memuat status.
- [ ] Catat refund fiktif sebagian/penuh; duplikat referensi dan jumlah berlebih ditolak; koreksi tidak menghapus jejak.
- [ ] Arsipkan lalu keluarkan arsip; hapus draf kosong; event berpeserta tidak dapat dihapus.
- [ ] Jalankan CI (test database/80 pendaftaran) lulus. Pantau waktu respons, request error, rate limit Auth, storage dan kapasitas koneksi. Uji beban HTTP staging secara bertahap dengan pengguna fiktif; jangan melewati ketentuan provider.
- [ ] Login Admin, Panitia, Operator; Official tanpa login pakai link privat; refresh dan PWA di Android/iPhone.
## Batasan
Tidak ada jaminan bahwa layanan tidak akan melambat atau gagal ketika banyak pengguna. Paket belum diuji pada infrastruktur produksi. Kapasitas aktual bergantung paket Supabase, pembatasan Auth/CAPTCHA, file, jaringan dan trafik. SQL tidak otomatis melakukan pembayaran/refund eksternal. Tidak ada penghapusan massal atau transfer otomatis. Jika terjadi error, hentikan perubahan, verifikasi data dan migrasi bersama sebelum rollback aplikasi; jangan restore database produksi sembarangan karena data baru dapat hilang.
