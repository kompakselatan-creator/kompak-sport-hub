-- CI ONLY: after V1.5 and V1.6 migrations on disposable database.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,is_anonymous) values
 ('16000000-0000-4000-8000-000000000001',null,true),
 ('16000000-0000-4000-8000-000000000002',null,true),
 ('16000000-0000-4000-8000-000000000003',null,true);
do $$begin
 if has_table_privilege('authenticated','ksh.person_assets','select') or has_table_privilege('authenticated','ksh.team_revision_windows','select')
 or has_function_privilege('anon','public.ksh_person_asset_attach(uuid,text,int)','execute') then raise exception 'Private asset privilege leak';end if;
 if not exists(select 1 from storage.buckets where id='ksh-person-assets' and public=false) then raise exception 'Private bucket missing';end if;
end$$;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_action('event_save',jsonb_build_object(
 'id','26000000-0000-4000-8000-000000000001','name','CI identity','category','Putra','sport','futsal','status','open','region','Kedamin',
 'fee',0,'quota',8,'minPlayers',1,'maxPlayers',8,'maxOutside',3,'bestOf',3,'third',false,
 'personnelLimits','{"coach":1,"assistant":1,"medical":1}'::jsonb,
 'registrationDeadline',(clock_timestamp()+interval '1 day')::text::timestamptz,
 'revisionDeadline',(clock_timestamp()+interval '2 day')::text::timestamptz));
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000001',false);
select public.ksh_action('guest_register','{"id":"36000000-0000-4000-8000-000000000001","eventId":"26000000-0000-4000-8000-000000000001","team":"CI V16 A","teamOrigin":"Kedamin","manager":"Official A","contact":"+6281234567816","registrationFormat":"1.4","consent":true,"receiptToken":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","personnel":[{"role":"coach","name":"Coach A"}],"players":[{"name":"V16 A","region":"Kedamin","type":"local","jerseyNumber":1}]}'::jsonb);
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000002',false);
select public.ksh_action('guest_register','{"id":"36000000-0000-4000-8000-000000000002","eventId":"26000000-0000-4000-8000-000000000001","team":"CI V16 B","teamOrigin":"Kedamin","manager":"Official B","contact":"+6281234567817","registrationFormat":"1.4","consent":true,"receiptToken":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","personnel":[],"players":[{"name":"V16 B","region":"Kedamin","type":"local","jerseyNumber":2}]}'::jsonb);
-- Close new registration but keep independent revision schedule.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$declare e jsonb;begin
 select value into e from jsonb_array_elements(public.ksh_state()->'events') where value->>'id'='26000000-0000-4000-8000-000000000001';
 perform public.ksh_action('event_save',e||jsonb_build_object('status','closed','expectedRevision',e->'revision'));
end$$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000001',false);
do $$declare r jsonb; slot jsonb; file_path text;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='36000000-0000-4000-8000-000000000001';
 if jsonb_array_length(r->'personSlots')<>3 then raise exception 'Roster slots missing';end if;
 if public.ksh_state()::text like '%V16 B%' and exists(select 1 from jsonb_array_elements(public.ksh_state()->'registrations') a where a->>'id'='36000000-0000-4000-8000-000000000002' and a ? 'personSlots') then raise exception 'Cross-team person slots leaked';end if;
 perform public.ksh_action('registration_update',r||jsonb_build_object('consent',true,'expectedRevision',r->'revision'));
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='36000000-0000-4000-8000-000000000001';
 select value into slot from jsonb_array_elements(r->'personSlots') where value->>'role'='player';
 file_path:=(r->>'id')||'/'||(slot->>'key')||'/photo/46000000-0000-4000-8000-000000000001.jpg';
 if not public.ksh_person_asset_access(file_path,true) or public.ksh_person_asset_access(file_path,false) then raise exception 'Wrong preattach asset permissions';end if;
 insert into storage.objects(bucket_id,name) values('ksh-person-assets',file_path);
 perform public.ksh_person_asset_attach((r->>'id')::uuid,file_path,(r->>'revision')::int);
 if not public.ksh_person_asset_access(file_path,false) then raise exception 'Own photo unreadable';end if;
 perform set_config('ksh.test.photo',file_path,false);
 begin perform public.ksh_person_asset_attach((r->>'id')::uuid,file_path,(r->>'revision')::int);
  raise exception 'STALE ASSET ACCEPTED';exception when others then if sqlerrm='STALE ASSET ACCEPTED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000003',false);
do $$begin
 if public.ksh_person_asset_access(current_setting('ksh.test.photo'),true) or public.ksh_person_asset_access(current_setting('ksh.test.photo'),false) then raise exception 'Unrelated user can access asset';end if;
 begin perform public.ksh_team_revision('36000000-0000-4000-8000-000000000001',(clock_timestamp()+interval '1 day')::text,'CI invalid',3);raise exception 'GUEST REVISION ACCEPTED';exception when others then if sqlerrm='GUEST REVISION ACCEPTED' then raise;end if;end;
end$$;
-- Expire general revision, grant only A.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$declare e jsonb;begin
 select value into e from jsonb_array_elements(public.ksh_state()->'events') where value->>'id'='26000000-0000-4000-8000-000000000001';
 perform public.ksh_action('event_save',e||jsonb_build_object('revisionDeadline',clock_timestamp()-interval '1 day','expectedRevision',e->'revision'));
end$$;
select public.ksh_team_revision('36000000-0000-4000-8000-000000000001',to_char(clock_timestamp() at time zone 'UTC'+interval '1 day','YYYY-MM-DD"T"HH24:MI:SS')||'Z','CI special revision',3);
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000002',false);
do $$declare r jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='36000000-0000-4000-8000-000000000002';
 begin perform public.ksh_action('registration_update',r||jsonb_build_object('consent',true,'expectedRevision',r->'revision'));
  raise exception 'OTHER TEAM REOPENED';exception when others then if sqlerrm='OTHER TEAM REOPENED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000001',false);
do $$declare r jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='36000000-0000-4000-8000-000000000001';
 perform public.ksh_action('registration_update',jsonb_set(r,'{players,0,name}','"V16 replacement"')||jsonb_build_object('consent',true,'expectedRevision',r->'revision'));
 if public.ksh_person_asset_access(current_setting('ksh.test.photo'),false) then raise exception 'Replaced player inherited old photo';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_team_revision('36000000-0000-4000-8000-000000000001',null,'CI close special',5);
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000001',false);
do $$declare r jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='36000000-0000-4000-8000-000000000001';
 begin perform public.ksh_action('registration_update',r||jsonb_build_object('consent',true,'expectedRevision',r->'revision'));raise exception 'CLOSED REVISION EDITED';exception when others then if sqlerrm='CLOSED REVISION EDITED' then raise;end if;end;
end$$;
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$begin
 if public.ksh_state()::text like '%personSlots%' or public.ksh_state()::text like '%V16 replacement%' then raise exception 'Public asset data leak';end if;
end$$;
reset role;
rollback;
