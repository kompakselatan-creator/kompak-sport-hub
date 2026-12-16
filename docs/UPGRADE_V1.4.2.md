# V1.4.2 — Hotfix kompatibilitas Cloudflare Pages

## Penyebab dan perubahan
V1.4.1 memakai fetch redirect:"error" pada semua permintaan dari Pages Function ke Supabase. Cloudflare mengaktifkan mode tersebut secara default hanya pada compatibility date 2026-12-22 dan sesudahnya; tanggal sebelumnya memerlukan flag fetch_redirect_error. Lihat https://developers.cloudflare.com/changelog/post/2026-11-28-fetch-redirect-error/ . Pada runtime lama, panggilan fetch bisa melempar TypeError sebelum menghubungi Supabase. Pesan generik versi lama menutupi tahap kegagalan.

V1.4.2 memakai redirect:"manual" (mode yang didukung sebelumnya) dan menolak respons 3xx atau status 0 tanpa mengikuti Location. Token Admin, service/secret key dan password tidak diteruskan ke origin lain. Kesalahan jaringan, redirect, dan respons JSON diberi kode tahap KSH-ADMIN_CHECK, KSH-STATE, KSH-AUTH_CHECK, KSH-AUTH_LOOKUP, KSH-AUTH_CREATE, atau KSH-USER_SAVE. Tidak mengirim raw exception, header, password atau secret ke browser. Simulasi runtime lama berhasil mereproduksi HTTP 502 versi 1.4.1 dan HTTP 200 versi 1.4.2.

## Cara update
1. Tidak perlu menjalankan SQL, mengubah tabel, atau mengubah compatibility date/flags. Jika V1.4 sudah terpasang, database tetap sama. Simpan backup/commit.
2. Ekstrak seluruh isi paket ke root repository GitHub main (termasuk functions/_shared, src, scripts, package*.json dan dotfiles). Jangan upload ZIP itu sendiri.
3. Cloudflare Pages tetap branch main, build command npm run build, output dist, root kosong. Pertahankan SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY sebagai Text, SUPABASE_SERVICE_ROLE_KEY sebagai Secret pada Production. Jangan masukkan service role key ke GitHub. Deploy ulang.
4. Buka https://kompak-sport-hub.pages.dev/api/users. JSON harus menunjukkan version 1.4.2. Muat ulang aplikasi online; versi di panel V1.4.2.
5. Admin Utama → Manajemen pengguna → Periksa server. Jika siap, Buat akun petugas (Panitia/Operator) dengan email aktif, password awal minimal 12, event opsional. Akun baru langsung aktif tanpa konfirmasi email.
6. Jika akun Auth sempat terbentuk tetapi penugasan belum tersimpan, muat ulang daftar dahulu; gunakan Hubungkan akun lama melalui email yang sama jika belum terlihat. Petugas login dari jendela privat.

## Jika masih gagal
Kirim screenshot pesan kode KSH-... (jangan sertakan secret, password atau token). ADMIN_CHECK artinya verifikasi admin belum berhasil; STATE berarti pembacaan database gagal; AUTH_CHECK berarti pemeriksaan secret/Auth; AUTH_CREATE berarti hasil pembuatan akun harus diperiksa sebelum mencoba lagi; USER_SAVE terkait penugasan. REDIRECT berarti pengalihan diblokir; NETWORK berarti panggilan fetch gagal; RESPONSE berarti JSON tidak valid. Jika muncul pesan secret belum terbaca atau ditolak, periksa Cloudflare Production dan project yang sama.

32 tes Node lulus, termasuk simulasi runtime Cloudflare lama, keamanan redirect, dan kode diagnosis. Build demo dan cloud simulasi lulus. Belum diuji pada project Supabase/Cloudflare nyata. Tidak ada migrasi SQL baru. Masalah riwayat migrasi dari V1.4.1 tetap mengikuti pedoman manual sebelumnya.
