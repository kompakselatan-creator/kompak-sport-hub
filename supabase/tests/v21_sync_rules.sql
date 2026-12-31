-- Disposable CI database only. Do NOT run this test in production.
\set ON_ERROR_STOP on
begin;
create schema realtime;
create table realtime.ksh_test_signals(payload jsonb,event text,topic text,private boolean);
create function realtime.send(payload jsonb,event text,topic text,private boolean) returns void
language sql as $$insert into realtime.ksh_test_signals values($1,$2,$3,$4)$$;
-- Direct setup by test owner, not a production operation.
insert into ksh.events(id,data) values('22000000-0000-4000-8000-000000000010','{"id":"22000000-0000-4000-8000-000000000010","name":"CI rules fixture","sport":"futsal","status":"draft"}');
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$begin
 if not public.ksh_admin_check() then raise exception 'missing CI admin';end if;
 if not (public.ksh_v21_status()->>'broadcast')::boolean then raise exception 'broadcast readiness missing';end if;
 if not public.ksh_v21_rules_upload_allowed('22000000-0000-4000-8000-000000000010/22000000-0000-4000-8000-000000000011.pdf') then raise exception 'admin upload denied';end if;
 if public.ksh_v21_rules_upload_allowed('22000000-0000-4000-8000-000000000010/../foo.pdf') then raise exception 'unsafe path accepted';end if;
end$$;
insert into storage.objects(bucket_id,name) values('ksh-event-rules','22000000-0000-4000-8000-000000000010/22000000-0000-4000-8000-000000000011.pdf');
select public.ksh_v21_rules_save('22000000-0000-4000-8000-000000000010','22000000-0000-4000-8000-000000000010/22000000-0000-4000-8000-000000000011.pdf','CI rules',0);
do $$begin
 if (public.ksh_v21_rules_meta('22000000-0000-4000-8000-000000000010')->>'revision')::int<>1 then raise exception 'revision failed';end if;
 begin
  perform public.ksh_v21_rules_save('22000000-0000-4000-8000-000000000010',null,'',0);
  raise exception 'stale write accepted';
 exception when others then if sqlerrm='stale write accepted' then raise;end if;end;
end$$;
reset role;
select set_config('request.jwt.claim.sub','',false);
set role anon;
do $$begin
 if public.ksh_v21_rules_meta('22000000-0000-4000-8000-000000000010') is not null then raise exception 'draft leaked';end if;
end$$;
reset role;
update ksh.events set data=data||'{"status":"open"}'::jsonb where id='22000000-0000-4000-8000-000000000010';
set role anon;
do $$begin
 if public.ksh_v21_rules_meta('22000000-0000-4000-8000-000000000010')->>'title' is distinct from 'CI rules' then raise exception 'public rules unavailable';end if;
 if has_function_privilege('anon','public.ksh_v21_rules_save(uuid,text,text,integer)','EXECUTE') then raise exception 'anon write granted';end if;
end$$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
do $$begin
 if public.ksh_v21_rules_upload_allowed('22000000-0000-4000-8000-000000000010/22000000-0000-4000-8000-000000000011.pdf') then raise exception 'non-admin upload accepted';end if;
 begin
  perform public.ksh_v21_rules_save('22000000-0000-4000-8000-000000000010',null,'',1);
  raise exception 'non-admin write accepted';
 exception when others then if sqlerrm='non-admin write accepted' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_v21_rules_save('22000000-0000-4000-8000-000000000010',null,'',1);
reset role;
do $$begin
 if not exists(select 1 from realtime.ksh_test_signals) or exists(select 1 from realtime.ksh_test_signals where payload is distinct from '{"changed":true}'::jsonb or event is distinct from 'invalidate' or topic is distinct from 'ksh-live-v21' or private is distinct from false) then raise exception 'broadcast invalidation missing or leaked data';end if;
 if (select public from storage.buckets where id='ksh-event-rules') is distinct from false then raise exception 'rules bucket public';end if;
 if has_table_privilege('anon','ksh.v21_rules','SELECT') or has_table_privilege('authenticated','ksh.v21_rules','SELECT') then raise exception 'raw rules table readable';end if;
end$$;
select set_config('request.jwt.claim.sub','',false);
set role anon;
do $$begin
 if public.ksh_v21_rules_meta('22000000-0000-4000-8000-000000000010')->>'available' is distinct from 'false' then raise exception 'unpublished file still available';end if;
end$$;
reset role;
rollback;
