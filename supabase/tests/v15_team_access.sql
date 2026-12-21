-- CI ONLY; test all earlier migrations first, then V1.5. Transactions roll back.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,is_anonymous) values
 ('15000000-0000-4000-8000-000000000001',null,true),
 ('15000000-0000-4000-8000-000000000002',null,true),
 ('15000000-0000-4000-8000-000000000003',null,true),
 ('15000000-0000-4000-8000-000000000004',null,true);
do $$begin
 if has_table_privilege('authenticated','ksh.team_access_keys','select') or has_table_privilege('authenticated','ksh.team_access_grants','select')
 or has_function_privilege('anon','public.ksh_team_claim(uuid,text)','execute')
 or has_function_privilege('authenticated','ksh.action_v10(text,jsonb)','execute') then raise exception 'V1.5 private privilege leak';end if;
end$$;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_action('event_save',jsonb_build_object(
 'id','25000000-0000-4000-8000-000000000001','name','CI Self Service','category','Putra','sport','futsal','status','open','region','Kapuas Hulu',
 'fee',100,'paymentInstructions','CI only','quota',8,'minPlayers',2,'maxPlayers',8,'maxOutside',3,'bestOf',3,'third',false,'personnelLimits','{"coach":1,"assistant":1,"medical":1}'::jsonb,
 'registrationDeadline',to_char(clock_timestamp() at time zone 'UTC'+interval '1 day','YYYY-MM-DD"T"HH24:MI:SS')||'Z'));
-- New record: receipt and management key minted atomically.
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000001',false);
select public.ksh_action('guest_register',jsonb_build_object(
 'id','35000000-0000-4000-8000-000000000001','eventId','25000000-0000-4000-8000-000000000001','registrationFormat','1.4',
 'team','CI Self Service','teamOrigin','CI','manager','PRIVATE15 OFFICIAL','contact','+6280000000015','receiptToken',repeat('1',64),'manageToken',repeat('2',64),'consent',true,
 'personnel','[{"role":"coach","name":"PRIVATE15 COACH"}]'::jsonb,
 'players','[{"name":"PRIVATE15 A","region":"Kedamin","type":"local","jerseyNumber":1},{"name":"PRIVATE15 B","region":"Kedamin","type":"local","jerseyNumber":2}]'::jsonb));
do $$declare j jsonb:=public.ksh_state();begin
 if j->>'teamAccessVersion' is distinct from '1.5' or not exists(select 1 from jsonb_array_elements(j->'registrations') r where r->>'id'='35000000-0000-4000-8000-000000000001' and r->>'managementActive'='true' and r->>'canManage'='true') then raise exception 'Initial grant missing';end if;
 if j::text like '%'||repeat('2',64)||'%' then raise exception 'Raw key appeared in state';end if;
end$$;
-- Another device cannot read roster, files, or claim with status token.
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000002',false);
do $$begin
 if public.ksh_state()::text like '%PRIVATE15%' then raise exception 'Private roster leaked before claim';end if;
 if public.ksh_document_access('35000000-0000-4000-8000-000000000001/payment/45000000-0000-4000-8000-000000000001.heic',true) then raise exception 'Upload allowed before claim';end if;
 begin perform public.ksh_team_claim('35000000-0000-4000-8000-000000000001',repeat('1',64));
 raise exception 'STATUS LINK ACCEPTED';exception when others then if sqlerrm='STATUS LINK ACCEPTED' then raise;end if;end;
 begin perform public.ksh_team_link('35000000-0000-4000-8000-000000000001','issue',repeat('3',64),'spoof');
 raise exception 'NONOWNER ISSUED KEY';exception when others then if sqlerrm='NONOWNER ISSUED KEY' then raise;end if;end;
end$$;
select public.ksh_team_claim('35000000-0000-4000-8000-000000000001',repeat('2',64));
do $$declare r jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='35000000-0000-4000-8000-000000000001';
 if r->>'canManage' is distinct from 'true' or r->'players'->0->>'name' is distinct from 'PRIVATE15 A' then raise exception 'Claimed private roster missing';end if;
 if jsonb_array_length(public.ksh_state()->'finance')<>0 then raise exception 'Financial data leak';end if;
 perform public.ksh_action('registration_update',jsonb_set(r,'{players,0,name}','"PRIVATE15 EDITED"')||jsonb_build_object('consent',true,'expectedRevision',1));
end$$;
-- The first device has stale revision; can still read updated data.
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000001',false);
do $$declare r jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='35000000-0000-4000-8000-000000000001';
 if r->'players'->0->>'name' is distinct from 'PRIVATE15 EDITED' or r->>'revision' is distinct from '2' then raise exception 'Another device edit not visible';end if;
 begin perform public.ksh_action('registration_update',r||jsonb_build_object('consent',true,'expectedRevision',1));
 raise exception 'STALE EDIT ACCEPTED';exception when others then if sqlerrm not ilike '%berubah di perangkat lain%' then raise;end if;end;
end$$;
-- Delegate can upload a private HEIC payment, attach it, and upload identity PDF.
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000002',false);
insert into storage.objects(bucket_id,name) values
 ('ksh-documents','35000000-0000-4000-8000-000000000001/payment/45000000-0000-4000-8000-000000000001.heic'),
 ('ksh-documents','35000000-0000-4000-8000-000000000001/identity/45000000-0000-4000-8000-000000000002.pdf');
