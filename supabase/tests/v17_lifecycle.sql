-- CI / disposable database only, after the V1.7 migration. No production credentials.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,is_anonymous) values('17000000-0000-4000-8000-000000000001',null,true);
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_action('event_save',jsonb_build_object(
 'id','27000000-0000-4000-8000-000000000001','name','CI Lifecycle','category','Putra','sport','futsal','status','open','region','Kedamin',
 'fee',300000,'quota',64,'minPlayers',1,'maxPlayers',14,'maxOutside',3,'bestOf',3,'third',false,
 'paymentInstructions','Simulasi CI','personnelLimits','{"coach":1,"assistant":1,"medical":1}'::jsonb,
 'registrationDeadline',clock_timestamp()+interval '1 day','revisionDeadline',clock_timestamp()+interval '2 day'));
select set_config('request.jwt.claim.sub','17000000-0000-4000-8000-000000000001',false);
select public.ksh_action('guest_register','{"id":"37000000-0000-4000-8000-000000000001","eventId":"27000000-0000-4000-8000-000000000001","team":"CI Lifecycle Team","teamOrigin":"Kedamin","manager":"Official CI","contact":"+6281234567817","registrationFormat":"1.4","consent":true,"receiptToken":"1717171717171717171717171717171717171717171717171717171717171717","personnel":[],"players":[{"name":"CI lifecycle player","region":"Kedamin","type":"local","jerseyNumber":1}]}'::jsonb);
-- Guest cannot cancel event.
do $$begin
 begin perform public.ksh_action('event_lifecycle','{"id":"27000000-0000-4000-8000-000000000001","mode":"cancel","note":"Invalid guest","expectedRevision":1}');
 raise exception 'guest lifecycle allowed';exception when others then if sqlerrm='guest lifecycle allowed' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_action('payment','{"id":"37000000-0000-4000-8000-000000000001","value":"paid","expectedRevision":1}');
select public.ksh_action('event_lifecycle','{"id":"27000000-0000-4000-8000-000000000001","mode":"postpone","note":"Ditunda sementara","expectedRevision":1,"keepRegistrationOpen":false}');
do $$declare e jsonb; r jsonb; begin
 select value into e from jsonb_array_elements(public.ksh_state()->'events') where value->>'id'='27000000-0000-4000-8000-000000000001';
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='37000000-0000-4000-8000-000000000001';
 if e->>'status'<>'postponed' or r->>'payment'<>'paid' then raise exception 'postpone altered registration';end if;
 begin perform public.ksh_action('registration_update',r||jsonb_build_object('consent',true,'expectedRevision',r->'revision'));
  raise exception 'paused roster accepted';exception when others then if sqlerrm='paused roster accepted' then raise;end if;end;
 begin perform public.ksh_action('event_lifecycle',e||'{"mode":"resume","note":"Invalid stale","expectedRevision":1,"resumeStatus":"closed","start":"2031-01-01","end":"2031-01-02"}');
  raise exception 'stale event accepted';exception when others then if sqlerrm='stale event accepted' then raise;end if;end;
 perform public.ksh_action('event_lifecycle',e||jsonb_build_object('mode','resume','note','Jadwal baru','expectedRevision',e->'revision','resumeStatus','closed','start','2031-01-01','end','2031-01-02'));
end$$;
select public.ksh_action('event_lifecycle',jsonb_build_object('id','27000000-0000-4000-8000-000000000001','mode','postpone','note','Daftar tetap buka','expectedRevision',3,'keepRegistrationOpen',true,'registrationDeadline',clock_timestamp()+interval '1 day','revisionDeadline',clock_timestamp()+interval '2 day'));
do $$declare e jsonb;begin
 select value into e from jsonb_array_elements(public.ksh_state()->'events') where value->>'id'='27000000-0000-4000-8000-000000000001';
 if e->>'status'<>'open' or e->>'lifecyclePhase'<>'postponed' then raise exception 'keep-open lifecycle invalid';end if;
end$$;
select public.ksh_action('event_lifecycle','{"id":"27000000-0000-4000-8000-000000000001","mode":"cancel","note":"Event dibatalkan","expectedRevision":4}');
do $$declare p jsonb; s jsonb;begin
 p:=jsonb_build_object('id','37000000-0000-4000-8000-000000000001','refundId','47000000-0000-4000-8000-000000000001','amount',100000,'date',(clock_timestamp() at time zone 'Asia/Pontianak')::date,'reference','CI REF','note','Pengembalian sebagian');
 perform public.ksh_action('refund_add',p);
 perform public.ksh_action('refund_add',p);
 s:=public.ksh_state();
 if jsonb_array_length(s->'refunds')<>1 then raise exception 'Duplicate refund';end if;
 begin perform public.ksh_action('refund_add',p||'{"refundId":"47000000-0000-4000-8000-000000000002","reference":"CI REF2","amount":200001}');raise exception 'Over-refund accepted';exception when others then if sqlerrm='Over-refund accepted' then raise;end if;end;
 if (select (value->>'refundAmount')::bigint from jsonb_array_elements(s->'registrations') where value->>'id'='37000000-0000-4000-8000-000000000001')<>100000 then raise exception 'Missing refund amount';end if;
end$$;
select public.ksh_action('event_lifecycle','{"id":"27000000-0000-4000-8000-000000000001","mode":"archive","note":"Simpan arsip","expectedRevision":5}');
select public.ksh_action('event_lifecycle','{"id":"27000000-0000-4000-8000-000000000001","mode":"unarchive","note":"Keluar dari arsip","expectedRevision":6}');
select public.ksh_action('refund_void','{"id":"47000000-0000-4000-8000-000000000001","note":"Koreksi pencatatan"}');
select public.ksh_action('event_save','{"id":"27000000-0000-4000-8000-000000000002","name":"CI Empty Draft","sport":"futsal","category":"Putra","status":"draft","region":"Kedamin","fee":0,"quota":4,"minPlayers":1,"maxPlayers":14,"maxOutside":3,"bestOf":3,"third":false}');
select public.ksh_action('event_lifecycle','{"id":"27000000-0000-4000-8000-000000000002","mode":"delete","note":"Draf tidak digunakan","expectedRevision":1}');
reset role;
do $$begin
 if exists(select 1 from ksh.events where id='27000000-0000-4000-8000-000000000002') or not exists(select 1 from ksh.audit where action='event_deleted' and details->>'deletedEventId'='27000000-0000-4000-8000-000000000002') then raise exception 'Draft deletion / audit failed';end if;
 if has_table_privilege('anon','ksh.refunds','select') or has_table_privilege('authenticated','ksh.refunds','select') then raise exception 'Refund table exposed';end if;
 if (select count(*) from ksh.registrations where event_id='27000000-0000-4000-8000-000000000001')<>1 then raise exception 'Registration lost';end if;
end$$;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$declare j jsonb;begin
 j:=public.ksh_state();
 if jsonb_array_length(j->'refunds')<>0 or j::text like '%CI REF%' then raise exception 'Private refund leaked';end if;
 if length(public.ksh_public_pulse()->>'digest')<>32 then raise exception 'Invalid public digest';end if;
 if public.ksh_guest_status('37000000-0000-4000-8000-000000000001','1717171717171717171717171717171717171717171717171717171717171717')->>'eventStatus'<>'cancelled' then raise exception 'Receipt missing cancelled status';end if;
end$$;
reset role;
rollback;
