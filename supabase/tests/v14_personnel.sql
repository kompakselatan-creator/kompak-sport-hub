-- CI only, run after all earlier migrations and V1.2 concurrency tests.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,is_anonymous) values
 ('14000000-0000-4000-8000-000000000001',null,true),
 ('14000000-0000-4000-8000-000000000002',null,true),
 ('14000000-0000-4000-8000-000000000003','v14-panitia@example.invalid',false);
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$begin
 if public.ksh_state()->>'rosterVersion' is distinct from '1.4' or public.ksh_state()->>'schemaVersion' is distinct from '1.2' then raise exception 'V1.4 marker failed';end if;
end$$;
select public.ksh_action('event_save',jsonb_build_object(
 'id','24000000-0000-4000-8000-000000000001','name','CI Futsal V14','category','Putra','sport','futsal','status','open','region','Kapuas Hulu',
 'fee',0,'quota',4,'minPlayers',2,'maxPlayers',8,'maxOutside',3,'bestOf',3,'third',false,'personnelLimits','{"coach":1,"assistant":0,"medical":1}'::jsonb,
 'registrationDeadline',to_char(clock_timestamp() at time zone 'UTC' + interval '1 day','YYYY-MM-DD"T"HH24:MI:SS')||'Z'));
select public.ksh_user_manage('add','{"userId":"14000000-0000-4000-8000-000000000003","name":"CI Panitia V14","role":"panitia","eventId":"24000000-0000-4000-8000-000000000001"}'::jsonb);
select set_config('request.jwt.claim.sub','14000000-0000-4000-8000-000000000001',false);
select public.ksh_action('guest_register',jsonb_build_object(
 'id','34000000-0000-4000-8000-000000000001','eventId','24000000-0000-4000-8000-000000000001','registrationFormat','1.4','team','CI V14 Club','teamOrigin','CI ORIGIN','manager','CI OFFICIAL','contact','+6280000000014','receiptToken',repeat('d',64),'consent',true,
 'personnel','[{"role":"coach","name":"CI SECRET COACH"},{"role":"medical","name":"CI SECRET MEDIC"}]'::jsonb,
 'players','[{"name":"CI V14 A","region":"Kedamin","type":"local","jerseyNumber":10,"position":"kiper"},{"name":"CI V14 B","region":"Luar","type":"outside","jerseyNumber":11,"position":"pivot"}]'::jsonb));
do $$declare r jsonb; res jsonb; receipt jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='34000000-0000-4000-8000-000000000001';
 if r is null or r->>'teamOrigin' is distinct from 'CI ORIGIN' or r->>'registrationFormat' is distinct from '1.4'
 or r->'players'->0->>'jerseyNumber' is distinct from '10'
 or r->'players'->0->>'athleteId' is null or r->'personnel'->1->>'name' is distinct from 'CI SECRET MEDIC'
 or r->>'revision' is distinct from '1' then raise exception 'V1.4 registration metadata or revision not persisted';end if;
 res:=public.ksh_action('guest_register',jsonb_build_object('id','34000000-0000-4000-8000-000000000001','eventId','24000000-0000-4000-8000-000000000001','receiptToken',repeat('d',64)));
 if res->>'repeated' is distinct from 'true' then raise exception 'Idempotent receipt retry failed';end if;
 receipt:=public.ksh_guest_status('34000000-0000-4000-8000-000000000001',repeat('d',64));
 if receipt is null or receipt ? 'personnel' or receipt ? 'players' or receipt ? 'teamOrigin' or receipt::text like '%SECRET%' then raise exception 'Private personnel leaked in receipt';end if;
end$$;
select set_config('request.jwt.claim.sub','14000000-0000-4000-8000-000000000002',false);
do $$declare p jsonb:=jsonb_build_object(
 'id','34000000-0000-4000-8000-000000000002','eventId','24000000-0000-4000-8000-000000000001','registrationFormat','1.4','team','CI V14 Invalid','teamOrigin','CI Other','manager','CI Other','contact','+6280000000015','receiptToken',repeat('e',64),'consent',true,'personnel','[]'::jsonb,
 'players','[{"name":"X","region":"K","type":"local","jerseyNumber":1},{"name":"Y","region":"K","type":"local","jerseyNumber":1}]'::jsonb);
begin
 begin
  perform public.ksh_action('guest_register',p);
  raise exception 'DUPLICATE JERSEY ACCEPTED';
 exception when others then if sqlerrm not ilike '%Nomor punggung tidak boleh ganda%' then raise;end if;end;
 p:=jsonb_set(p,'{players,1,jerseyNumber}','2'::jsonb);
 p:=p||'{"personnel":[{"role":"assistant","name":"Forbidden Assistant"}]}'::jsonb;
 begin
  perform public.ksh_action('guest_register',p);
  raise exception 'DISABLED PERSONNEL ROLE ACCEPTED';
 exception when others then if sqlerrm not ilike '%Jumlah personel melebihi%' then raise;end if;end;
 p:=p||'{"personnel":[]}'::jsonb;
 begin
  perform public.ksh_action('guest_register',p-'registrationFormat');
  raise exception 'MISSING REGISTRATION FORMAT ACCEPTED';
 exception when others then if sqlerrm not ilike '%Muat ulang aplikasi V1.4%' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','14000000-0000-4000-8000-000000000003',false);
do $$declare r jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='34000000-0000-4000-8000-000000000001';
 if r->'personnel'->0->>'name' is distinct from 'CI SECRET COACH' then raise exception 'Assigned panitia cannot access roster';end if;
end$$;
select public.ksh_action('verify','{"id":"34000000-0000-4000-8000-000000000001","value":"approved","note":"CI verified","expectedRevision":1}'::jsonb);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$declare e jsonb;begin
 select value into e from jsonb_array_elements(public.ksh_state()->'events') where value->>'id'='24000000-0000-4000-8000-000000000001';
 begin
  perform public.ksh_action('event_save',e||'{"personnelLimits":{"coach":2,"assistant":0,"medical":1},"expectedRevision":1}'::jsonb);
  raise exception 'LIMIT CHANGE AFTER REGISTRATION ACCEPTED';
 exception when others then if sqlerrm not ilike '%Batas personel terkunci%' then raise;end if;end;
end$$;
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$declare r jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='34000000-0000-4000-8000-000000000001';
 if r is null or r->>'team' is distinct from 'CI V14 Club' or r ? 'personnel' or r ? 'players' or r ? 'teamOrigin' or r::text like '%SECRET%' then raise exception 'Public data redaction failed';end if;
 if public.ksh_guest_status('32000000-0000-4000-8000-000000000001',repeat('a',64))->>'team' is distinct from 'CI Guest 1' then raise exception 'V1.2 receipt lost';end if;
end$$;
reset role;
rollback;
