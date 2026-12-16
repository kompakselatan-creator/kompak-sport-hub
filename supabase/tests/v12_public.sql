-- CI ONLY after RC1 and V1.1 tests, then V1.2 migration.
\set ON_ERROR_STOP on
insert into auth.users(id,email,is_anonymous) values
 ('12000000-0000-4000-8000-000000000001',null,true),
 ('12000000-0000-4000-8000-000000000002',null,true),
 ('12000000-0000-4000-8000-000000000003',null,true),
 ('12000000-0000-4000-8000-000000000004','ci-staff@example.invalid',false);
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
-- Event deadline relative to CI test, not current real calendar date.
select public.ksh_action('event_save',jsonb_build_object(
 'id','22000000-0000-4000-8000-000000000001','name','CI Public','category','Putra','sport','futsal','status','open','region','Kapuas Hulu',
 'fee',0,'quota',2,'minPlayers',2,'maxPlayers',8,'maxOutside',3,'bestOf',3,'third',false,
 'registrationDeadline',to_char(clock_timestamp() at time zone 'UTC' + interval '1 day','YYYY-MM-DD"T"HH24:MI:SS')||'Z'));
select public.ksh_action('event_save',jsonb_build_object(
 'id','22000000-0000-4000-8000-000000000002','name','CI Closed','category','Putra','sport','futsal','status','draft','region','Kapuas Hulu',
 'fee',0,'quota',2,'minPlayers',2,'maxPlayers',8,'maxOutside',3,'bestOf',3,'third',false,'registrationDeadline','2020-01-01T01:00:00Z'));
select public.ksh_user_manage('add','{"userId":"12000000-0000-4000-8000-000000000004","name":"CI Operator","role":"operator","eventId":"22000000-0000-4000-8000-000000000001"}'::jsonb);
do $$begin
 if not public.ksh_admin_check() or public.ksh_state()->>'schemaVersion' is distinct from '1.2' then raise exception 'admin or version broken';end if;
 if jsonb_array_length(public.ksh_state()->'managedUsers')<>1 then raise exception 'account list missing';end if;
 begin
  perform public.ksh_action('event_save',(select value from jsonb_array_elements(public.ksh_state()->'events') where value->>'id'='22000000-0000-4000-8000-000000000001')||'{"expectedRevision":0}'::jsonb);
  raise exception 'STALE EDIT ACCEPTED';
 exception when others then if sqlerrm not ilike '%diubah perangkat lain%' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',false);
do $$begin
 if public.ksh_state()->>'guest' is distinct from 'true' or public.ksh_state() ? 'managedUsers' then raise exception 'guest scope wrong';end if;
 if public.ksh_admin_check() then raise exception 'guest admin accepted';end if;
end$$;
select public.ksh_action('guest_register','{"id":"32000000-0000-4000-8000-000000000001","eventId":"22000000-0000-4000-8000-000000000001","team":"CI Guest 1","manager":"PRIVATE","contact":"+6280000000001","receiptToken":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","players":[{"name":"P1","region":"Kedamin","type":"local"},{"name":"P2","region":"Kedamin","type":"local"}],"consent":true}'::jsonb);
do $$declare receipt jsonb; res jsonb;begin
 res:=public.ksh_action('guest_register','{"id":"32000000-0000-4000-8000-000000000001","eventId":"22000000-0000-4000-8000-000000000001","receiptToken":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'::jsonb);
 if res->>'repeated' is distinct from 'true' then raise exception 'retry failed';end if;
 receipt:=public.ksh_guest_status('32000000-0000-4000-8000-000000000001',repeat('a',64));
 if receipt->>'team' is distinct from 'CI Guest 1' or receipt::text like '%PRIVATE%' or receipt::text like '%6280000000001%' or receipt ? 'players' then raise exception 'receipt wrong or leaks private data';end if;
 if public.ksh_guest_status('32000000-0000-4000-8000-000000000001',repeat('b',64)) is not null then raise exception 'receipt token bypass';end if;
 begin
  perform public.ksh_action('guest_register','{"id":"32000000-0000-4000-8000-000000000009","eventId":"22000000-0000-4000-8000-000000000002","receiptToken":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}'::jsonb);
  raise exception 'CLOSED EVENT ACCEPTED';
 exception when others then if sqlerrm not ilike '%Pendaftaran sudah ditutup%' then raise;end if;end;
end$$;
reset role;
-- Simulate elapsed deadline without requiring time travel.
update ksh.events set data=data||jsonb_build_object('status','open','registrationDeadline','2020-01-01T01:00:00Z') where id='22000000-0000-4000-8000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',false);
do $$begin
 if not exists(select 1 from jsonb_array_elements(public.ksh_state()->'events') e where e->>'id'='22000000-0000-4000-8000-000000000002' and e->>'status'='closed') then raise exception 'expired event not closed in public state';end if;
 begin
  perform public.ksh_action('guest_register','{"id":"32000000-0000-4000-8000-000000000009","eventId":"22000000-0000-4000-8000-000000000002","receiptToken":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}'::jsonb);
  raise exception 'EXPIRED EVENT ACCEPTED';
 exception when others then if sqlerrm not ilike '%Pendaftaran sudah ditutup%' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_user_manage('disable','{"userId":"12000000-0000-4000-8000-000000000004"}');
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000004',false);
do $$begin
 begin perform public.ksh_state();raise exception 'DISABLED ACCOUNT ACCEPTED';
 exception when others then if sqlerrm not ilike '%nonaktif%' then raise;end if;end;
 if public.ksh_document_access('32000000-0000-4000-8000-000000000001/payment/40000000-0000-4000-8000-000000000001.pdf',false) then raise exception 'disabled storage access';end if;
end$$;
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$begin
 if public.ksh_state() ? 'managedUsers' or public.ksh_state()::text like '%6280000000001%' then raise exception 'private data exposed';end if;
 if public.ksh_guest_status('32000000-0000-4000-8000-000000000001',repeat('a',64))->>'team' is distinct from 'CI Guest 1' then raise exception 'tracking anonymous failed';end if;
end$$;
reset role;
