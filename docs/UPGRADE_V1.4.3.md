# V1.4.3 — Perbaikan pendaftaran HP (opsional)

Jika pendaftaran saat ini berjalan normal, **tidak perlu deploy ulang saat event aktif**.
Paket ini adalah kandidat hotfix dari V1.4.2; gunakan setelah event atau uji di
deployment staging terpisah. Tidak ada perubahan SQL, data peserta, aturan event atau
secret. Pembuatan akun petugas langsung dari aplikasi tetap tersedia.

## Perubahan
- Validasi dan pesan error berada di dalam dialog pendaftaran agar tidak tertutup overlay.
- Tombol Kirim menampilkan progres dan dinonaktifkan saat percobaan aktif.
- Bukti pembayaran opsional: foto HEIC, tipe tidak didukung, atau >5 MB dilaporkan dan tidak menggagalkan pendaftaran. Unggah bukti valid melalui detail setelahnya.
- Bila hasil pengiriman tidak pasti, status diperiksa lewat tanda terima privat. Percobaan ulang selama sesi yang sama menggunakan ID dan token yang sama.
- Fallback UUID kriptografis untuk browser yang belum menyediakan randomUUID.
- Perbarui cache PWA.

## Penyebab yang perlu dikonfirmasi
Kegagalan HP yang dilaporkan tidak berhasil direproduksi pada transaksi nyata:
portal dapat dibuka dan pengguna kemudian berhasil mendaftar tim. Tidak ada
pendaftaran palsu ke event aktif. Tes Node mensimulasikan kegagalan
Auth, jaringan dan pemulihan tanda terima, bukan tes iPhone fisik.
Kode KSH-REG-AUTH: periksa Supabase Authentication → Sign In / Providers →
Anonymous Sign-ins. Ini sesi teknis tanpa email, password atau OTP.
KSH-REG-LIMIT: tunggu batas rate limit, jangan menekan Kirim berkali-kali.
KSH-REG-CAPTCHA: periksa konfigurasi CAPTCHA apabila digunakan; jangan
menonaktifkan pengamanan untuk mengatasi kegagalan.
KSH-REG-NET: buka tautan di Safari/Chrome, gunakan jaringan stabil, cek
Pendaftaran di admin sebelum mengulang jika hasil tidak pasti.
Pendaftaran tetap harus memenuhi batas waktu, kuota, roster dan persetujuan.

## Uji dan deploy
1. Cadangkan repository serta database; gunakan database uji untuk pendaftaran simulasi.
2. Ekstrak isi ZIP ke root repository, pertahankan folder functions, src,
   scripts, supabase dan file tersembunyi. Jangan masukkan secret ke GitHub.
3. Tidak perlu menjalankan SQL migrasi lagi jika V1.4 telah terpasang.
4. Cloudflare Pages: build command npm run build, output dist;
   gunakan konfigurasi Supabase yang sudah ada.
5. Uji di staging HP Safari/Chrome: pendaftaran biasa tanpa bukti,
   file yang tidak kompatibel, file valid, dan pesan kesalahan.
6. Setelah uji berhasil, push ke main saat tidak mengganggu event aktif.
   Buka ulang PWA atau browser agar cache diperbarui.
