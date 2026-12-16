# KOMPAK Sport Hub — V1.1

Aplikasi turnamen futsal dan bola voli Komunitas Pemuda Kedamin, sistem gugur langsung, biaya pendaftaran dengan verifikasi manual, batas pemain luar daerah, role Admin Utama, Panitia, Operator, Official dan publik. Supabase PostgreSQL + Auth + Storage, GitHub, Cloudflare Pages.

## Upgrade RC1 yang sudah online

**Baca [docs/UPGRADE_V1.1.md](docs/UPGRADE_V1.1.md) sebelum memasang.** Backup, konfigurasi OTP WhatsApp (Twilio/Twilio Verify), uji staging, jalankan hanya migrasi V1.1, lalu upload/deploy. Jangan mengulang SQL awal, membuat database baru, atau memasukkan kunci rahasia di Github.

Versi ini menambahkan PWA (installable pada perangkat/browser yang mendukung), link pendaftaran khusus event, QR Code lokal, OTP WhatsApp melalui Supabase Phone Auth, penautan nomor ke akun official email lama, dan panduan aplikasi. Pengunjung tetap dapat melihat event dan skor tanpa login. Admin dan petugas tetap dapat login dengan email/password. Verifikasi nomor bukan verifikasi identitas kependudukan. Offline hanya halaman aman; operasi data harus online.

## Lokal dan build

Node 20+.
```sh
npm ci
npm test
npm run dev
npm run build:demo
```
Mode demo menggunakan data fiktif lokal, tidak mengirim OTP WhatsApp. Jangan input data asli pada demo.

Produksi Cloudflare Pages (Git):
- Build command: `npm run build`
- Output: `dist`
- Root: kosong jika package.json di root
- Variables: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, opsional `KSH_TURNSTILE_SITE_KEY`.

## Dokumen

- [Panduan upgrade V1.1](docs/UPGRADE_V1.1.md)
- [Uji integrasi awal](docs/UJI_INTEGRASI.md)
- [Referensi panduan RC1](docs/README_RC1_REFERENSI.md)
- QR encoder vendored `src/vendor/QR-LICENSE.txt`.

Status: pengujian lokal dan build lulus; belum diuji terhadap layanan Supabase/Twilio nyata, PostgreSQL nyata atau perangkat fisik. Uji staging dahulu.
