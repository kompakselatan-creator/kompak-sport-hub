# Upgrade V1.6 — Digital Player Identity (dari V1.5)

## Pasang tanpa reset
1. Backup database, bucket Storage dan repo; hindari jam pendaftaran sibuk. Gunakan project/database dan deployment staging terpisah.
2. Supabase → SQL Editor → New Query: jalankan **hanya** `supabase/migrations/202612210007_v16_player_identity.sql`. Jika V1.5 belum terpasang, pasang migrasi sesuai versi terlebih dahulu. Jangan mengulang 0001–0006 pada database V1.5.
3. Periksa `supabase/check_existing_database.sql`: person_assets_exists, team_revision_windows_exists, identity_marker_exists harus true. Bucket ksh-person-assets harus Private. Tabel lama dan foto generik/bukti pembayaran tidak dihapus.
4. Ekstrak seluruh ZIP pada root repo, commit/push branch staging; Cloudflare Pages build `npm run build`, output `dist`, root kosong. Variabel Production yang ada tidak berubah. Jangan unggah .env berisi kredensial.
5. Uji, baru push main. /api/users menunjukkan 1.6.0. Buka ulang browser/PWA jika masih menampilkan versi lama. SQL dijalankan manual; jangan replay migrasi melalui integrasi GitHub Supabase.

## Jadwal revisi (Admin Utama)
- Event futsal → Edit event. Batas pendaftaran (WIB) menentukan kapan tim baru tidak dapat mendaftar. Batas revisi pemain (WIB) menentukan kapan pengubahan roster dan foto/dokumen personel berhenti.
- Jika batas revisi kosong, perilaku lama: revisi mengikuti pendaftaran yang terbuka. Bila diisi, pendaftaran baru boleh ditutup tetapi revisi tetap bisa berlangsung. Saat pendaftaran dibuka batas revisi tidak boleh lebih awal dari batas daftar.
- Pendaftaran atau Tim & atlet → Detail → Revisi khusus. Isi batas waktu dan alasan (5–500 karakter). Hanya tim itu mendapat jendela tambahan; tidak membuka pendaftaran baru. Tim yang sudah disetujui kembali Menunggu; pembayaran tidak berubah. Admin memverifikasi ulang. Kosongkan tanggal dan isi alasan untuk mencabut pengecualian; jadwal revisi umum tetap berlaku.
- Drawing tidak dapat berjalan ketika jadwal revisi umum masih aktif atau tim belum disetujui memiliki jendela khusus yang aktif. Untuk menutup jadwal umum secara eksplisit, isi tanggal revisi yang sudah berlalu saat status event ditutup. Setelah drawing, roster/identitas terkunci. Jangan mengubah regulasi atau mengulang drawing.

## Official: edit dan foto
1. Gunakan tautan pengelolaan privat V1.5; tidak perlu akun baru atau OTP. Tim lama tetap dapat memakai link lama bila aktif.
2. Pilih menu Tim & atlet, pilih event dari dropdown, klik Edit pemain di kartu nama pemain. Form roster lengkap terbuka dan fokus diarahkan ke pemain. Atau Pendaftaran → Edit tim.
3. Foto dan dokumen opsional tersedia pada formulir nama pemain, official, pelatih/asisten, medis. Pilih dari galeri/kamera perangkat. Simpan data roster terlebih dahulu, lalu aplikasi mencoba mengunggah file yang dipilih. Bila file gagal, data pendaftaran tetap tersimpan; buka Tim & atlet → Foto / dokumen untuk unggah ulang. Foto/dokumen yang kosong tidak mengganti yang lama.
4. Foto yang dapat didekode browser dikompresi JPEG (maksimum sisi 900 px, kualitas 0,82; maksimum sumber 25 MB). Jika HEIC/HEIF tidak dapat dibaca perangkat/browser, pilih JPG/PNG atau gunakan pengaturan kamera kompatibel. Dokumen identitas menerima PDF/JPG/PNG/WebP, maks. 5 MB. Bukti pembayaran tetap mendukung format V1.4.4 termasuk HEIC/HEIF/PDF, maks. 5 MB. Tidak ada pemindaian antivirus khusus.
5. Foto dan dokumen yang sudah tersimpan ditandai di kartu pemain dan detail pendaftaran. Satu foto aktif dan satu dokumen identitas aktif per personel dalam tiap registrasi. Mengganti file membuat versi aktif baru. Foto pemain mengikuti athleteId pada roster; perubahan nama/domisili yang membentuk identitas baru memerlukan foto/dokumen yang sesuai. Foto pendamping terikat pada nama dan peran.
6. DSP → Dengan foto / Tanpa foto → Cetak / simpan PDF. ID Card tersedia jika tim disetujui dan lunas, menggunakan foto yang sudah tersimpan. Jika foto lama belum ada, kartu tetap dapat dicetak. Roster lama tanpa metadata baru wajib melengkapi asal, nomor punggung unik dan informasi wajib saat diedit.
7. Jika tombol tidak aktif, lihat alasan penguncian. Minta Admin Utama mengatur revisi khusus jika perlu. Setelah ditutup/drawing, perubahan akan ditolak server.

