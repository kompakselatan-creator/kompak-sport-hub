-- V1.6.0 Digital Player Identity. Upgrade existing V1.5 only.
begin;
do $$begin
 if to_regclass('ksh.team_access_keys') is null or to_regprocedure('ksh.can_manage_team(uuid,uuid)') is null
 or not coalesce(pg_get_functiondef(to_regprocedure('public.ksh_state()')) like '%teamAccessVersion%1.5%',false)
 then raise exception 'Pasang migrasi V1.5 dahulu. Jangan ulangi migrasi awal.';end if;
end$$;
create table if not exists ksh.team_revision_windows(
 registration_id uuid primary key references ksh.registrations(id) on delete cascade,
 until_at timestamptz not null, note text not null, updated_by uuid references auth.users(id), updated_at timestamptz not null default now()
);
create table if not exists ksh.person_assets(
 registration_id uuid not null references ksh.registrations(id) on delete cascade,
 person_key text not null check(person_key ~ '^[0-9a-f]{32}$'),
 kind text not null check(kind in ('photo','identity')),
 path text not null unique, updated_by uuid references auth.users(id), updated_at timestamptz not null default now(),
 primary key(registration_id,person_key,kind)
);
alter table ksh.team_revision_windows enable row level security;
alter table ksh.person_assets enable row level security;
revoke all on ksh.team_revision_windows,ksh.person_assets from public,anon,authenticated;

create or replace function ksh.v16_timestamp(t text) returns timestamptz language plpgsql stable set search_path='' as $$
begin
 if nullif(t,'') is null then return null;end if;
 if t !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$' then raise exception 'Tanggal revisi wajib menyertakan zona waktu.';end if;
 return t::timestamptz;
end$$;
create or replace function ksh.v16_people(r jsonb)
 returns table(person_key text,person_role text,person_name text,athlete_id text)
 language sql stable set search_path='' as $$
 select md5('player:'||(p->>'athleteId')), 'player',p->>'name',p->>'athleteId'
 from jsonb_array_elements(coalesce(r->'players','[]')) p where nullif(p->>'athleteId','') is not null
 union all select md5('official:'||lower(btrim(r->>'manager'))),'official',r->>'manager',null::text where nullif(btrim(r->>'manager'),'') is not null
 union all select md5((p->>'role')||':'||lower(btrim(p->>'name'))),p->>'role',p->>'name',null::text
 from jsonb_array_elements(coalesce(r->'personnel','[]')) p where p->>'role' in ('coach','assistant','medical') and nullif(btrim(p->>'name'),'') is not null
$$;
create or replace function ksh.v16_can_edit(rid uuid,u uuid) returns boolean
 language sql volatile security definer set search_path='' as $$
 select coalesce((select (ksh.is_admin(u) or ksh.can_manage_team(u,rid))
  and ksh.enabled(u) and e.data->>'status' in ('open','closed')
  and g.data->>'eligibility' not in ('withdrawn','approved')
  and not exists(select 1 from ksh.matches m where m.event_id=g.event_id)
  and (coalesce(w.until_at>clock_timestamp(),false)
   or coalesce(ksh.v16_timestamp(e.data->>'revisionDeadline')>clock_timestamp(),
    e.data->>'status'='open' and ksh.deadline(e.data)>clock_timestamp(),false))
 from ksh.registrations g join ksh.events e on e.id=g.event_id left join ksh.team_revision_windows w on w.registration_id=g.id where g.id=rid),false)
$$;
-- Admin grant only, with event lock, known record and expected revision. Opening an approved roster sends it back for verification.
create or replace function public.ksh_team_revision(p_id uuid,p_until text,p_note text,p_revision int)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); eid uuid; e jsonb; r jsonb; until_value timestamptz;
begin
 if not ksh.is_admin(u) or not ksh.enabled(u) then raise exception 'Hanya Admin Utama dapat mengatur revisi khusus.';end if;
 if coalesce(length(btrim(p_note)),0) not between 5 and 500 then raise exception 'Isi alasan revisi (5–500 karakter).';end if;
 select event_id into eid from ksh.registrations where id=p_id;
 if eid is null then raise exception 'Tim tidak ditemukan.';end if;
 perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
 select data into e from ksh.events where id=eid;
 select data into r from ksh.registrations where id=p_id;
 if e->>'status' not in ('open','closed') or r->>'eligibility'='withdrawn' or exists(select 1 from ksh.matches where event_id=eid) then raise exception 'Roster sudah terkunci oleh drawing/status event.';end if;
 if coalesce((r->>'revision')::int,0) is distinct from p_revision then raise exception 'Pendaftaran telah berubah di perangkat lain. Muat ulang.';end if;
 until_value:=ksh.v16_timestamp(p_until);
 if until_value is null then delete from ksh.team_revision_windows where registration_id=p_id;
 else
  if until_value<=clock_timestamp() then raise exception 'Batas revisi harus di masa depan.';end if;
  insert into ksh.team_revision_windows(registration_id,until_at,note,updated_by) values(p_id,until_value,btrim(p_note),u)
  on conflict(registration_id) do update set until_at=excluded.until_at,note=excluded.note,updated_by=u,updated_at=now();
 end if;
 update ksh.registrations set data=data||jsonb_build_object('revision',p_revision+1)
  ||case when until_value is not null then '{"eligibility":"pending"}'::jsonb else '{}'::jsonb end where id=p_id;
 insert into ksh.audit(event_id,actor,action,details) values(eid,u,case when until_value is null then 'team_revision_closed' else 'team_revision_opened' end,jsonb_build_object('registrationId',p_id,'until',until_value,'note',btrim(p_note)));
 return jsonb_build_object('ok',true);
end$$;

-- Separate private bucket. A photo is normalized to JPEG in browser; identity files allow safe document/raster formats only.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ksh-person-assets','ksh-person-assets',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
 on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create or replace function public.ksh_person_asset_access(p_name text,p_write boolean) returns boolean
 language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=auth.uid(); rid uuid; target text; kind_value text; x record;
