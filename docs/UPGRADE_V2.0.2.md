# Upgrade V2.0.2 — Digital SOP & Operational Manual

## Ruang lingkup
Panduan Aplikasi kini terdiri dari: panduan penggunaan dan FAQ sesuai peran, 16 SOP turnamen, 5 profil tugas dan 18 baris matriks kewenangan, 10 checklist, 7 prosedur pemeliharaan serta 3 format register. Admin dapat memilih panduan peran lain tanpa mengubah hak akses. Portal publik hanya menampilkan peran pengunjung/official. Setiap bagian bisa dicari dan dicetak; cetak mengikuti bagian, peran dan pencarian yang sedang tampil. Pedoman lengkap seluruh peran tersedia dalam Markdown. SOP adalah rancangan referensi untuk dikaji dan ditetapkan pengurus, bukan aturan baru yang otomatis diterapkan.
Checklist adalah centang sementara per akun, peran, event dan checklist dalam memori tab. Refresh, menutup tab atau logout menghilangkan centang. Tidak disinkronkan ke perangkat lain, tidak mengubah status event, dan tidak menjadi bukti persetujuan. Pilih checklist yang sesuai, centang manual, cetak/simpan PDF, lalu lengkapi bukti dan pengesahan. Format register tersedia sebagai referensi, tidak ada modul penyimpanan register baru.
Panduan tertulis lengkap: docs/PEDOMAN_OPERASIONAL_V2.0.2.md. Ubah konten di src/help-center.js dan src/operational-manual.js; jalankan npm run manual:export untuk membuat ulang file pedoman. Tidak menyertakan video baru.

## Instalasi dari V2.0.0 atau V2.0.1
1. Cadangkan repository, database, dan Storage. Uji paket ini di staging dengan data fiktif.
2. Ekstrak ZIP; salin semua isi ke root repository kompak-sport-hub lama, sertakan direktori src, functions, scripts, docs, supabase, tests dan .github. Pastikan file baru src/operational-manual.js ikut terunggah. Jangan menghapus .env produksi atau konfigurasi rahasia yang ada di Cloudflare.
3. Commit satu kali ke main. Cloudflare Pages tetap: Build command npm run build; Build output dist; Root directory default.
4. Pertahankan SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, dan secret server-only SUPABASE_SERVICE_ROLE_KEY atau SUPABASE_SECRET_KEY sesuai konfigurasi yang sudah bekerja. Jangan memasukkan secret ke browser atau GitHub.
5. Tidak diperlukan SQL baru; file supabase identik dengan V2.0.1. Jangan menjalankan ulang migrasi 0001–0009 jika sudah terpasang. Jika basis lama sebelum V2.0, ikuti jalur migrasi yang sesuai dahulu.
6. Periksa deployment berhasil, panel dan /api/users menunjukkan 2.0.2. Refresh PWA bila masih tampil versi lama.
7. Uji panduan admin, panitia, operator, official, portal. Uji pencarian, SOP, matriks, checklist per event, reset, cetak/PDF serta pemeliharaan. Periksa checklist tidak mengubah data peserta atau event. Periksa pendaftaran, tautan privat, pengelolaan petugas, Match Center dan ID Card lama tetap berfungsi.
8. Pengurus meninjau dan menetapkan SOP, regulasi dan pembagian tugas sebelum digunakan sebagai pedoman resmi.

## Pemeliharaan
Backup database dan Storage secara terpisah sesuai fasilitas layanan. Uji cadangan dan perubahan di staging yang terisolasi. Rollback source ke versi yang kompatibel bila diperlukan; jangan memulihkan data produksi tanpa persetujuan dan rekonsiliasi.