select public.ksh_action('document_attach','{"id":"35000000-0000-4000-8000-000000000001","path":"35000000-0000-4000-8000-000000000001/payment/45000000-0000-4000-8000-000000000001.heic","label":"CI HEIC"}');
select public.ksh_action('document_attach','{"id":"35000000-0000-4000-8000-000000000001","path":"35000000-0000-4000-8000-000000000001/identity/45000000-0000-4000-8000-000000000002.pdf","label":"CI PDF"}');
do $$begin
 if jsonb_array_length(public.ksh_state()->'documents')<>2 then raise exception 'Claimed documents missing';end if;
 if public.ksh_document_access('35000000-0000-4000-8000-000000000001/payment/45000000-0000-4000-8000-000000000003.svg',true) then raise exception 'Unsupported file allowed';end if;
end$$;
-- Rotation revokes old link AND grants, including original anonymous device.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_team_link('35000000-0000-4000-8000-000000000001','issue',repeat('3',64),'CI verified official');
do $$begin
 if not exists(select 1 from jsonb_array_elements(public.ksh_state()->'audit') a where a->>'action'='team_roster_updated') then raise exception 'Roster audit absent';end if;
 begin perform public.ksh_team_link('35000000-0000-4000-8000-000000000001','issue',repeat('2',64),'CI key reuse');raise exception 'OLD KEY REISSUED';exception when others then if sqlerrm='OLD KEY REISSUED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000001',false);
do $$begin
 if public.ksh_state()::text like '%PRIVATE15%' then raise exception 'Original session remained authorized after rotation';end if;
 if public.ksh_document_access('35000000-0000-4000-8000-000000000001/payment/45000000-0000-4000-8000-000000000001.heic',false) then raise exception 'Old owner reads files';end if;
end$$;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000002',false);
do $$begin
 if public.ksh_state()::text like '%PRIVATE15%' then raise exception 'Delegated session remained authorized';end if;
 begin perform public.ksh_team_claim('35000000-0000-4000-8000-000000000001',repeat('2',64));raise exception 'OLD KEY ACCEPTED';exception when others then if sqlerrm='OLD KEY ACCEPTED' then raise;end if;end;
 if public.ksh_guest_status('35000000-0000-4000-8000-000000000001',repeat('1',64))->>'team' is distinct from 'CI Self Service' then raise exception 'Read-only status link broken';end if;
end$$;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000003',false);
select public.ksh_team_claim('35000000-0000-4000-8000-000000000001',repeat('3',64));
-- Legacy record registered without management key: admin can issue without new registration.
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000004',false);
select public.ksh_action('guest_register',jsonb_build_object(
 'id','35000000-0000-4000-8000-000000000002','eventId','25000000-0000-4000-8000-000000000001','registrationFormat','1.4',
 'team','CI Legacy Team','teamOrigin','CI','manager','PRIVATE15 LEGACY','contact','+6280000000016','receiptToken',repeat('4',64),'consent',true,
 'personnel','[]'::jsonb,'players','[{"name":"L1","region":"Kedamin","type":"local","jerseyNumber":1},{"name":"L2","region":"Kedamin","type":"local","jerseyNumber":2}]'::jsonb));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_team_link('35000000-0000-4000-8000-000000000002','issue',repeat('5',64),'CI legacy official confirmed');
-- Verify paid and approved locks remain intact.
select public.ksh_action('verify','{"id":"35000000-0000-4000-8000-000000000001","value":"approved","expectedRevision":4}');
select public.ksh_action('payment','{"id":"35000000-0000-4000-8000-000000000001","value":"paid","expectedRevision":5}');
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000003',false);
do $$declare r jsonb;begin
 select value into r from jsonb_array_elements(public.ksh_state()->'registrations') where value->>'id'='35000000-0000-4000-8000-000000000001';
 if r->>'payment' is distinct from 'paid' or r->>'eligibility' is distinct from 'approved' then raise exception 'Official state missing';end if;
 begin perform public.ksh_action('registration_update',r||jsonb_build_object('consent',true,'expectedRevision',6));raise exception 'APPROVED ROSTER EDITED';exception when others then if sqlerrm='APPROVED ROSTER EDITED' then raise;end if;end;
 if public.ksh_document_access('35000000-0000-4000-8000-000000000001/payment/45000000-0000-4000-8000-000000000003.heic',true) then raise exception 'Paid proof mutable';end if;
 if public.ksh_state()::text like '%PRIVATE15 LEGACY%' then raise exception 'Other team leaked';end if;
end$$;
select public.ksh_team_claim('35000000-0000-4000-8000-000000000002',repeat('5',64));
do $$begin
 if not exists(select 1 from jsonb_array_elements(public.ksh_state()->'registrations') r where r->>'id'='35000000-0000-4000-8000-000000000002' and r->>'canManage'='true') then raise exception 'Existing team recovery failed';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_team_link('35000000-0000-4000-8000-000000000001','revoke',null,'CI revoke');
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000003',false);
do $$begin
 if public.ksh_state()::text like '%PRIVATE15 EDITED%' then raise exception 'Revoked roster leaked';end if;
 if not exists(select 1 from jsonb_array_elements(public.ksh_state()->'registrations') r where r->>'id'='35000000-0000-4000-8000-000000000002' and r->>'canManage'='true') then raise exception 'Revocation affected other team';end if;
end$$;
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$begin
 if public.ksh_state()::text like '%PRIVATE15%' then raise exception 'Public private data leak';end if;
 if public.ksh_guest_status('35000000-0000-4000-8000-000000000001',repeat('1',64))->>'team' is distinct from 'CI Self Service' then raise exception 'Public tracking broken';end if;
end$$;
reset role;
rollback;