begin
 if u is null or not ksh.enabled(u) or p_name is null or p_name !~ '^[0-9a-f-]{36}/[0-9a-f]{32}/(photo/[0-9a-f-]{36}[.]jpg|identity/[0-9a-f-]{36}[.](pdf|jpg|png|webp))$' then return false;end if;
 begin rid:=split_part(p_name,'/',1)::uuid;perform split_part(split_part(p_name,'/',4),'.',1)::uuid;exception when invalid_text_representation then return false;end;
 target:=split_part(p_name,'/',2);kind_value:=split_part(p_name,'/',3);
 select g.event_id,g.data into x from ksh.registrations g where g.id=rid;
 if not found or not exists(select 1 from ksh.v16_people(x.data) s where s.person_key=target) then return false;end if;
 if p_write then
  return ksh.v16_can_edit(rid,u) and (select count(*) from storage.objects o where o.bucket_id='ksh-person-assets' and o.name like rid::text||'/'||target||'/'||kind_value||'/%' and o.name<>p_name)<20;
 end if;
 return (ksh.is_admin(u) or ksh.can_manage_team(u,rid) or ksh.can_event(u,x.event_id,array['panitia']))
  and exists(select 1 from ksh.person_assets a where a.registration_id=rid and a.person_key=target and a.kind=kind_value and a.path=p_name);
end$$;
drop policy if exists ksh_person_upload on storage.objects;
drop policy if exists ksh_person_read on storage.objects;
create policy ksh_person_upload on storage.objects for insert to authenticated with check(bucket_id='ksh-person-assets' and public.ksh_person_asset_access(name,true));
create policy ksh_person_read on storage.objects for select to authenticated using(bucket_id='ksh-person-assets' and public.ksh_person_asset_access(name,false));

create or replace function public.ksh_person_asset_attach(p_id uuid,p_path text,p_revision int)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); eid uuid; r jsonb; target text; kind_value text;
begin
 if u is null or not ksh.enabled(u) then raise exception 'Sesi tidak tersedia.';end if;
 select event_id into eid from ksh.registrations where id=p_id;
 if eid is null then raise exception 'Tim tidak ditemukan.';end if;
 perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
 select data into r from ksh.registrations where id=p_id;
 if coalesce((r->>'revision')::int,0) is distinct from p_revision then raise exception 'Pendaftaran telah berubah di perangkat lain. Muat ulang dan unggah ulang.';end if;
 if not coalesce(public.ksh_person_asset_access(p_path,true),false) or split_part(p_path,'/',1)<>p_id::text or not exists(select 1 from storage.objects where bucket_id='ksh-person-assets' and name=p_path) then raise exception 'Foto/dokumen tidak ditemukan atau revisi terkunci.';end if;
 target:=split_part(p_path,'/',2);kind_value:=split_part(p_path,'/',3);
 insert into ksh.person_assets(registration_id,person_key,kind,path,updated_by) values(p_id,target,kind_value,p_path,u)
 on conflict(registration_id,person_key,kind) do update set path=excluded.path,updated_by=u,updated_at=now();
 update ksh.registrations set data=data||jsonb_build_object('revision',p_revision+1) where id=p_id;
 insert into ksh.audit(event_id,actor,action,details) values(eid,u,'person_asset_updated',jsonb_build_object('registrationId',p_id,'kind',kind_value,'personKey',target,'newRevision',p_revision+1));
 return jsonb_build_object('ok',true,'revision',p_revision+1);
end$$;
revoke all on function ksh.v16_timestamp(text),ksh.v16_people(jsonb),ksh.v16_can_edit(uuid,uuid) from public,anon,authenticated;
revoke all on function public.ksh_team_revision(uuid,text,text,int),public.ksh_person_asset_access(text,boolean),public.ksh_person_asset_attach(uuid,text,int) from public,anon,authenticated;
grant execute on function public.ksh_team_revision(uuid,text,text,int),public.ksh_person_asset_access(text,boolean),public.ksh_person_asset_attach(uuid,text,int) to authenticated;

