# Upgrade KOMPAK Sport Hub V2.1.0
Real-Time Synchronization & Data Conflict Protection + Tata Tertib PDF.

## A. Instalasi dari V2.0.0–V2.0.3
1. Simpan backup database, Storage dan commit source yang stabil. Uji di proyek staging terpisah terlebih dahulu.
2. Supabase → SQL Editor → New query. Salin **hanya** isi `supabase/migrations/202612310010_v21_sync_rules.sql`. Jalankan dan pastikan sukses. Migrasi ini menambah tabel dokumen, bucket privat, RPC, dan trigger sinyal; tidak mengganti atau menghapus data event/registrasi lama. SQL dirancang dapat dijalankan ulang. Jangan menjalankan ulang 0001–0009. Jika belum V2.0, ikuti upgrade versi lama terlebih dahulu.
3. Ekstrak seluruh isi ZIP ke root repository yang sudah ada (termasuk folder tersembunyi .github, src, functions, scripts, supabase dan tests). Push ke main sekali. Jangan unggah ZIP sebagai satu file.
4. Cloudflare Pages: build command `npm run build`, output `dist`, root default. Pertahankan SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, dan salah satu SUPABASE_SERVICE_ROLE_KEY atau SUPABASE_SECRET_KEY (Secret server-only, sudah diperlukan oleh Manajemen pengguna/media). Tidak ada key baru.
5. Tunggu build/deploy berhasil. Cek panel dan /api/users menampilkan versi 2.1.0. Buka ulang browser/PWA satu kali setelah instalasi versi ini. Jika PWA masih memuat versi lama, tutup seluruh jendela PWA dan buka lagi.
6. Pastikan GitHub Actions lulus. Uji dari perangkat nyata sebelum event; jangan menjalankan berkas supabase/tests pada produksi.

## B. Sinkronisasi otomatis
- Aplikasi membuka WebSocket Supabase Realtime menggunakan publishable key. Database menyiarkan sinyal generik tanpa data baris, identitas tim, pemain, pembayaran, atau nilai keuangan. Sinyal ini hanya memicu pembacaan state/RPC dengan hak akses masing-masing. Informasi waktu aktivitas dapat terlihat dari sinyal generik ini.
- Tidak perlu memasukkan tabel privat ke publication supabase_realtime atau mengubah RLS tabel lain. Apabila layanan Realtime dan kanal Broadcast publik memang tersedia pada konfigurasi proyek, indikator akan berubah ke Realtime tersambung. Jika kebijakan proyek menonaktifkan kanal publik, jangan longgarkan kebijakan keamanan hanya karena fitur ini; aplikasi tetap menyinkronkan via polling.
- Polling cadangan sekitar 9–12 detik ketika koneksi Realtime tidak tersedia; pemeriksaan pengaman tetap berjalan sekitar 30–33 detik ketika terhubung. Waktu nyata bergantung jaringan, beban, kondisi perangkat dan penundaan/backoff saat gagal. Sinyal beruntun digabungkan; pembacaan publik memakai digest bila memungkinkan. Bukan jaminan latency tertentu.
- Status offline, menghubungkan, terhubung atau sinkron berkala terlihat di layar. PWA yang kembali ke foreground mengecek data otomatis. Sistem tidak dapat menjamin sinkron saat PWA di background/ditutup/dibekukan OS.
- Form/dialog/isian aktif dan pratinjau cetak tidak ditimpa; pembaruan ditunda selama pengguna bekerja. Pesan data mungkin berubah muncul ketika ada sinyal. Setelah formulir ditutup, panel mengambil data terbaru. Jika simpan ditolak oleh pengaman revisi, salin perubahan penting, tutup, buka ulang dan lakukan perubahan pada data terbaru. Sistem tidak menyimpan transaksi offline.
- Pengaman revisi dan transaksi V1.6–V2.0 (pendaftaran, roster, event, status pembayaran, skor dan aksi Match Center) tetap dipakai. PDF tata tertib memiliki revisi tersendiri. Tidak semua formulir lama memakai optimistic locking (misalnya narasi LPJ); hindari edit simultan pada formulir tersebut.

## C. Tata tertib untuk tiap event
1. Admin Utama → Event futsal → pilih event → Kelola tata tertib (PDF).
2. Isi judul, pilih PDF resmi maks. 10 MB, konfirmasi bahwa dokumen memang boleh dipublikasikan, Simpan/publikasikan. Tidak ada naskah tata tertib fiktif yang otomatis diterbitkan. Isi harus ditetapkan organisasi.
3. Official/pengunjung → portal event → Daftar tim → Download tata tertib (PDF). Pada Edit tim, tombol yang sama tersedia. Juga dapat diunduh dari regulasi event pada portal atau Detail tim meskipun revisi telah tutup.
4. Jika belum diunggah, unduhan memberi informasi belum tersedia; hal ini tidak menghalangi registrasi.
5. Admin dapat mengganti PDF atau menarik publikasi. File disimpan unik dalam bucket privat ksh-event-rules; hanya file aktif dari event publik (atau draf untuk Admin Utama) dapat diunduh melalui /api/rules. Salinan yang telah diunduh tidak dapat ditarik. Dokumen lama atau unggahan yang gagal dipublikasikan tetap disimpan sebagai objek privat; jika perlu, tinjau penyimpanan secara berkala dan bersihkan dengan prosedur backup serta pemeriksaan metadata aktif. Jangan unggah data pemain/identitas/bukti pembayaran ke tata tertib.
6. Pada iOS/PWA, PDF dapat muncul pada mekanisme unduhan atau buka/simpan sesuai browser. Uji file nyata dari HP dan laptop.

## D. Checklist penerimaan
- [ ] Buka admin laptop dan tautan pengelolaan tim di HP/PWA dengan event uji yang sama. Daftar/edit roster; admin melihat perubahan tanpa refresh manual.
- [ ] Biarkan formulir edit terbuka di perangkat A, ubah team dari perangkat B, pastikan isian A tidak hilang. Simpan A dengan versi lama; pastikan ditolak jika terjadi konflik revisi. Buka ulang data.
- [ ] Ubah status verifikasi/pembayaran dari admin; official melihat perubahan sesuai wewenangnya.
- [ ] Dua perangkat memperbarui skor uji; cek revisi dan hasil akhir.
- [ ] Putus koneksi HP, pulihkan, buka PWA dari background; cek status sinkron dan data terkini.
- [ ] Uji admin upload/ganti/tarik PDF, PDF dari formulir daftar dan edit, dan tidak bisa diakses dari event draf tanpa akses Admin.
- [ ] Uji akun panitia tidak dapat mengunggah/mengganti PDF.
- [ ] Jalankan smoke test cetak nametag dan akses menu panduan di ukuran layar berbeda.
- [ ] Pastikan data lama masih utuh.

## E. Jika indikator hanya Sinkron otomatis · berkala
Tidak selalu error. Pastikan migrasi 0010 berhasil. Jalankan pemeriksaan baca-saja di SQL Editor: `select public.ksh_v21_status();`. Jika broadcast false, Realtime function tidak terdeteksi dan polling dipakai. Jika true namun tidak terhubung, periksa layanan Realtime, pembatasan koneksi/kebijakan kanal publik dan jaringan/perangkat. Dilarang menerbitkan tabel privat atau menaruh secret pada frontend.
