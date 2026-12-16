-- CI only. Run after RC1 smoke and V1.1 migration. No real phone numbers.
\set ON_ERROR_STOP on
insert into auth.users(id,phone,phone_confirmed_at) values
 ('11000000-0000-4000-8000-000000000001','6280000000001',now()),
 ('11000000-0000-4000-8000-000000000002','6280000000002',null);
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_action('event_save','{"id":"21000000-0000-4000-8000-000000000001","name":"V1.1 test","category":"Putra","sport":"futsal","status":"open","region":"Kapuas Hulu","fee":0,"quota":8,"minPlayers":2,"maxPlayers":8,"maxOutside":3,"bestOf":3,"third":false}'::jsonb);
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000002',false);
do $$
begin
 if public.ksh_state()->>'verifiedPhone' is not null then raise exception 'unconfirmed phone leaked';end if;
 begin
  perform public.ksh_action('register','{"id":"31000000-0000-4000-8000-000000000002","eventId":"21000000-0000-4000-8000-000000000001","team":"Unverified","manager":"Unverified","contact":"+6281234567890","consent":true,"players":[{"name":"A","region":"Kedamin","type":"local"},{"name":"B","region":"Kedamin","type":"local"}]}'::jsonb);
  raise exception 'UNVERIFIED REGISTRATION ACCEPTED';
 exception when others then if sqlerrm not ilike '%Verifikasi nomor WhatsApp%' then raise; end if;
 end;
 -- Old RPC direct path must not remain accessible.
 begin
  perform ksh.action_v10('register','{}'::jsonb);
  raise exception 'OLD RPC ACCESSIBLE';
 exception when insufficient_privilege then null;
 end;
end$$;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000001',false);
select public.ksh_action('register','{"id":"31000000-0000-4000-8000-000000000001","eventId":"21000000-0000-4000-8000-000000000001","team":"Verified","manager":"CI Manager","contact":"SPOOFED","officialPhoneVerified":false,"consent":true,"players":[{"name":"C","region":"Kedamin","type":"local"},{"name":"D","region":"Kedamin","type":"local"}]}'::jsonb);
do $$
declare j jsonb:=public.ksh_state();r jsonb;
begin
 if j->>'schemaVersion' is distinct from '1.1' or j->>'verifiedPhone' is distinct from '+6280000000001' then raise exception 'trusted account phone not returned';end if;
 select value into r from jsonb_array_elements(j->'registrations') where value->>'id'='31000000-0000-4000-8000-000000000001';
 if r is null or r->>'contact' is distinct from '+6280000000001' or r->>'officialPhoneVerified' is distinct from 'true' or r->>'officialPhoneVerifiedAt' is null then raise exception 'phone spoof not blocked';end if;
end$$;
-- Confirmed legacy account registration history still exists.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
do $$begin if not exists(select 1 from jsonb_array_elements(public.ksh_state()->'registrations') r where r->>'id'='30000000-0000-4000-8000-000000000001' and r->>'owner'='10000000-0000-4000-8000-000000000002') then raise exception 'legacy registration missing';end if;end$$;
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$declare j jsonb:=public.ksh_state();begin
 if j->>'verifiedPhone' is not null or j::text like '%6280000000001%' then raise exception 'private verified phone leaked to anon';end if;
end$$;
reset role;