create or replace function ksh.action_v10(p_action text,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); admin boolean:=ksh.is_admin(u); p jsonb:=p_payload; eid uuid; objid uuid; ev jsonb; reg jsonb; mt jsonb; obj jsonb; v text; k text; n int; sz int; rounds int; rr int; ss int; cursor_i int:=1; ids uuid[]; order_ids uuid[]; mid uuid; a_id uuid; b_id uuid; x int; y int; sa int; sb int; pa int; pb int; sets jsonb; st jsonb; target int; needed int; ix int:=0; is_final boolean; complete boolean; winner uuid; rec record; reg_owner uuid; team_id uuid; athlete_id uuid; roster jsonb; doc_kind text; doc_path text; note text; audit_details jsonb:='{}'; downstream jsonb;
begin
 if u is null then raise exception 'Login diperlukan.'; end if;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>100000 then raise exception 'Payload tidak sah.'; end if;
 objid:=nullif(p->>'id','')::uuid; eid:=nullif(p->>'eventId','')::uuid;
 if p_action='event_save' then eid:=objid;
 elsif p_action in ('verify','payment','registration_update','registration_withdraw','document_attach') then select event_id into eid from ksh.registrations where id=objid;
 elsif p_action in ('schedule','score','score_reopen','walkover') then select event_id into eid from ksh.matches where id=objid;
 elsif p_action='finance_delete' then select event_id into eid from ksh.finance where id=objid; end if;
 if eid is null then raise exception 'Event tidak ditemukan.'; end if;
 -- Serialize actions per event, including drawing, registration quota and score advancement.
 perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
 select data into ev from ksh.events where id=eid;
 if p_action<>'event_save' and ev is null then raise exception 'Event tidak ditemukan.'; end if;
 if p_action in ('event_save','payment','finance_add','finance_delete','staff_set','score_reopen','report_save','publication_save','publication_delete') and not admin then raise exception 'Akses Admin Utama diperlukan.'; end if;
 if p_action in ('verify','draw','schedule') and not ksh.can_event(u,eid,array['panitia']) then raise exception 'Akses panitia event diperlukan.'; end if;
 if p_action in ('score','walkover') and not ksh.can_event(u,eid,array['panitia','operator']) then raise exception 'Akses operator event diperlukan.'; end if;
 case p_action
 when 'event_save' then
  if coalesce(length(btrim(p->>'name')),0) not between 1 and 120 or coalesce(length(btrim(p->>'region')),0) not between 1 and 150 or coalesce(p->>'sport','') not in ('futsal','voli') or coalesce(p->>'status','') not in ('draft','open','closed','running','finished') or coalesce((p->>'fee')::bigint,-1) not between 0 and 1000000000 or coalesce((p->>'quota')::int,0) not between 2 and 128 or coalesce((p->>'minPlayers')::int,0) not between 1 and 100 or coalesce((p->>'maxPlayers')::int,0) not between (p->>'minPlayers')::int and 100 or coalesce((p->>'maxOutside')::int,-1) not between 0 and (p->>'maxPlayers')::int or coalesce((p->>'bestOf')::int,0) not in (3,5) or jsonb_typeof(p->'third') is distinct from 'boolean' then raise exception 'Konfigurasi event tidak sah.'; end if;
  if coalesce(length(p->>'category'),0) not between 1 and 80 or coalesce(length(p->>'description'),0)>3000 or coalesce(length(p->>'venue'),0)>150 or coalesce(length(p->>'paymentInstructions'),0)>2000 then raise exception 'Rincian event tidak sah.';end if;
  if p->>'status'='open' and (p->>'fee')::bigint>0 and coalesce(length(btrim(p->>'paymentInstructions')),0)=0 then raise exception 'Isi petunjuk pembayaran sebelum membuka pendaftaran.';end if;
  if nullif(p->>'start','') is not null and nullif(p->>'end','') is not null and (p->>'end')::date<(p->>'start')::date then raise exception 'Tanggal tidak sah.'; end if;
  if exists(select 1 from ksh.registrations where event_id=eid) then
   if p->>'status'='draft' then raise exception 'Event berpeserta tidak dapat menjadi draf.';end if;
   foreach k in array array['sport','fee','region','minPlayers','maxPlayers','maxOutside','bestOf','third'] loop if ev->k is distinct from p->k then raise exception 'Regulasi terkunci setelah pendaftaran.'; end if; end loop;
   if (p->>'quota')::int<(select count(*) from ksh.registrations where event_id=eid and data->>'eligibility'<>'withdrawn') then raise exception 'Kuota di bawah peserta terdaftar.'; end if;
  end if;
  if ev->>'status'='finished' and p->>'status'<>'finished' then raise exception 'Event selesai tidak dapat dibuka kembali.';end if;
  if exists(select 1 from ksh.matches where event_id=eid) and p->>'status' not in ('running','finished') then raise exception 'Drawing sudah dikunci.'; end if;
  if p->>'status' in ('running','finished') and not exists(select 1 from ksh.matches where event_id=eid) then raise exception 'Drawing belum dilakukan.'; end if;
  if p->>'status'='finished' and exists(select 1 from ksh.matches where event_id=eid and data->>'status' not in ('final','bye')) then raise exception 'Pertandingan belum selesai.'; end if;
  select jsonb_object_agg(key,value) into obj from jsonb_each(p) where key=any(array['id','name','sport','category','status','region','fee','quota','minPlayers','maxPlayers','maxOutside','bestOf','third','start','end','venue','description','paymentInstructions']);
  insert into ksh.events(id,data) values(eid,obj) on conflict(id) do update set data=excluded.data;
 when 'register','registration_update' then
  if not admin and exists(select 1 from ksh.staff where user_id=u) then raise exception 'Gunakan akun manajer tim untuk pendaftaran.';end if;
  if p_action='register' and ev->>'status'<>'open' then raise exception 'Pendaftaran ditutup.'; end if;
  if p_action='registration_update' and ev->>'status' not in ('open','closed') then raise exception 'Roster terkunci.';end if;
  if p->'consent' is distinct from 'true'::jsonb then raise exception 'Persetujuan penggunaan data wajib.';end if;
  if objid is null or coalesce(length(btrim(p->>'team')),0) not between 1 and 100 or coalesce(length(btrim(p->>'manager')),0) not between 1 and 100 or coalesce(length(p->>'contact'),0)>30 or coalesce(length(p->>'paymentRef'),0)>100 then raise exception 'Identitas tim tidak sah.'; end if;
  perform ksh.check_roster(p,ev);
  if p_action='registration_update' then
   select data,owner_id into reg,reg_owner from ksh.registrations where id=objid and event_id=eid;
   if not found or (not admin and not ksh.can_manage_team(u,objid)) or reg->>'eligibility' in ('withdrawn','approved') then raise exception 'Roster tidak dapat diubah. Hubungi panitia untuk membuka verifikasi.'; end if;
   if reg->>'payment'='paid' and (btrim(p->>'team') is distinct from reg->>'team' or coalesce(p->>'paymentRef','') is distinct from coalesce(reg->>'paymentRef','')) then raise exception 'Nama tim dan referensi pembayaran terkunci setelah lunas.';end if;
  else reg_owner:=u;end if;
  if p_action='register' and (select count(*) from ksh.registrations where event_id=eid and data->>'eligibility'<>'withdrawn')>=(ev->>'quota')::int then raise exception 'Kuota penuh.'; end if;
  insert into ksh.teams(owner_id,name,manager,contact) values(reg_owner,btrim(p->>'team'),btrim(p->>'manager'),p->>'contact') on conflict(owner_id,(lower(btrim(name)))) do update set name=excluded.name,manager=excluded.manager,contact=excluded.contact returning id into team_id;
  roster:='[]'::jsonb;
  for st in select value from jsonb_array_elements(p->'players') loop
   insert into ksh.athletes(owner_id,name,region) values(reg_owner,btrim(st->>'name'),btrim(st->>'region')) on conflict(owner_id,(lower(btrim(name))),(lower(btrim(region)))) do update set name=excluded.name,region=excluded.region returning id into athlete_id;
   roster:=roster||jsonb_build_array(jsonb_build_object('name',btrim(st->>'name'),'region',btrim(st->>'region'),'type',st->>'type','athleteId',athlete_id));
  end loop;
  obj:=jsonb_build_object('id',objid,'eventId',eid,'team',btrim(p->>'team'),'manager',btrim(p->>'manager'),'contact',p->>'contact','paymentRef',p->>'paymentRef','players',roster,'teamId',team_id,'consentAt',now(),'eligibility','pending','payment',case when (ev->>'fee')::bigint=0 or reg->>'payment'='paid' then 'paid' else 'pending' end);
  if p_action='register' then insert into ksh.registrations(id,event_id,owner_id,data) values(objid,eid,u,obj);
  else update ksh.registrations set data=obj where id=objid;
   audit_details:=jsonb_build_object('registrationId',objid,'previousRevision',coalesce((reg->>'revision')::int,0));end if;
 when 'registration_withdraw' then
  select data,owner_id into reg,reg_owner from ksh.registrations where id=objid and event_id=eid;
  if not found or (not admin and not ksh.can_manage_team(u,objid)) or ev->>'status' not in ('open','closed') or reg->>'eligibility'='withdrawn' or reg->>'payment'='paid' and (ev->>'fee')::bigint>0 then raise exception 'Pendaftaran tidak dapat ditarik. Hubungi Admin Utama jika sudah membayar.';end if;
  update ksh.registrations set data=jsonb_set(data,'{eligibility}','"withdrawn"') where id=objid;
 when 'document_attach' then
  doc_path:=p->>'path';doc_kind:=split_part(doc_path,'/',2);
  if not coalesce(public.ksh_document_access(doc_path,true),false) or split_part(doc_path,'/',1)<>objid::text or not exists(select 1 from storage.objects where bucket_id='ksh-documents' and name=doc_path) or coalesce(length(btrim(p->>'label')),0) not between 1 and 100 then raise exception 'Dokumen tidak sah atau tidak dapat dilampirkan.';end if;
  insert into ksh.documents(registration_id,kind,path,label,uploaded_by) values(objid,doc_kind,doc_path,btrim(p->>'label'),u);

 when 'verify','payment' then
  select data into reg from ksh.registrations where id=objid and event_id=eid;
  if reg is null or reg->>'eligibility'='withdrawn' or exists(select 1 from ksh.matches where event_id=eid) then raise exception 'Pendaftaran tidak ditemukan atau sudah terkunci.'; end if;
  v:=coalesce(p->>'value','');
  if p_action='verify' then
   if v not in ('approved','rejected','pending') then raise exception 'Status tidak sah.'; end if;
   if v='approved' then
    perform ksh.check_roster(reg,ev);
    -- Similar names and regions are a review flag, not definitive proof of identity.
    if exists(select 1 from ksh.registrations other cross join lateral jsonb_array_elements(other.data->'players') a cross join lateral jsonb_array_elements(reg->'players') b where other.event_id=eid and other.id<>objid and other.data->>'eligibility'='approved' and lower(btrim(a->>'name'))=lower(btrim(b->>'name')) and lower(btrim(a->>'region'))=lower(btrim(b->>'region'))) and coalesce(length(btrim(p->>'note')),0)<5 then raise exception 'Indikasi pemain ganda. Periksa identitas dan isi alasan verifikasi bila memang orang berbeda.'; end if;
   end if;
   k:='eligibility';
  else
   if v not in ('paid','rejected','pending') then raise exception 'Status pembayaran tidak sah.'; end if;
   k:='payment';
  end if;
  update ksh.registrations set data=jsonb_set(data,array[k],to_jsonb(v)) where id=objid;
  audit_details:=jsonb_build_object('registrationId',objid,'field',k,'before',reg->>k,'after',v,'note',left(coalesce(p->>'note',''),500));
 when 'draw' then
  if ev->>'status'<>'closed' or exists(select 1 from ksh.matches where event_id=eid) then raise exception 'Tutup pendaftaran sebelum drawing; drawing hanya sekali.'; end if;
  select array_agg(id order by random()) into ids from ksh.registrations where event_id=eid and ksh.official(data);
  n:=coalesce(cardinality(ids),0);if n<2 or n>128 then raise exception 'Drawing memerlukan 2–128 tim.'; end if;
  if jsonb_typeof(p->'order')='array' then
   select array_agg(value::uuid order by ord) into order_ids from jsonb_array_elements_text(p->'order') with ordinality as o(value,ord);
   if cardinality(order_ids) is distinct from n or not (order_ids@>ids and ids@>order_ids) then raise exception 'Urutan drawing tidak sah.'; end if;
   ids:=order_ids;
  end if;
  sz:=2;rounds:=1;while sz<n loop sz:=sz*2;rounds:=rounds+1;end loop;
  for rr in 1..rounds loop
   for ss in 1..(sz/(2^rr)::int) loop
    a_id:=null;b_id:=null;winner:=null;v:='pending';
    if rr=1 then a_id:=ids[cursor_i];cursor_i:=cursor_i+1;if ss>sz-n then b_id:=ids[cursor_i];cursor_i:=cursor_i+1;else v:='bye';winner:=a_id;end if;end if;
    mid:=gen_random_uuid();obj:=jsonb_build_object('id',mid,'eventId',eid,'round',rr,'slot',ss,'kind','main','a',a_id,'b',b_id,'scoreA',0,'scoreB',0,'penA',0,'penB',0,'sets','[]'::jsonb,'status',v,'winner',winner,'scheduled','','venue','');
    insert into ksh.matches values(mid,eid,obj);
   end loop;
  end loop;
  if (ev->>'third')::boolean and n>=4 then mid:=gen_random_uuid();insert into ksh.matches values(mid,eid,jsonb_build_object('id',mid,'eventId',eid,'round',rounds,'slot',2,'kind','third','a',null,'b',null,'scoreA',0,'scoreB',0,'penA',0,'penB',0,'sets','[]'::jsonb,'status','pending','winner',null,'scheduled','','venue',''));end if;
  for rec in select data from ksh.matches where event_id=eid and data->>'status'='bye' loop perform ksh.advance(eid,rec.data);end loop;
  update ksh.events set data=jsonb_set(data,'{status}','"running"') where id=eid;
 when 'score_reopen' then
  select data into mt from ksh.matches where id=objid and event_id=eid;
  note:=btrim(coalesce(p->>'note',''));
  if mt is null or mt->>'status'<>'final' or ev->>'status'='finished' or length(note) not between 5 and 500 then raise exception 'Hanya hasil final pada event berjalan yang dapat dikoreksi dengan alasan.';end if;
  if mt->>'kind'='main' then
   if exists(select 1 from ksh.matches where event_id=eid and (data->>'round')::int=(mt->>'round')::int+1 and ((data->>'kind'='main' and (data->>'slot')::int=((mt->>'slot')::int+1)/2) or data->>'kind'='third') and data->>'status'<>'pending') then raise exception 'Pertandingan berikutnya telah dimulai. Koreksi harus melalui prosedur sengketa.';end if;
   k:=case when (mt->>'slot')::int%2=1 then 'a' else 'b' end;
   update ksh.matches set data=jsonb_set(data,array[k],'null'::jsonb) where event_id=eid and (data->>'round')::int=(mt->>'round')::int+1 and ((data->>'kind'='main' and (data->>'slot')::int=((mt->>'slot')::int+1)/2) or data->>'kind'='third');
  end if;
  update ksh.matches set data=(data-'walkover')||jsonb_build_object('scoreA',0,'scoreB',0,'penA',0,'penB',0,'sets','[]'::jsonb,'winner',null,'status','pending','version',coalesce((mt->>'version')::int,0)+1) where id=objid;
  audit_details:=jsonb_build_object('matchId',objid,'before',mt,'note',note);
 when 'walkover' then
  select data into mt from ksh.matches where id=objid and event_id=eid;
  note:=btrim(coalesce(p->>'note',''));
  if mt is null or mt->>'status' not in ('pending','live') or mt->>'a' is null or mt->>'b' is null or coalesce(p->>'winner','') not in (mt->>'a',mt->>'b') or length(note) not between 5 and 500 then raise exception 'Walkover memerlukan pemenang dan alasan.';end if;
  obj:=mt||jsonb_build_object('scoreA',0,'scoreB',0,'penA',0,'penB',0,'sets','[]'::jsonb,'winner',p->>'winner','status','final','walkover',true);
  update ksh.matches set data=obj where id=objid;perform ksh.advance(eid,obj);
  audit_details:=jsonb_build_object('matchId',objid,'before',mt,'after',obj,'note',note);
 when 'schedule','score' then
  select data into mt from ksh.matches where id=objid and event_id=eid;
  if mt is null or mt->>'status' not in ('pending','live') then raise exception 'Pertandingan sudah terkunci.';end if;
  if p_action='schedule' then
   if coalesce(length(p->>'venue'),0) not between 1 and 150 or nullif(p->>'scheduled','') is null then raise exception 'Jadwal tidak sah.';end if;
   perform (p->>'scheduled')::timestamp;
   if exists(select 1 from ksh.matches where event_id=eid and id<>objid and data->>'status'<>'bye' and data->>'scheduled'=p->>'scheduled' and (lower(btrim(data->>'venue'))=lower(btrim(p->>'venue')) or (data->>'a' is not null and data->>'a' in (mt->>'a',mt->>'b')) or (data->>'b' is not null and data->>'b' in (mt->>'a',mt->>'b')))) then raise exception 'Benturan jadwal pada waktu yang sama.';end if;
   update ksh.matches set data=data||jsonb_build_object('scheduled',p->>'scheduled','venue',p->>'venue') where id=objid;
  else
   if mt->>'a' is null or mt->>'b' is null or jsonb_typeof(p->'final') is distinct from 'boolean' then raise exception 'Pertandingan belum siap.';end if;
   if coalesce((p->>'expectedVersion')::int,-1)<>coalesce((mt->>'version')::int,0) then raise exception 'Skor telah diubah operator lain. Muat ulang.';end if;
   is_final:=(p->>'final')::boolean;sa:=0;sb:=0;pa:=0;pb:=0;sets:='[]';
   if ev->>'sport'='voli' then
    sets:=p->'sets';n:=(ev->>'bestOf')::int;needed:=(n+1)/2;
    if jsonb_typeof(sets) is distinct from 'array' or jsonb_array_length(sets)>n then raise exception 'Jumlah set tidak sah.';end if;
    for st in select value from jsonb_array_elements(sets) loop
     ix:=ix+1;target:=case when ix=n then 15 else 25 end;
     if jsonb_typeof(st) is distinct from 'array' or jsonb_array_length(st)<>2 or sa=needed or sb=needed then raise exception 'Set tidak sah.';end if;
     x:=(st->>0)::int;y:=(st->>1)::int;
     if x is null or y is null or x not between 0 and 999 or y not between 0 and 999 then raise exception 'Skor tidak sah.';end if;
     complete:=(greatest(x,y)=target and least(x,y)<=target-2) or (greatest(x,y)>=target and abs(x-y)=2 and least(x,y)>=target-2);
     if complete then if x>y then sa:=sa+1;else sb:=sb+1;end if;
     elsif ix<>jsonb_array_length(sets) or is_final or greatest(x,y)>=target and abs(x-y)>=2 then raise exception 'Set belum selesai atau tidak sah.';end if;
    end loop;
    if is_final and sa<>needed and sb<>needed then raise exception 'Belum ada pemenang set.';end if;
   else
    sa:=(p->>'scoreA')::int;sb:=(p->>'scoreB')::int;pa:=coalesce((p->>'penA')::int,0);pb:=coalesce((p->>'penB')::int,0);
    if sa is null or sb is null or sa not between 0 and 999 or sb not between 0 and 999 or pa not between 0 and 999 or pb not between 0 and 999 then raise exception 'Skor tidak sah.';end if;
    if is_final and sa=sb and pa=pb then raise exception 'Skor seri memerlukan hasil penalti.';end if;
    if sa<>sb and (pa<>0 or pb<>0) then raise exception 'Penalti hanya untuk skor seri.';end if;
   end if;
   winner:=null;if is_final then winner:=(case when sa>sb or sa=sb and pa>pb then mt->>'a' else mt->>'b' end)::uuid;end if;
   obj:=mt||jsonb_build_object('scoreA',sa,'scoreB',sb,'penA',pa,'penB',pb,'sets',sets,'status',case when is_final then 'final' else 'live' end,'winner',winner,'version',coalesce((mt->>'version')::int,0)+1);
   update ksh.matches set data=obj where id=objid;if is_final then perform ksh.advance(eid,obj);end if; audit_details:=jsonb_build_object('matchId',objid,'before',mt,'after',obj);
  end if;
 when 'finance_add' then
  if objid is null or coalesce(p->>'type','') not in ('income','expense','budget','sponsor') or coalesce((p->>'amount')::bigint,0) not between 1 and 1000000000000 or coalesce(length(btrim(p->>'description')),0) not between 1 and 400 or nullif(p->>'date','') is null then raise exception 'Transaksi tidak sah.';end if;
  perform (p->>'date')::date;
  select jsonb_object_agg(key,value) into obj from jsonb_each(p) where key=any(array['id','eventId','type','amount','description','date']);
  insert into ksh.finance values(objid,eid,obj);
 when 'finance_delete' then
  note:=btrim(coalesce(p->>'note',''));
  if length(note) not between 5 and 500 then raise exception 'Alasan pembatalan transaksi diperlukan.';end if;
  select data into obj from ksh.finance where id=objid and event_id=eid;
  if not found or obj->>'void'='true' then raise exception 'Transaksi tidak ditemukan atau sudah dibatalkan.';end if;
  update ksh.finance set data=data||jsonb_build_object('void',true,'voidReason',note) where id=objid;
  audit_details:=jsonb_build_object('transactionId',objid,'before',obj,'note',note);
 when 'publication_save' then
  if objid is null or coalesce(length(btrim(p->>'title')),0) not between 1 and 120 or coalesce(length(btrim(p->>'content')),0) not between 1 and 3000 then raise exception 'Isi pengumuman tidak sah.';end if;
  insert into ksh.publications(id,event_id,title,content) values(objid,eid,btrim(p->>'title'),btrim(p->>'content')) on conflict(id) do update set title=excluded.title,content=excluded.content where ksh.publications.event_id=eid;
 when 'publication_delete' then delete from ksh.publications where id=objid and event_id=eid;
 when 'report_save' then
  if coalesce(length(p->>'narrative'),0)>12000 then raise exception 'Narasi terlalu panjang.';end if;
  insert into ksh.reports(event_id,narrative) values(eid,coalesce(p->>'narrative','')) on conflict(event_id) do update set narrative=excluded.narrative,updated_at=now();
 when 'staff_set' then
  v:=coalesce(p->>'role','');if v not in ('panitia','operator','none') then raise exception 'Peran tidak sah.';end if;
  if v='none' then delete from ksh.staff where event_id=eid and user_id=(p->>'userId')::uuid;
  else insert into ksh.staff values(eid,(p->>'userId')::uuid,v) on conflict(event_id,user_id) do update set role=excluded.role;end if;
 else raise exception 'Aksi tidak dikenal.';
 end case;
 insert into ksh.audit(event_id,actor,action,details) values(eid,u,p_action,audit_details);
 return jsonb_build_object('ok',true);
