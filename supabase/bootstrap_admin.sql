-- Jalankan setelah migrasi dan setelah akun admin dibuat di Supabase Authentication.
-- Ganti UUID placeholder dengan UUID pengguna yang sebenarnya. Jangan berikan peran admin kepada peserta.
insert into ksh.admins(user_id) values ('00000000-0000-0000-0000-000000000000'::uuid)
on conflict do nothing;