## Pengelolaan privasi, penyimpanan dan konflik
- V1.6 menambah dua tabel RLS privat dan bucket `ksh-person-assets`. Tidak ada kredensial service role di frontend. Foto dimuat dengan sesi Auth pengguna dan URL blob lokal; tidak ada URL publik. Panitia dapat memeriksa identitas event penugasan, owner/grant tim mengakses sendiri, operator/publik tidak diberikan akses identitas.
- Roster, foto/dokumen dan jadwal revisi khusus menggunakan revision. Pengunggahan Storage dan attachment database dua tahap; bila deadline lewat, jaringan gagal atau revisi konflik, file bisa belum terlampir. Periksa detail dahulu sebelum mengunggah ulang. Maksimum 20 objek per jenis per personel untuk mencegah penyalahgunaan. Objek lama/tidak terlampir tidak tersedia melalui aplikasi; raw Storage tetap menyimpannya untuk kebutuhan pemeliharaan oleh Admin database. Bersihkan hanya objek yang dipastikan tidak aktif, bersama kebijakan retensi, melalui Supabase Storage (jangan hapus objek aktif, jangan langsung menghapus row storage.objects).
- Foto/dokumen per event tidak disalin otomatis ke event baru, untuk menghindari foto pemain pengganti atau penggunaan data tanpa tujuan yang sesuai. Template daftar tim dan personel V1.5 tetap tersedia.
- Jangan berbagi tautan pengelolaan atau foto/dokumen di grup publik. Minta izin penggunaan foto/dokumen sebelum unggah. Berhati-hati pada data pemain pelajar; jangan meminta informasi sensitif yang tidak relevan. Cetakan dan file yang sudah diunduh tidak bisa ditarik kembali melalui pencabutan link.
- Admin main jangan menghapus akun anonim massal karena data registrasi terkait pengguna. Jangan melakukan reset database.

## Checklist staging
- Tim baru daftar tanpa login, dengan foto/dokumen beberapa pemain dan pendamping; cek setelah upload selesai.
- Tim lama dapat membuka tautan lama tanpa daftar ulang; edit nama lewat Tim & atlet; cek foto pemain yang diganti tidak lagi terhubung.
- Tutup pendaftaran (batas daftar lewat), atur revisi umum yang masih aktif. Daftar baru ditolak, edit roster lama diizinkan. Tutup revisi umum; edit ditolak. Beri revisi khusus satu tim: tim lain tetap terkunci; ubah pemain, verifikasi ulang. Pastikan status bayar tidak berubah.
- Dua perangkat dengan revisi sama: update kedua ditolak. File yang gagal tidak mengganti data yang sudah benar. Tautan tim lain dan pengunjung tidak bisa lihat/upload foto/dokumen.
- Coba foto JPG/PNG, HEIC bila browser dapat membacanya, dokumen PDF, bukti pembayaran HEIC dari iPhone. Cetak DSP dengan/tanpa foto dan ID Card setelah tim resmi.
- Cek drawing setelah jadwal revisi ditutup; setelah drawing perubahan ditolak.
- Cek fitur sebelumnya: manajemen pengguna, PWA, skor, keuangan, laporan.

## Pengujian
50 tes Node lulus. Build simulasi demo dan cloud diverifikasi. Tes SQL PostgreSQL disertakan sebagai `supabase/tests/v16_player_identity.sql` dan workflow CI. Uji database asli dan E2E Chromium lengkap belum dilakukan; browser lokal tidak memiliki executable Chromium yang berfungsi. Pengujian fisik iPhone belum dilakukan. Jangan langsung menjalankan perubahan produksi sebelum backup dan uji staging.