end$$;
create or replace function public.ksh_action(p_action text,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p jsonb:=p_payload; eid uuid; rid uuid; current_event jsonb; current_reg jsonb; current_match jsonb; result jsonb; deadline_value timestamptz; revision_deadline timestamptz; rev int; secret text; manage_secret text; legacy_action text:=p_action; isguest boolean:=ksh.is_guest(u); limits jsonb; extra jsonb; roster jsonb;
begin
 if u is null or not ksh.enabled(u) then raise exception 'Sesi tidak tersedia atau akun nonaktif.';end if;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>100000 then raise exception 'Payload tidak sah.';end if;
 if isguest and p_action not in ('guest_register','registration_update','registration_withdraw','document_attach') then raise exception 'Akses pengguna publik dibatasi.';end if;
 if p_action='register' and not ksh.is_admin(u) then raise exception 'Pendaftaran baru menggunakan formulir publik.';end if;
 if p_action='guest_register' and not isguest then raise exception 'Gunakan sesi pendaftaran publik.';end if;
 if p_action in ('register','guest_register') and not ksh.is_admin(u) and (exists(select 1 from ksh.staff where user_id=u) or exists(select 1 from ksh.managed_users where user_id=u)) then raise exception 'Gunakan formulir publik untuk official.';end if;

 if p_action='staff_set' and p->>'role'<>'none' and (ksh.is_guest((p->>'userId')::uuid) or not exists(select 1 from ksh.managed_users where user_id=(p->>'userId')::uuid and active)) then
  raise exception 'Pilih akun petugas yang aktif dari Manajemen pengguna.';
 end if;
 rid:=nullif(p->>'id','')::uuid;
 eid:=nullif(p->>'eventId','')::uuid;
 if p_action='event_save' then eid:=rid;
 elsif p_action in ('registration_update','registration_withdraw','verify','payment','document_attach') then select event_id into eid from ksh.registrations where id=rid;
 elsif p_action in ('score','score_reopen','walkover','schedule') then select event_id into eid from ksh.matches where id=rid;
 end if;
 if eid is not null then
  perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
  select data into current_event from ksh.events where id=eid;
 end if;

 if p_action='event_save' then
  if not ksh.is_admin(u) then raise exception 'Akses Admin Utama diperlukan.';end if;
  rev:=coalesce((current_event->>'revision')::int,0);
  if current_event is not null and coalesce((coalesce(p->>'expectedRevision',p->>'revision'))::int,-1)<>rev then raise exception 'Event diubah perangkat lain. Muat ulang data.';end if;
  if p ? 'registrationDeadline' then
   if nullif(p->>'registrationDeadline','') is not null and (p->>'registrationDeadline') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$' then raise exception 'Batas pendaftaran wajib mengandung zona waktu.';end if;
   deadline_value:=ksh.deadline(p);
  else deadline_value:=ksh.deadline(current_event);end if;
  if p ? 'revisionDeadline' then
   revision_deadline:=ksh.v16_timestamp(p->>'revisionDeadline');
  else revision_deadline:=ksh.v16_timestamp(current_event->>'revisionDeadline');end if;
  if p->>'status'='open' and (deadline_value is null or deadline_value<=clock_timestamp()) then raise exception 'Atur batas pendaftaran pada masa mendatang sebelum membuka event.';end if;
  if p->>'status'='open' and revision_deadline is not null and revision_deadline<deadline_value then raise exception 'Batas revisi tidak boleh lebih awal dari batas daftar saat pendaftaran dibuka.';end if;
  if p->>'sport'='futsal' then
   limits:=ksh.v14_limits(coalesce(p->'personnelLimits',current_event->'personnelLimits'));
   if exists(select 1 from ksh.registrations g where g.event_id=eid) and limits is distinct from ksh.v14_limits(current_event->'personnelLimits') then
    raise exception 'Batas personel terkunci setelah pendaftaran.';
   end if;
   if (p->>'maxPlayers')::int>99 and ((current_event->>'maxPlayers')::int is distinct from (p->>'maxPlayers')::int or current_event is null) then
    raise exception 'Maksimal 99 pemain karena nomor punggung wajib unik.';
   end if;
   if (p->>'maxOutside')::int>3 and ((current_event->>'maxOutside')::int is distinct from (p->>'maxOutside')::int or current_event is null) then
    raise exception 'Maksimal tiga pemain luar daerah untuk futsal.';
   end if;
  end if;
  result:=ksh.action_v10(p_action,p);
  update ksh.events set data=data||jsonb_build_object('registrationDeadline',deadline_value,'revisionDeadline',revision_deadline,'revision',rev+1)
   ||case when limits is not null then jsonb_build_object('personnelLimits',limits) else '{}'::jsonb end where id=eid;
  return result;
 end if;

 if p_action='guest_register' then
  secret:=p->>'receiptToken';manage_secret:=p->>'manageToken';
  if manage_secret is not null and (manage_secret !~ '^[0-9a-f]{64}$' or manage_secret=secret) then raise exception 'Tautan pengelolaan tidak sah.';end if;
  if secret is null or secret !~ '^[0-9a-f]{64}$' or rid is null or exists(select 1 from ksh.team_access_key_history k where k.token_hash=ksh.token_hash(secret)) then raise exception 'Tanda terima tidak sah.';end if;
  -- A retry of exactly the same receipt returns success even after deadline.
  if exists(select 1 from ksh.guest_receipts t join ksh.registrations g on g.id=t.registration_id where t.registration_id=rid and t.token_hash=ksh.token_hash(secret) and g.owner_id=u and g.event_id=eid) then return jsonb_build_object('ok',true,'repeated',true);end if;
  if exists(select 1 from ksh.registrations where id=rid) then raise exception 'Nomor registrasi sudah digunakan.';end if;
  -- One active team per guest session per event. Another team needs separate registration session.
  if exists(select 1 from ksh.registrations where owner_id=u and event_id=eid and data->>'eligibility'<>'withdrawn') then raise exception 'Sesi ini sudah digunakan untuk mendaftarkan tim pada event tersebut.';end if;
  legacy_action:='register';
  p:=p-'receiptToken'-'manageToken';
 end if;
 if p_action in ('register','guest_register','registration_update') then
  if p_action<>'registration_update' and (current_event is null or current_event->>'status'<>'open' or ksh.deadline(current_event) is null or ksh.deadline(current_event)<=clock_timestamp()) then raise exception 'Pendaftaran sudah ditutup atau batas waktu belum ditetapkan.';end if;
  if p_action='registration_update' and not ksh.v16_can_edit(rid,u) then raise exception 'Revisi roster terkunci. Periksa jadwal revisi atau hubungi Admin Utama.';end if;
  if not ksh.is_admin(u) and coalesce(p->>'contact','') !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'Isi nomor WhatsApp official yang valid.';end if;
 end if;
 if p_action in ('registration_update','registration_withdraw','verify','payment','document_attach') then
  select data into current_reg from ksh.registrations where id=rid;
  rev:=coalesce((current_reg->>'revision')::int,0);
  if p_action in ('registration_update','verify','payment','registration_withdraw') and coalesce((p->>'expectedRevision')::int,-1)<>rev then raise exception 'Pendaftaran telah berubah di perangkat lain. Muat ulang data.';end if;
 end if;
 if p_action in ('schedule','walkover','score_reopen') then
  select data into current_match from ksh.matches where id=rid;
  if coalesce((p->>'expectedVersion')::int,-1)<>coalesce((current_match->>'version')::int,0) then raise exception 'Pertandingan telah berubah di perangkat lain. Muat ulang.';end if;
 end if;
 if p_action='draw' and (
  ksh.v16_timestamp(current_event->>'revisionDeadline')>clock_timestamp()
  or exists(select 1 from ksh.team_revision_windows w join ksh.registrations g on g.id=w.registration_id where g.event_id=eid and g.data->>'eligibility' not in ('approved','withdrawn') and w.until_at>clock_timestamp())
 ) then raise exception 'Masih ada jadwal revisi aktif. Tutup jadwal revisi sebelum drawing.';end if;
 if p_action='draw' and current_event->>'status'='open' and ksh.deadline(current_event)<=clock_timestamp() then
  -- Effective cutoff is also materialized when panitia starts drawing.
  if not ksh.can_event(u,eid,array['panitia']) then raise exception 'Akses panitia diperlukan.';end if;
  update ksh.events set data=jsonb_set(data,'{status}','"closed"') where id=eid;
 end if;
 if p_action in ('register','guest_register','registration_update') and current_event->>'sport'='futsal' then
  -- Old records remain readable and verifiable. New V1.4 event registration or edits of V1.4 records must carry full metadata.
  if p->>'registrationFormat'='1.4' or current_event ? 'personnelLimits' or current_reg->>'registrationFormat'='1.4' then
   extra:=ksh.v14_roster(p,current_event);
  end if;
 end if;
 result:=ksh.action_v10(legacy_action,p);
 if extra is not null then
  -- Legacy roster writer generates athleteId and enforces quota/eligibility. Merge metadata by its preserved array order, in the same lock and transaction.
  select jsonb_agg(x.value||y.value order by x.ord) into roster
   from ksh.registrations g
   cross join lateral jsonb_array_elements(g.data->'players') with ordinality x(value,ord)
   cross join lateral jsonb_array_elements(extra->'playersMeta') with ordinality y(value,ord)
   where g.id=rid and y.ord=x.ord;
  if coalesce(jsonb_array_length(roster),0)<>jsonb_array_length(extra->'playersMeta') then raise exception 'Gagal menyimpan rincian roster.';end if;
  update ksh.registrations set data=data||(extra-'playersMeta')||jsonb_build_object('players',roster) where id=rid;
 end if;
 if p_action='guest_register' then
  insert into ksh.guest_receipts(registration_id,token_hash) values(rid,ksh.token_hash(secret));
  if manage_secret is not null then perform ksh.v15_issue_initial(rid,u,manage_secret);end if;
 end if;
 if p_action in ('register','guest_register','registration_update','registration_withdraw','verify','payment','document_attach') then
  update ksh.registrations set data=data||jsonb_build_object('revision',coalesce((data->>'revision')::int,coalesce(rev,0))+1) where id=rid;
 end if;
 if p_action='registration_update' then
  insert into ksh.audit(event_id,actor,action,details)
   select eid,u,'team_roster_updated',jsonb_build_object(
    'registrationId',rid,'previousRevision',rev,'newRevision',(g.data->>'revision')::int,
    'fields',coalesce((select jsonb_agg(field_name) from unnest(array['team','teamOrigin','manager','contact','paymentRef','players','personnel']) as names(field_name)
     where current_reg->field_name is distinct from g.data->field_name),'[]'::jsonb))
   from ksh.registrations g where g.id=rid;
 end if;
 if p_action in ('schedule','walkover') then
  update ksh.matches set data=data||jsonb_build_object('version',coalesce((data->>'version')::int,0)+1) where id=rid;
 end if;
 if p_action='score_reopen' and current_match->>'kind'='main' then
  update ksh.matches set data=data||jsonb_build_object('version',coalesce((data->>'version')::int,0)+1)
  where event_id=eid and (data->>'round')::int=(current_match->>'round')::int+1 and ((data->>'kind'='main' and (data->>'slot')::int=((current_match->>'slot')::int+1)/2) or data->>'kind'='third');
 end if;
 if p_action='draw' then update ksh.events set data=data||jsonb_build_object('revision',coalesce((data->>'revision')::int,0)+1) where id=eid;end if;
 return result;
end$$;
create or replace function public.ksh_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); j jsonb; es jsonb; managed jsonb; pref text; regs16 jsonb;
begin
 if not ksh.enabled(u) then raise exception 'Akun petugas nonaktif. Hubungi Admin Utama.';end if;
 j:=ksh.state_v10();
 select coalesce(jsonb_agg(
  (case when e.value->>'status'='open' and ksh.deadline(e.value) is not null and ksh.deadline(e.value)<=statement_timestamp()
    then e.value||'{"status":"closed","closedAutomatically":true}'::jsonb else e.value end)
  ||jsonb_build_object('registeredCount',q.n,'remainingSlots',greatest(0,(e.value->>'quota')::int-q.n))
 ),'[]'::jsonb) into es
 from jsonb_array_elements(j->'events') e(value)
 cross join lateral (select count(*)::int as n from ksh.registrations r where r.event_id=(e.value->>'id')::uuid and r.data->>'eligibility'<>'withdrawn') q;
 j:=j||jsonb_build_object('schemaVersion','1.2','rosterVersion','1.4','teamAccessVersion','1.5','serverNow',statement_timestamp(),'guest',ksh.is_guest(u),'events',es);
 if ksh.is_guest(u) then
  j:=j||jsonb_build_object(
   'teams',coalesce((select jsonb_agg(jsonb_build_object('id',r.value->>'teamId','name',r.value->>'team','manager',r.value->>'manager','contact',r.value->>'contact','owner',u))
    from jsonb_array_elements(j->'registrations') r(value) where r.value->>'canManage'='true'),'[]'::jsonb),
   'athletes',coalesce((select jsonb_agg(jsonb_build_object('id',p.value->>'athleteId','name',p.value->>'name','region',p.value->>'region','owner',u))
    from jsonb_array_elements(j->'registrations') r(value) cross join lateral jsonb_array_elements(case when r.value->>'canManage'='true' then r.value->'players' else '[]'::jsonb end) p(value)),'[]'::jsonb));
 end if;
 if ksh.is_admin(u) then
  select coalesce(jsonb_agg(jsonb_build_object('userId',m.user_id,'name',m.display_name,'email',a.email,'role',m.preferred_role,'active',m.active) order by m.created_at),'[]'::jsonb) into managed from ksh.managed_users m join auth.users a on a.id=m.user_id;
  j:=j||jsonb_build_object('managedUsers',managed);
 elsif j->>'role'='participant' and exists(select 1 from ksh.managed_users where user_id=u) then
  select preferred_role into pref from ksh.managed_users where user_id=u;
  -- Unassigned internal accounts have no access to events until assigned.
  j:=j||jsonb_build_object('role',pref,'events','[]'::jsonb,'registrations','[]'::jsonb,'matches','[]'::jsonb,'publications','[]'::jsonb);
 end if;
 -- Only enrich authorized roster rows, never public/other-team projections.
 select coalesce(jsonb_agg(case when ksh.is_admin(u) or ksh.can_manage_team(u,g.id) or ksh.can_event(u,g.event_id,array['panitia'])
  then r.value||jsonb_build_object('revisionUntil',w.until_at,'personSlots',
   coalesce((select jsonb_agg(jsonb_build_object('key',s.person_key,'role',s.person_role,'name',s.person_name,'athleteId',s.athlete_id,
    'photoPath',(select a.path from ksh.person_assets a where a.registration_id=g.id and a.person_key=s.person_key and a.kind='photo'),
    'identityPath',(select a.path from ksh.person_assets a where a.registration_id=g.id and a.person_key=s.person_key and a.kind='identity')))
    from ksh.v16_people(g.data) s),'[]'::jsonb))
  else r.value end order by r.ord),'[]'::jsonb) into regs16
 from jsonb_array_elements(j->'registrations') with ordinality r(value,ord)
 join ksh.registrations g on g.id=(r.value->>'id')::uuid left join ksh.team_revision_windows w on w.registration_id=g.id;
 return j||jsonb_build_object('identityVersion','1.6','registrations',regs16);
