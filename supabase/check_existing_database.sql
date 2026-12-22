-- READ ONLY. Run in the existing Supabase project SQL Editor.
-- No CREATE, ALTER, DROP, INSERT, UPDATE or migration-history changes.
select
  current_database() as database_name,
  to_regclass('ksh.admins') is not null as admins_exists,
  to_regclass('ksh.events') is not null as events_exists,
  to_regclass('ksh.registrations') is not null as registrations_exists,
  to_regclass('ksh.managed_users') is not null as managed_users_exists,
  to_regclass('ksh.guest_receipts') is not null as guest_receipts_exists,
  to_regprocedure('public.ksh_admin_check()') is not null as admin_check_exists,
  to_regprocedure('public.ksh_user_manage(text,jsonb)') is not null as user_manage_exists,
  to_regprocedure('public.ksh_action(text,jsonb)') is not null as action_exists,
  to_regprocedure('public.ksh_state()') is not null as state_exists,
  to_regprocedure('ksh.v14_roster(jsonb,jsonb)') is not null as roster_v14_exists,
  (coalesce(pg_get_functiondef(to_regprocedure('public.ksh_state()')) like '%rosterVersion%1.4%',false) or coalesce(pg_get_functiondef(to_regprocedure('ksh.v17_state()')) like '%rosterVersion%1.4%',false)) as roster_marker_exists,
  to_regclass('ksh.team_access_keys') is not null as team_access_keys_exists,
  to_regclass('ksh.team_access_grants') is not null as team_access_grants_exists,
  to_regprocedure('public.ksh_team_claim(uuid,text)') is not null as team_claim_exists,
  (coalesce(pg_get_functiondef(to_regprocedure('public.ksh_state()')) like '%teamAccessVersion%1.5%',false) or coalesce(pg_get_functiondef(to_regprocedure('ksh.v17_state()')) like '%teamAccessVersion%1.5%',false)) as team_access_marker_exists,
  to_regclass('ksh.person_assets') is not null as person_assets_exists,
  to_regclass('ksh.team_revision_windows') is not null as team_revision_windows_exists,
  (coalesce(pg_get_functiondef(to_regprocedure('public.ksh_state()')) like '%identityVersion%1.6%',false) or coalesce(pg_get_functiondef(to_regprocedure('ksh.v17_state()')) like '%identityVersion%1.6%',false)) as identity_marker_exists,
  to_regclass('ksh.refunds') is not null as refunds_exists,
  to_regprocedure('public.ksh_public_pulse()') is not null as public_pulse_exists,
  (coalesce(pg_get_functiondef(to_regprocedure('public.ksh_state()')) like '%lifecycleVersion%1.7%',false) or coalesce(pg_get_functiondef(to_regprocedure('ksh.v17_state()')) like '%lifecycleVersion%1.7%',false)) as lifecycle_marker_exists,
  to_regclass('ksh.v20_match') is not null as matchday_table_exists,
  to_regprocedure('public.ksh_v20_action(text,jsonb)') is not null as matchday_action_exists,
  coalesce(pg_get_functiondef(to_regprocedure('public.ksh_state()')) like '%matchdayVersion%2.0%',false) as matchday_marker_exists,
  to_regprocedure('public.ksh_v20_media_public(text)') is not null as media_proxy_rpc_exists,
  to_regclass('supabase_migrations.schema_migrations') is not null as history_table_exists,
  (select count(*) from information_schema.tables where table_schema='ksh' and table_type='BASE TABLE') as ksh_table_count;
-- If history_table_exists is true, inspect separately:
-- SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;
-- This diagnostic is not a proof that all old migrations match production.
