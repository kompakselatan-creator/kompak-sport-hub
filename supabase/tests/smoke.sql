-- FOR CI ONLY on throwaway Postgres with mock_services.sql and initial migration installed.
\set ON_ERROR_STOP on
\set admin '10000000-0000-4000-8000-000000000001'
\set owner '10000000-0000-4000-8000-000000000002'
\set other '10000000-0000-4000-8000-000000000003'
\set staff '10000000-0000-4000-8000-000000000004'
\set operator '10000000-0000-4000-8000-000000000005'
\set event '20000000-0000-4000-8000-000000000001'
\set event2 '20000000-0000-4000-8000-000000000002'
\set reg1 '30000000-0000-4000-8000-000000000001'
\set reg2 '30000000-0000-4000-8000-000000000002'
\set doc '30000000-0000-4000-8000-000000000001/payment/40000000-0000-4000-8000-000000000001.pdf'
insert into auth.users(id) values (:'admin'),(:'owner'),(:'other'),(:'staff'),(:'operator');
insert into ksh.admins values (:'admin');
set role authenticated;
select set_config('request.jwt.claim.sub',:'admin',false);
select public.ksh_action('event_save',jsonb_build_object('id',:'event','name','Futsal CI','category','Putra','sport','futsal','status','open','region','Kapuas Hulu','fee',100,'paymentInstructions','Transfer simulasi','quota',8,'minPlayers',2,'maxPlayers',8,'maxOutside',3,'bestOf',3,'third',false));
select public.ksh_action('event_save',jsonb_build_object('id',:'event2','name','Voli privat','category','Putra','sport','voli','status','draft','region','Kapuas Hulu','fee',0,'quota',8,'minPlayers',2,'maxPlayers',8,'maxOutside',3,'bestOf',3,'third',true));
select public.ksh_action('staff_set',jsonb_build_object('eventId',:'event','userId',:'staff','role','panitia'));
select public.ksh_action('staff_set',jsonb_build_object('eventId',:'event','userId',:'operator','role','operator'));
select public.ksh_action('finance_add',jsonb_build_object('id','50000000-0000-4000-8000-000000000001','eventId',:'event','type','expense','description','PRIVATE','amount',500,'date','2026-12-16'));
select set_config('request.jwt.claim.sub',:'owner',false);
select public.ksh_action('register',jsonb_build_object('id',:'reg1','eventId',:'event','team','Team A','consent',true,'manager','MANAGER A','contact','PRIVATE','paymentRef','PRIVATE-REF','players','[{"name":"A1","region":"Kapuas Hulu","type":"local"},{"name":"A2","region":"Kapuas Hulu","type":"local"}]'::jsonb));
select public.ksh_action('registration_update',jsonb_build_object('id',:'reg1','eventId',:'event','team','Team A','consent',true,'manager','MANAGER A2','contact','PRIVATE','paymentRef','PRIVATE-REF','players','[{"name":"A1","region":"Kapuas Hulu","type":"local"},{"name":"A2","region":"Kapuas Hulu","type":"local"}]'::jsonb));
insert into storage.objects(bucket_id,name) values('ksh-documents',:'doc');
select public.ksh_action('document_attach',jsonb_build_object('id',:'reg1','path',:'doc','label','Bukti Bayar A'));
do $$begin
 if jsonb_array_length(public.ksh_state()->'documents')<>1 then raise exception 'owner document missing';end if;
 if jsonb_array_length(public.ksh_state()->'athletes')<>2 then raise exception 'master not reused';end if;
 if jsonb_array_length(public.ksh_state()->'finance')<>0 then raise exception 'finance leaked';end if;
 begin perform public.ksh_action('payment','{"id":"30000000-0000-4000-8000-000000000001","value":"paid"}');raise exception 'unauthorized payment allowed';exception when others then if sqlerrm='unauthorized payment allowed' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub',:'other',false);
select public.ksh_action('register',jsonb_build_object('id',:'reg2','eventId',:'event','team','Team B','consent',true,'manager','MANAGER B','players','[{"name":"B1","region":"Kapuas Hulu","type":"local"},{"name":"B2","region":"Other","type":"outside"}]'::jsonb));
do $$begin
 if exists(select 1 from storage.objects) then raise exception 'other participant read private storage';end if;
 if jsonb_array_length(public.ksh_state()->'documents')<>0 then raise exception 'document leaked';end if;
 if public.ksh_state()::text like '%PRIVATE%' then raise exception 'participant learned another team private data';end if;
end$$;
select set_config('request.jwt.claim.sub',:'staff',false);
do $$begin
 if exists(select 1 from storage.objects) then raise exception 'panitia read payment document';end if;
 if public.ksh_state()::text like '%PRIVATE-REF%' then raise exception 'panitia learned payment ref';end if;
 if jsonb_array_length(public.ksh_state()->'finance')<>0 then raise exception 'panitia finance leaked';end if;
 if jsonb_array_length(public.ksh_state()->'events')<>1 then raise exception 'unassigned event leaked';end if;
end$$;
select public.ksh_action('verify',jsonb_build_object('id',:'reg1','value','approved'));
select public.ksh_action('verify',jsonb_build_object('id',:'reg2','value','approved'));
select set_config('request.jwt.claim.sub',:'admin',false);
select public.ksh_action('payment',jsonb_build_object('id',:'reg1','value','paid'));
select public.ksh_action('payment',jsonb_build_object('id',:'reg2','value','paid'));
select public.ksh_action('event_save',(select value from jsonb_array_elements(public.ksh_state()->'events') where value->>'id'=:'event')||'{"status":"closed"}'::jsonb);
select set_config('request.jwt.claim.sub',:'staff',false);
select public.ksh_action('draw',jsonb_build_object('eventId',:'event','order',jsonb_build_array(:'reg1',:'reg2')));
select set_config('request.jwt.claim.sub',:'operator',false);
select (value->>'id') as match_id from jsonb_array_elements(public.ksh_state()->'matches') where value->>'eventId'=:'event' \gset
select public.ksh_action('score',jsonb_build_object('id',:'match_id','scoreA',2,'scoreB',1,'penA',0,'penB',0,'sets','[]'::jsonb,'final',true,'expectedVersion',0));
do $$begin
 if (public.ksh_state()->'matches'->0->>'status')<>'final' then raise exception 'final result missing';end if;
end$$;
select set_config('request.jwt.claim.sub',:'admin',false);
select public.ksh_action('score_reopen',jsonb_build_object('id',:'match_id','note','Koreksi CI'));
select public.ksh_action('walkover',jsonb_build_object('id',:'match_id','winner',:'reg1','note','Tim tidak hadir'));
select public.ksh_action('event_save',(select value from jsonb_array_elements(public.ksh_state()->'events') where value->>'id'=:'event')||'{"status":"finished"}'::jsonb);
select public.ksh_action('report_save',jsonb_build_object('eventId',:'event','narrative','PRIVATE LPJ'));
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$declare j jsonb:=public.ksh_state();begin
 if jsonb_array_length(j->'events')<>1 then raise exception 'draft event leaked';end if;
 if jsonb_array_length(j->'registrations')<>2 then raise exception 'official teams missing';end if;
 if j::text like '%PRIVATE%' or j::text like '%MANAGER%' or j::text like '%players%' then raise exception 'private fields leaked to anon';end if;
 if jsonb_array_length(j->'finance')<>0 or jsonb_array_length(j->'reports')<>0 or jsonb_array_length(j->'documents')<>0 or jsonb_array_length(j->'audit')<>0 then raise exception 'private data leaked';end if;
end$$;
reset role;