end$$;
revoke all on function ksh.action_v10(text,jsonb) from public,anon,authenticated;
revoke all on function public.ksh_state(),public.ksh_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.ksh_state() to anon,authenticated;
grant execute on function public.ksh_action(text,jsonb) to authenticated;
create or replace function public.ksh_document_access(p_name text,p_write boolean) returns boolean language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=auth.uid(); rid uuid; kind text; x record;
begin
 if u is null or not ksh.enabled(u) or p_name is null or p_name !~ '^[0-9a-f-]{36}/(identity/[0-9a-f-]{36}[.](pdf|jpg|png|webp)|payment/[0-9a-f-]{36}[.](pdf|jpg|png|webp|heic|heif|avif|gif|bmp|tiff))$' then return false; end if;
 begin rid:=split_part(p_name,'/',1)::uuid; perform split_part(split_part(p_name,'/',3),'.',1)::uuid; exception when invalid_text_representation then return false; end;
 kind:=split_part(p_name,'/',2);
 select g.owner_id,g.event_id,g.data,e.data as event_data into x from ksh.registrations g join ksh.events e on e.id=g.event_id where g.id=rid;
 if not found then return false;end if;
 if p_write then
  return (ksh.is_admin(u) or ksh.can_manage_team(u,rid)) and x.event_data->>'status' in ('open','closed') and x.data->>'eligibility'<>'withdrawn'
    and (case when kind='identity' then ksh.v16_can_edit(rid,u) else x.data->>'payment'<>'paid' end)
    and not exists(select 1 from ksh.matches m where m.event_id=x.event_id)
    and (select count(*) from storage.objects o where o.bucket_id='ksh-documents' and split_part(o.name,'/',1)=rid::text and split_part(o.name,'/',2)=split_part(p_name,'/',2) and o.name<>p_name)<20;
 end if;
 return ksh.is_admin(u) or ksh.can_manage_team(u,rid) or (kind='identity' and ksh.can_event(u,x.event_id,array['panitia']));
end$$;
revoke all on function public.ksh_document_access(text,boolean) from public,anon,authenticated;
grant execute on function public.ksh_document_access(text,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
