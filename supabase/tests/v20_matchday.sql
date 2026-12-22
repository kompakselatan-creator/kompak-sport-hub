-- Disposable CI database only; never paste into production.
\set ON_ERROR_STOP on
begin;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_action('event_save',jsonb_build_object('id','22000000-0000-4000-8000-000000000009','name','CI V20','category','Putra','sport','futsal','status','open','region','Kedamin','fee',0,'quota',4,'minPlayers',1,'maxPlayers',14,'maxOutside',3,'bestOf',3,'third',false,'registrationDeadline',clock_timestamp()+interval '1 day','revisionDeadline',clock_timestamp()+interval '2 day'));
select public.ksh_v20_action('settings_save','{"eventId":"22000000-0000-4000-8000-000000000009","expectedRevision":0,"duration":30,"gap":10,"rest":20,"yellowLimit":2}');
select public.ksh_v20_action('meeting_save','{"eventId":"22000000-0000-4000-8000-000000000009","expectedRevision":1,"scheduled":"2030-01-01T09:00","venue":"CI Hall","agenda":"Agenda CI","decisions":"Keputusan CI"}');
do $$begin
 if public.ksh_state()->>'matchdayVersion'<>'2.0' or public.ksh_state()->>'lifecycleVersion'<>'1.7' then raise exception 'Missing version marker';end if;
 begin perform public.ksh_v20_action('meeting_save','{"eventId":"22000000-0000-4000-8000-000000000009","expectedRevision":1,"scheduled":"2030-01-01T10:00","venue":"CI","agenda":"stale"}');raise exception 'stale write accepted';exception when others then if sqlerrm='stale write accepted' then raise;end if;end;
end$$;
select public.ksh_v20_action('brand_save','{"palette":"navy","expectedRevision":0}');
insert into storage.objects(bucket_id,name) values('ksh-public-media','00000000-0000-4000-8000-000000000001/brand/22000000-0000-4000-8000-000000000009.png');
do $$begin
 if public.ksh_v20_media_public('00000000-0000-4000-8000-000000000001/brand/22000000-0000-4000-8000-000000000009.png') then raise exception 'Unattached image public';end if;
end$$;
select public.ksh_v20_action('media_attach','{"id":"00000000-0000-4000-8000-000000000001","kind":"brand","path":"00000000-0000-4000-8000-000000000001/brand/22000000-0000-4000-8000-000000000009.png","consent":true,"expectedRevision":1}');
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$declare j jsonb;begin
 j:=public.ksh_state();
 if not public.ksh_v20_media_public('00000000-0000-4000-8000-000000000001/brand/22000000-0000-4000-8000-000000000009.png') then raise exception 'Brand publication missing';end if;
 if j::text like '%Keputusan CI%' then raise exception 'Private meeting leaked';end if;
 if length(public.ksh_public_pulse()->>'digest')<>32 then raise exception 'Digest invalid';end if;
end$$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
select public.ksh_v20_action('media_remove','{"id":"00000000-0000-4000-8000-000000000001","kind":"brand","expectedRevision":2}');
do $$begin
 if public.ksh_v20_media_public('00000000-0000-4000-8000-000000000001/brand/22000000-0000-4000-8000-000000000009.png') then raise exception 'Withdrawn image public';end if;
end$$;
reset role;
do $$begin
 if has_table_privilege('anon','ksh.v20_match','select') or has_table_privilege('authenticated','ksh.v20_incident','select') then raise exception 'Private table exposed';end if;
 if (select public from storage.buckets where id='ksh-public-media') is distinct from false then raise exception 'Media bucket must be private';end if;
end$$;
rollback;
