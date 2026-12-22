-- KOMPAK V2.0: additive migration after V1.7; no production rows rewritten or deleted.
begin;
do $$begin
 if to_regclass('ksh.refunds') is null or to_regprocedure('public.ksh_public_pulse()') is null
 or not (coalesce(pg_get_functiondef(to_regprocedure('public.ksh_state()')) like '%lifecycleVersion%1.7%',false) or to_regclass('ksh.v20_match') is not null)
 then raise exception 'Database harus V1.7 dahulu.';end if;
end$$;
create table if not exists ksh.v20_brand(id boolean primary key default true check(id),data jsonb not null default '{}',revision int not null default 0);
create table if not exists ksh.v20_event(event_id uuid primary key references ksh.events(id),data jsonb not null default '{}',revision int not null default 0);
create table if not exists ksh.v20_team(registration_id uuid primary key references ksh.registrations(id),event_id uuid not null references ksh.events(id),data jsonb not null default '{}',revision int not null default 0);
create table if not exists ksh.v20_match(match_id uuid primary key references ksh.matches(id),event_id uuid not null references ksh.events(id),data jsonb not null default '{}',revision int not null default 0);
create table if not exists ksh.v20_incident(id uuid primary key,match_id uuid not null references ksh.matches(id),event_id uuid not null references ksh.events(id),registration_id uuid not null references ksh.registrations(id),athlete_id text not null,jersey text,player_name text not null,kind text not null check(kind in ('goal','own_goal','yellow','red')),minute int not null check(minute between 0 and 180),created_at timestamptz not null default clock_timestamp(),actor uuid not null references auth.users(id),voided_at timestamptz,void_reason text,voided_by uuid references auth.users(id));
create table if not exists ksh.v20_discipline(event_id uuid not null references ksh.events(id),registration_id uuid not null references ksh.registrations(id),athlete_id text not null,suspended boolean not null,reason text not null,revision int not null default 1,primary key(registration_id,athlete_id));
create index if not exists ksh_v20_team_event on ksh.v20_team(event_id);
create index if not exists ksh_v20_match_event on ksh.v20_match(event_id);
create index if not exists ksh_v20_incident_match on ksh.v20_incident(match_id,created_at);
create index if not exists ksh_v20_incident_event on ksh.v20_incident(event_id,registration_id,athlete_id) where voided_at is null;
create index if not exists ksh_v20_discipline_event on ksh.v20_discipline(event_id);
alter table ksh.v20_brand enable row level security;
alter table ksh.v20_event enable row level security;
alter table ksh.v20_team enable row level security;
alter table ksh.v20_match enable row level security;
alter table ksh.v20_incident enable row level security;
alter table ksh.v20_discipline enable row level security;
revoke all on ksh.v20_brand,ksh.v20_event,ksh.v20_team,ksh.v20_match,ksh.v20_incident,ksh.v20_discipline from public,anon,authenticated;

-- Only deliberately public images belong here. Identity and payment buckets remain private.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ksh-public-media','ksh-public-media',false,2097152,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=2097152,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
create or replace function public.ksh_v20_media_allowed(p_name text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); target uuid; kind text; e jsonb; r jsonb;
begin
 if u is null or not ksh.enabled(u) or p_name is null or p_name !~ '^[0-9a-f-]{36}/(brand|poster|logo|team-photo)/[0-9a-f-]{36}\.(jpg|png|webp)$' then return false;end if;
 target:=split_part(p_name,'/',1)::uuid;kind:=split_part(p_name,'/',2);
 if kind='brand' then return ksh.is_admin(u) and target='00000000-0000-4000-8000-000000000001'::uuid;end if;
 if kind='poster' then
  select data into e from ksh.events where id=target;
  return coalesce(ksh.is_admin(u) and not(e?'archivedAt') and e->>'status' not in ('cancelled','finished'),false);
 end if;
 select g.data,v.data into r,e from ksh.registrations g join ksh.events v on v.id=g.event_id where g.id=target;
 return coalesce((ksh.is_admin(u) or ksh.can_manage_team(u,target)) and not(e?'archivedAt') and e->>'status' in ('open','closed','running','postponed') and r->>'eligibility'<>'withdrawn',false);
 exception when invalid_text_representation then return false;
end$$;
revoke all on function public.ksh_v20_media_allowed(text) from public,anon,authenticated;
grant execute on function public.ksh_v20_media_allowed(text) to authenticated;
drop policy if exists ksh_v20_media_insert on storage.objects;
create policy ksh_v20_media_insert on storage.objects for insert to authenticated with check(bucket_id='ksh-public-media' and public.ksh_v20_media_allowed(name));
-- The bucket is private. Only currently attached, publishable images may be proxied by Pages.
create or replace function public.ksh_v20_media_public(p_name text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare target uuid;kind text;
begin
 if p_name is null or p_name !~ '^[0-9a-f-]{36}/(brand|poster|logo|team-photo)/[0-9a-f-]{36}\.(jpg|png|webp)$' then return false;end if;
 target:=split_part(p_name,'/',1)::uuid;kind:=split_part(p_name,'/',2);
 if kind='brand' then return target='00000000-0000-4000-8000-000000000001'::uuid and exists(select 1 from ksh.v20_brand where id=true and data->>'logo'=p_name);end if;
 if kind='poster' then return exists(select 1 from ksh.v20_event v join ksh.events e on e.id=v.event_id where v.event_id=target and v.data->>'poster'=p_name and e.data->>'status'<>'draft');end if;
 return exists(select 1 from ksh.v20_team v join ksh.registrations r on r.id=v.registration_id join ksh.events e on e.id=v.event_id where v.registration_id=target and v.data->>kind=p_name and ksh.official(r.data) and e.data->>'status'<>'draft');
 exception when invalid_text_representation then return false;
end$$;
revoke all on function public.ksh_v20_media_public(text) from public,anon,authenticated;
grant execute on function public.ksh_v20_media_public(text) to anon,authenticated;


create or replace function ksh.v20_settings(eid uuid) returns jsonb language sql stable set search_path='' as $$
 select '{"duration":30,"gap":10,"rest":20,"yellowLimit":2}'::jsonb||coalesce((select data->'settings' from ksh.v20_event where event_id=eid),'{}'::jsonb)
$$;
create or replace function ksh.v20_roster(rid uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p->>'athleteId','name',p->>'name','jersey',p->>'jerseyNumber','position',p->>'position') order by nullif(p->>'jerseyNumber','')::int nulls last,p->>'name'),'[]'::jsonb)
 from ksh.registrations g cross join lateral jsonb_array_elements(g.data->'players') p where g.id=rid and nullif(p->>'athleteId','') is not null
$$;
create or replace function ksh.v20_score(mid uuid,mt jsonb) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('scoreA',count(*) filter(where (kind='goal' and registration_id::text=mt->>'a') or (kind='own_goal' and registration_id::text=mt->>'b')),
 'scoreB',count(*) filter(where (kind='goal' and registration_id::text=mt->>'b') or (kind='own_goal' and registration_id::text=mt->>'a')))
 from ksh.v20_incident where match_id=mid and voided_at is null
$$;
-- Match times are local WIB. Compare intervals, not just identical clock times.
create or replace function ksh.v20_check_schedule(eid uuid, rows jsonb) returns void language plpgsql set search_path='' as $$
declare cfg jsonb:=ksh.v20_settings(eid); e jsonb; a record;b record; restint interval;
begin
 select data into e from ksh.events where id=eid;
 restint:=make_interval(mins=>(cfg->>'rest')::int);
 if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) not between 1 and 128 then raise exception 'Daftar jadwal tidak sah.';end if;
 if (select count(distinct x->>'id') from jsonb_array_elements(rows)x)<>jsonb_array_length(rows) then raise exception 'Jadwal ganda.';end if;
 -- Include the unchanged matches too, but only validate pairs affected by the new schedule.
 for a in
 select m.id,m.data,d.value as change,coalesce(d.value->>'scheduled',m.data->>'scheduled') as at_text,
 coalesce(d.value->>'venue',m.data->>'venue') as venue,coalesce((d.value->>'duration')::int,(m.data->>'duration')::int,(cfg->>'duration')::int) as dur
 from ksh.matches m join jsonb_array_elements(rows)d(value) on m.id::text=d.value->>'id' where m.event_id=eid
 loop
  if a.data->>'status' not in ('pending','live') or coalesce((a.change->>'expectedVersion')::int,-1)<>coalesce((a.data->>'version')::int,0) then raise exception 'Jadwal berubah atau laga terkunci. Muat ulang.';end if;
  if a.at_text is null or a.at_text !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$' or length(btrim(coalesce(a.venue,''))) not between 1 and 150 or a.dur not between 5 and 180 then raise exception 'Jadwal, lapangan atau durasi tidak sah.';end if;
  if nullif(e->>'start','') is not null and a.at_text::timestamp::date<(e->>'start')::date or nullif(e->>'end','') is not null and (a.at_text::timestamp+make_interval(mins=>a.dur))::date>(e->>'end')::date then raise exception 'Jadwal di luar tanggal event.';end if;
  for b in select m.id,m.data,coalesce(d.value->>'scheduled',m.data->>'scheduled') as at_text,
   coalesce(d.value->>'venue',m.data->>'venue') as venue,coalesce((d.value->>'duration')::int,(m.data->>'duration')::int,(cfg->>'duration')::int) as dur
   from ksh.matches m left join jsonb_array_elements(rows)d(value) on m.id::text=d.value->>'id'
   where m.event_id=eid and m.id<>a.id and m.data->>'status'<>'bye'
  loop
   if nullif(b.at_text,'') is null then continue;end if;
   if lower(btrim(a.venue))=lower(btrim(b.venue)) and tsrange(a.at_text::timestamp,a.at_text::timestamp+make_interval(mins=>a.dur+(cfg->>'gap')::int),'[)') && tsrange(b.at_text::timestamp,b.at_text::timestamp+make_interval(mins=>b.dur+(cfg->>'gap')::int),'[)') then raise exception 'Bentrok penggunaan lapangan.';end if;
   if (a.data->>'a' in (b.data->>'a',b.data->>'b') or a.data->>'b' in (b.data->>'a',b.data->>'b')) and tsrange(a.at_text::timestamp,a.at_text::timestamp+make_interval(mins=>a.dur)+restint,'[)') && tsrange(b.at_text::timestamp,b.at_text::timestamp+make_interval(mins=>b.dur)+restint,'[)') then raise exception 'Bentrok jadwal atau waktu istirahat tim.';end if;
   -- Conservative: every later round begins after all matches in the preceding round.
   if (a.data->>'round')::int>(b.data->>'round')::int and a.at_text::timestamp<b.at_text::timestamp+make_interval(mins=>b.dur)+restint
   or (a.data->>'round')::int<(b.data->>'round')::int and b.at_text::timestamp<a.at_text::timestamp+make_interval(mins=>a.dur)+restint then raise exception 'Urutan babak atau waktu istirahat tidak terpenuhi.';end if;
   -- Referee / supervisor / table officer names must not overlap across matches.
   if tsrange(a.at_text::timestamp,a.at_text::timestamp+make_interval(mins=>a.dur),'[)') && tsrange(b.at_text::timestamp,b.at_text::timestamp+make_interval(mins=>b.dur),'[)') and exists(
    select 1 from ksh.v20_match ma join ksh.v20_match mb on mb.match_id=b.id
    cross join lateral jsonb_each_text(coalesce(ma.data->'assignment','{}')) x
    cross join lateral jsonb_each_text(coalesce(mb.data->'assignment','{}')) y
    where ma.match_id=a.id and nullif(btrim(x.value),'') is not null and lower(btrim(x.value))=lower(btrim(y.value))
   ) then raise exception 'Bentrok penugasan perangkat pertandingan.';end if;
  end loop;
 end loop;
 if (select count(*) from ksh.matches m where m.event_id=eid and m.id::text in (select x->>'id' from jsonb_array_elements(rows)x))<>jsonb_array_length(rows) then raise exception 'Jadwal berisi pertandingan event lain.';end if;
end$$;

create or replace function ksh.v17_action(p_action text,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
 if p_action in ('event_save','event_lifecycle') then eid:=rid;
 elsif p_action in ('registration_update','registration_withdraw','verify','payment','document_attach','refund_add') then select event_id into eid from ksh.registrations where id=rid;
 elsif p_action in ('score','score_reopen','walkover','schedule') then select event_id into eid from ksh.matches where id=rid;
 elsif p_action='finance_delete' then select event_id into eid from ksh.finance where id=rid;
 elsif p_action='refund_void' then select event_id into eid from ksh.refunds where id=rid;
 end if;
 if eid is not null then
  perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
  select data into current_event from ksh.events where id=eid;
 end if;

 -- Resolve and lock before testing lifecycle, so concurrent operations cannot slip past postponement/cancellation.
 if p_action='event_lifecycle' then return ksh.v17_lifecycle(eid,u,p);end if;
 if p_action in ('refund_add','refund_void') then return ksh.v17_refund(eid,u,p_action,p);end if;
 -- Exact retry of a committed attachment is read-only, even if the event was subsequently closed.
 if p_action='document_attach' and (ksh.is_admin(u) or ksh.can_manage_team(u,rid))
  and exists(select 1 from ksh.documents d where d.registration_id=rid and d.path=p->>'path') then
  return jsonb_build_object('ok',true,'repeated',true);
 end if;
 if p_action not in ('guest_register','event_save','finance_add','finance_delete','report_save','publication_save','publication_delete','staff_set')
  and (current_event->>'status' in ('postponed','cancelled') or current_event ? 'archivedAt') then
  raise exception 'Event sedang ditunda, dibatalkan, atau diarsipkan. Perubahan operasional terkunci.';
 end if;
 if p_action='draw' and current_event->>'lifecyclePhase'='postponed' then raise exception 'Aktifkan kembali event yang ditunda sebelum drawing.';end if;
 if p_action in ('score','score_reopen','walkover','schedule') and current_event->>'status' is distinct from 'running' then raise exception 'Pertandingan tidak aktif. Muat ulang status event.';end if;
 if p_action='event_save' then
  if current_event->>'status' in ('postponed','cancelled') or current_event->>'lifecyclePhase'='postponed' or current_event ? 'archivedAt' then raise exception 'Gunakan menu pengelolaan status event, bukan edit biasa.';end if;
  if current_event is null and exists(select 1 from ksh.audit where action='event_deleted' and details->>'deletedEventId'=eid::text) then raise exception 'ID event telah dihapus.';end if;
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
   ||case when limits is not null then jsonb_build_object('personnelLimits',limits) else '{}'::jsonb end
   ||case when current_event ? 'lifecycleNotice' then jsonb_build_object('lifecycleNotice',current_event->'lifecycleNotice') else '{}'::jsonb end where id=eid;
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
  if p_action<>'registration_update' and (current_event is null or current_event->>'status'<>'open' or current_event ? 'archivedAt' or ksh.deadline(current_event) is null or ksh.deadline(current_event)<=clock_timestamp()) then raise exception 'Pendaftaran sudah ditutup atau batas waktu belum ditetapkan.';end if;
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

create or replace function ksh.v17_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); j jsonb; es jsonb; managed jsonb; pref text; regs16 jsonb; regs17 jsonb; refunds17 jsonb;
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
 select coalesce(jsonb_agg(case when ksh.is_admin(u) or ksh.can_manage_team(u,g.id)
   then r.value||jsonb_build_object('refundAmount',coalesce((select sum(f.amount) from ksh.refunds f where f.registration_id=g.id and f.voided_at is null),0))
   else r.value end order by r.ord),'[]'::jsonb) into regs17
 from jsonb_array_elements(regs16) with ordinality r(value,ord)
 join ksh.registrations g on g.id=(r.value->>'id')::uuid;
 select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'eventId',f.event_id,'registrationId',f.registration_id,'amount',f.amount,
  'date',f.refund_date,'reference',f.reference,'note',f.note,'voidedAt',f.voided_at,'voidReason',f.void_reason) order by f.created_at desc),'[]') into refunds17
 from ksh.refunds f where ksh.is_admin(u);
 return j||jsonb_build_object('identityVersion','1.6','lifecycleVersion','1.7','registrations',regs17,'refunds',refunds17);
end$$;

create or replace function ksh.v17_public_pulse() returns jsonb
 language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version','1.7','digest',md5(
 coalesce((select string_agg(e.id::text||e.data::text||case when e.data->>'status'='open' and ksh.deadline(e.data)<=statement_timestamp() then 'closed' else '' end,'|' order by e.id)
  from ksh.events e where e.data->>'status'<>'draft' and e.data->>'sport'='futsal'),'')||'#'||
 coalesce((select string_agg(x.eid::text||':'||x.n::text||':'||coalesce(x.teams,''),'|' order by x.eid) from
  (select r.event_id eid,count(*) filter(where r.data->>'eligibility'<>'withdrawn') n,
    string_agg(r.id::text||':'||(r.data->>'team'),'|' order by r.id) filter(where ksh.official(r.data)) teams
   from ksh.registrations r join ksh.events e on e.id=r.event_id where e.data->>'status'<>'draft' and e.data->>'sport'='futsal' group by r.event_id)x),'')||'#'||
 coalesce((select string_agg(m.id::text||m.data::text,'|' order by m.id) from ksh.matches m join ksh.events e on e.id=m.event_id where e.data->>'status'<>'draft' and e.data->>'sport'='futsal'),'')||'#'||
 coalesce((select string_agg(p.id::text||p.title||p.content,'|' order by p.id) from ksh.publications p join ksh.events e on e.id=p.event_id where e.data->>'status'<>'draft' and e.data->>'sport'='futsal'),'')
 ))
$$;

create or replace function public.ksh_v20_action(p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();p jsonb:=p_payload; eid uuid;rid uuid;mid uuid;oid uuid; e jsonb; r jsonb; mt jsonb; d jsonb:='{}'; rev int:=0; cfg jsonb; is_admin boolean; is_staff boolean; is_operator boolean; actor_player text; player jsonb; kind text; path text; note text; lineup jsonb; checked jsonb; side text; incident_id uuid; incident ksh.v20_incident%rowtype; item jsonb; active_players text[]; starters int; total int; score jsonb; duties jsonb; prev jsonb; drow ksh.v20_discipline%rowtype; lockkey text; result jsonb; expected int;
begin
 if u is null or not ksh.enabled(u) or jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>200000 then raise exception 'Sesi atau payload tidak sah.';end if;
 is_admin:=ksh.is_admin(u);expected:=coalesce((p->>'expectedRevision')::int,-1);note:=btrim(coalesce(p->>'note',''));
 if p_action='brand_save' or p_action in ('media_attach','media_remove') and p->>'kind'='brand' then
  if not is_admin then raise exception 'Hanya Admin Utama.';end if;
  perform pg_advisory_xact_lock(hashtextextended('ksh-v20-brand',0));
  select data,revision into d,rev from ksh.v20_brand where id=true;
  d:=coalesce(d,'{}');rev:=coalesce(rev,0);
  if p_action='media_attach' and d->>'logo'=p->>'path' then return '{"ok":true,"repeated":true}';end if;
  if expected<>rev then raise exception 'Identitas organisasi diubah perangkat lain. Muat ulang.';end if;
  if p_action='brand_save' then
   if coalesce(p->>'palette','') not in ('green','navy','maroon') then raise exception 'Palet warna tidak sah.';end if;
   d:=d||jsonb_build_object('palette',p->>'palette');
  elsif p_action='media_remove' then d:=d-'logo';
  else
   path:=p->>'path';
   if p->'consent' is distinct from 'true'::jsonb or not coalesce(public.ksh_v20_media_allowed(path),false) or split_part(path,'/',2)<>'brand' or not exists(select 1 from storage.objects where bucket_id='ksh-public-media' and name=path) then raise exception 'Logo tidak tersedia atau persetujuan publik wajib.';end if;
   d:=d||jsonb_build_object('logo',path);
  end if;
  insert into ksh.v20_brand(id,data,revision) values(true,d,rev+1) on conflict(id) do update set data=excluded.data,revision=excluded.revision;
  insert into ksh.audit(event_id,actor,action,details) values(null,u,'v20_'||p_action,jsonb_build_object('scope','brand','revision',rev+1));return '{"ok":true}';
 end if;

 if p_action in ('media_attach','media_remove') and p->>'kind' in ('logo','team-photo') or p_action='discipline_save' then
  rid:=(p->>'id')::uuid;select event_id into eid from ksh.registrations where id=rid;
 elsif p_action in ('assign_match','lineup_save','checkin','match_start','match_phase','incident_add','incident_void','match_finalize') then
  mid:=(p->>'id')::uuid;select event_id into eid from ksh.matches where id=mid;
 else eid:=(p->>'eventId')::uuid;end if;
 if eid is null then raise exception 'Event tidak ditemukan.';end if;
 perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
 select data into e from ksh.events where id=eid;
 if e is null or e->>'sport'<>'futsal' then raise exception 'Event futsal tidak ditemukan.';end if;
 if p_action<>'media_remove' and (e ? 'archivedAt' or e->>'status'='cancelled' or (e->>'status'='finished' and p_action<>'award_save')) then raise exception 'Event terkunci.';end if;
 is_staff:=ksh.can_event(u,eid,array['panitia']);is_operator:=ksh.can_event(u,eid,array['panitia','operator']);
 if rid is not null then select data into r from ksh.registrations where id=rid and event_id=eid;end if;
 if p_action in ('media_attach','media_remove') then
  kind:=p->>'kind';path:=p->>'path';
  if kind='poster' then
   if not is_admin then raise exception 'Hanya Admin Utama.';end if;
   select data,revision into d,rev from ksh.v20_event where event_id=eid;
   oid:=eid;
  elsif kind in ('logo','team-photo') then
   if not(is_admin or ksh.can_manage_team(u,rid)) or r is null or (r->>'eligibility'='withdrawn' and p_action<>'media_remove') then raise exception 'Akses profil tim ditolak.';end if;
   select data,revision into d,rev from ksh.v20_team where registration_id=rid;
   oid:=rid;
  else raise exception 'Jenis gambar tidak sah.';end if;
  d:=coalesce(d,'{}');rev:=coalesce(rev,0);
  if p_action='media_attach' and d->>kind=path then return '{"ok":true,"repeated":true}';end if;
  if expected<>rev then raise exception 'Profil diubah perangkat lain. Muat ulang.';end if;
  if p_action='media_remove' then d:=d-kind;
  else
   if p->'consent' is distinct from 'true'::jsonb or not coalesce(public.ksh_v20_media_allowed(path),false) or split_part(path,'/',1)<>oid::text or split_part(path,'/',2)<>kind or not exists(select 1 from storage.objects where bucket_id='ksh-public-media' and name=path) then raise exception 'Gambar tidak tersedia atau persetujuan publik wajib.';end if;
   d:=d||jsonb_build_object(kind,path);
  end if;
  if kind='poster' then insert into ksh.v20_event(event_id,data,revision) values(eid,d,rev+1) on conflict(event_id) do update set data=excluded.data,revision=excluded.revision;
  else insert into ksh.v20_team(registration_id,event_id,data,revision) values(rid,eid,d,rev+1) on conflict(registration_id) do update set data=excluded.data,revision=excluded.revision;end if;
 elsif p_action in ('settings_save','meeting_save','attendance_save','award_save') then
  if not is_staff or (p_action in ('settings_save','award_save') and not is_admin) then raise exception 'Akses petugas diperlukan.';end if;
  select data,revision into d,rev from ksh.v20_event where event_id=eid;d:=coalesce(d,'{}');rev:=coalesce(rev,0);
  if expected<>rev then raise exception 'Data event diubah perangkat lain. Muat ulang.';end if;
  if p_action='settings_save' then
   if coalesce((p->>'duration')::int,0) not between 5 and 180 or coalesce((p->>'gap')::int,-1) not between 0 and 120 or coalesce((p->>'rest')::int,-1) not between 0 and 240 or coalesce((p->>'yellowLimit')::int,-1) not between 0 and 10 then raise exception 'Pengaturan waktu atau kartu tidak sah.';end if;
   if exists(select 1 from ksh.matches where event_id=eid and nullif(data->>'scheduled','') is not null) and ((ksh.v20_settings(eid)->>'duration')::int<>(p->>'duration')::int or (ksh.v20_settings(eid)->>'gap')::int<>(p->>'gap')::int or (ksh.v20_settings(eid)->>'rest')::int<>(p->>'rest')::int) then raise exception 'Pengaturan durasi/istirahat terkunci setelah jadwal dibuat.';end if;
   d:=d||jsonb_build_object('settings',jsonb_build_object('duration',(p->>'duration')::int,'gap',(p->>'gap')::int,'rest',(p->>'rest')::int,'yellowLimit',(p->>'yellowLimit')::int));
  elsif p_action='meeting_save' then
   if coalesce(p->>'scheduled','') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' or length(btrim(coalesce(p->>'venue',''))) not between 1 and 150 or length(coalesce(p->>'agenda',''))>4000 or length(coalesce(p->>'decisions',''))>8000 then raise exception 'Rincian technical meeting tidak sah.';end if;
   perform (p->>'scheduled')::timestamp;
   d:=d||jsonb_build_object('meeting',jsonb_build_object('scheduled',p->>'scheduled','venue',p->>'venue','agenda',p->>'agenda','decisions',p->>'decisions'));
  elsif p_action='attendance_save' then
   rid:=(p->>'registrationId')::uuid;
   if not exists(select 1 from ksh.registrations g where g.id=rid and g.event_id=eid and ksh.official(g.data)) or p->>'attendance' not in ('present','absent','delegate') or length(coalesce(p->>'representative',''))>100 then raise exception 'Daftar hadir tidak sah.';end if;
   d:=d||jsonb_build_object('attendance',coalesce(d->'attendance','{}')||jsonb_build_object(rid::text,jsonb_build_object('status',p->>'attendance','representative',p->>'representative','at',clock_timestamp())));
  else
   if e->>'status'<>'finished' or length(coalesce(p->>'bestPlayer',''))>120 or length(coalesce(p->>'bestKeeper',''))>120 or length(coalesce(p->>'fairPlay',''))>120 then raise exception 'Penghargaan dicatat setelah event selesai.';end if;
   d:=d||jsonb_build_object('awards',jsonb_build_object('bestPlayer',p->>'bestPlayer','bestKeeper',p->>'bestKeeper','fairPlay',p->>'fairPlay'));
  end if;
  insert into ksh.v20_event(event_id,data,revision) values(eid,d,rev+1) on conflict(event_id) do update set data=excluded.data,revision=excluded.revision;
 elsif p_action='schedule_batch' then
  if not is_staff or e->>'status'<>'running' or e->>'lifecyclePhase'='postponed' then raise exception 'Hanya panitia event berjalan.';end if;
  perform ksh.v20_check_schedule(eid,p->'rows');
  for item in select value from jsonb_array_elements(p->'rows') loop
   update ksh.matches set data=data||jsonb_build_object('scheduled',item->>'scheduled','venue',item->>'venue','duration',(item->>'duration')::int,'version',coalesce((data->>'version')::int,0)+1) where id=(item->>'id')::uuid and event_id=eid;
  end loop;
 elsif p_action='discipline_save' then
  if not is_staff or e->>'lifecyclePhase'='postponed' or length(note) not between 5 and 500 or jsonb_typeof(p->'suspended') is distinct from 'boolean' then raise exception 'Keputusan disiplin memerlukan panitia dan alasan.';end if;
  actor_player:=p->>'playerId';
  if not exists(select 1 from jsonb_array_elements(ksh.v20_roster(rid)) v where v->>'id'=actor_player) then raise exception 'Pemain tidak terdaftar.';end if;
  select * into drow from ksh.v20_discipline where registration_id=rid and athlete_id=actor_player;
  rev:=coalesce(drow.revision,0);if expected<>rev then raise exception 'Keputusan disiplin berubah. Muat ulang.';end if;
  insert into ksh.v20_discipline(event_id,registration_id,athlete_id,suspended,reason,revision) values(eid,rid,actor_player,(p->>'suspended')::boolean,note,rev+1) on conflict(registration_id,athlete_id) do update set suspended=excluded.suspended,reason=excluded.reason,revision=excluded.revision;
 elsif mid is not null then
  if e->>'status'<>'running' or e->>'lifecyclePhase'='postponed' then raise exception 'Pertandingan tidak aktif.';end if;
  select data into mt from ksh.matches where id=mid and event_id=eid;
  if mt is null or mt->>'status' not in ('pending','live') then raise exception 'Pertandingan terkunci.';end if;
  select data,revision into d,rev from ksh.v20_match where match_id=mid;d:=coalesce(d,'{}');rev:=coalesce(rev,0);
  -- Exact retry for incident recorded before a timeout (even if revision has advanced).
  if p_action='incident_add' and is_operator then
   incident_id:=(p->>'incidentId')::uuid;
   select * into incident from ksh.v20_incident where id=incident_id;
   if found then
    if incident.match_id=mid and incident.registration_id::text=p->>'registrationId' and incident.athlete_id=p->>'playerId' and incident.kind=p->>'kind' and incident.minute=(p->>'minute')::int and incident.voided_at is null then return '{"ok":true,"repeated":true}';end if;
    raise exception 'ID kejadian sudah digunakan.';
   end if;
  end if;
  if expected<>rev then raise exception 'Match Center diubah perangkat lain. Muat ulang.';end if;
  if p_action='assign_match' then
   if not is_staff then raise exception 'Akses panitia diperlukan.';end if;
   duties:=jsonb_build_object('referee1',btrim(coalesce(p->>'referee1','')),'referee2',btrim(coalesce(p->>'referee2','')),'supervisor',btrim(coalesce(p->>'supervisor','')),'desk',btrim(coalesce(p->>'desk','')));
   if exists(select 1 from jsonb_each_text(duties) x where length(x.value)>100) or (select count(distinct lower(value)) from jsonb_each_text(duties) where value<>'')<>(select count(*) from jsonb_each_text(duties) where value<>'') then raise exception 'Nama perangkat ganda atau terlalu panjang.';end if;
   if nullif(mt->>'scheduled','') is not null and exists(
    select 1 from ksh.v20_match om join ksh.matches m on m.id=om.match_id
    cross join lateral jsonb_each_text(coalesce(om.data->'assignment','{}')) x cross join lateral jsonb_each_text(duties) y
    where om.event_id=eid and om.match_id<>mid and nullif(m.data->>'scheduled','') is not null and x.value<>'' and lower(x.value)=lower(y.value)
    and tsrange((mt->>'scheduled')::timestamp,(mt->>'scheduled')::timestamp+make_interval(mins=>coalesce((mt->>'duration')::int,(ksh.v20_settings(eid)->>'duration')::int)),'[)') && tsrange((m.data->>'scheduled')::timestamp,(m.data->>'scheduled')::timestamp+make_interval(mins=>coalesce((m.data->>'duration')::int,(ksh.v20_settings(eid)->>'duration')::int)),'[)')
   ) then raise exception 'Perangkat pertandingan bentrok jadwal.';end if;
   d:=d||jsonb_build_object('assignment',duties);
  elsif p_action in ('lineup_save','checkin') then
   rid:=(p->>'registrationId')::uuid;
   if rid is null or not coalesce(rid::text in (mt->>'a',mt->>'b'),false) or not (is_operator or ksh.can_manage_team(u,rid)) then raise exception 'Tim tidak berhak pada laga ini.';end if;
   if mt->>'status'<>'pending' then raise exception 'DSP terkunci setelah laga dimulai.';end if;
   if p_action='lineup_save' then
    lineup:=p->'lineup';
    if jsonb_typeof(lineup) is distinct from 'array' or jsonb_array_length(lineup) not between least(5,(e->>'minPlayers')::int) and (e->>'maxPlayers')::int then raise exception 'Jumlah DSP tidak sah.';end if;
    total:=jsonb_array_length(lineup);
    select count(*) filter(where (v->>'starter')::boolean),array_agg(v->>'playerId') into starters,active_players from jsonb_array_elements(lineup)v;
    if starters<>least(5,total) or (select count(distinct x) from unnest(active_players)x)<>total or exists(select 1 from jsonb_array_elements(lineup)v where jsonb_typeof(v->'starter') is distinct from 'boolean' or not exists(select 1 from jsonb_array_elements(ksh.v20_roster(rid)) q where q->>'id'=v->>'playerId') or exists(select 1 from ksh.v20_discipline b where b.registration_id=rid and b.athlete_id=v->>'playerId' and b.suspended)) then raise exception 'DSP tidak sah, starter tidak sesuai, atau pemain sedang diskors.';end if;
    -- Resubmitting lineup invalidates prior check-ins, so staff re-check changed selection.
    d:=d||jsonb_build_object('lineups',coalesce(d->'lineups','{}')||jsonb_build_object(rid::text,lineup),'checked',coalesce(d->'checked','{}')||jsonb_build_object(rid::text,'[]'::jsonb));
   else
    if not is_operator then raise exception 'Verifikasi hanya petugas pertandingan.';end if;
    actor_player:=p->>'playerId';lineup:=d->'lineups'->rid::text;
    if not exists(select 1 from jsonb_array_elements(coalesce(lineup,'[]')) v where v->>'playerId'=actor_player) or exists(select 1 from ksh.v20_discipline b where b.registration_id=rid and b.athlete_id=actor_player and b.suspended) then raise exception 'Pemain di luar DSP atau diskors.';end if;
    checked:=coalesce(d->'checked'->rid::text,'[]');
    if p->'present'='true'::jsonb then if not(checked ? actor_player) then checked:=checked||to_jsonb(actor_player);end if;
    elsif p->'present'='false'::jsonb then checked:=checked-actor_player;
    else raise exception 'Status kehadiran tidak sah.';end if;
    d:=d||jsonb_build_object('checked',coalesce(d->'checked','{}')||jsonb_build_object(rid::text,checked));
   end if;
  else
   if not is_operator or mt->>'a' is null or mt->>'b' is null then raise exception 'Akses operator / pasangan tim belum siap.';end if;
   if p_action='match_start' then
    if d->>'mode'='detailed' or mt->>'status'<>'pending' or coalesce((mt->>'scoreA')::int,0)<>0 or coalesce((mt->>'scoreB')::int,0)<>0 then raise exception 'Mode detail hanya untuk laga baru belum dimulai.';end if;
    foreach side in array array[mt->>'a',mt->>'b'] loop
     lineup:=d->'lineups'->side;checked:=coalesce(d->'checked'->side,'[]');
     if jsonb_array_length(coalesce(lineup,'[]'))<least(5,(e->>'minPlayers')::int) or exists(select 1 from jsonb_array_elements(coalesce(lineup,'[]')) v where not(checked ? (v->>'playerId')) or not exists(select 1 from jsonb_array_elements(ksh.v20_roster(side::uuid)) q where q->>'id'=v->>'playerId') or exists(select 1 from ksh.v20_discipline b where b.registration_id=side::uuid and b.athlete_id=v->>'playerId' and b.suspended)) then raise exception 'Lengkapi DSP dan verifikasi semua pemain kedua tim.';end if;
    end loop;
    if nullif(d->'assignment'->>'referee1','') is null then raise exception 'Isi penugasan wasit terlebih dahulu.';end if;
    d:=d||'{"mode":"detailed","phase":"first"}'::jsonb;
    perform ksh.v17_action('score',jsonb_build_object('id',mid,'expectedVersion',coalesce((mt->>'version')::int,0),'scoreA',0,'scoreB',0,'penA',0,'penB',0,'final',false,'sets','[]'::jsonb));
   else
    if d->>'mode' is distinct from 'detailed' or mt->>'status'<>'live' then raise exception 'Mulai Match Center terlebih dahulu.';end if;
    if p_action='match_phase' then
     if coalesce(p->>'phase','') not in ('first','break','second','extra','penalty') then raise exception 'Fase tidak sah.';end if;
     d:=d||jsonb_build_object('phase',p->>'phase');
    elsif p_action='incident_add' then
     rid:=(p->>'registrationId')::uuid;actor_player:=p->>'playerId';kind:=p->>'kind';
     if incident_id is null or not coalesce(rid::text in (mt->>'a',mt->>'b'),false) or coalesce(kind,'') not in ('goal','own_goal','yellow','red') or coalesce((p->>'minute')::int,-1) not between 0 and 180 or not(coalesce(d->'checked'->rid::text,'[]') ? actor_player) or not exists(select 1 from jsonb_array_elements(coalesce(d->'lineups'->rid::text,'[]')) v where v->>'playerId'=actor_player) then raise exception 'Kejadian atau pemain belum sah.';end if;
     if d->>'phase' in ('break','penalty') and kind in ('goal','own_goal') then raise exception 'Gol tidak dicatat ketika jeda atau adu penalti.';end if;
     select value into player from jsonb_array_elements(ksh.v20_roster(rid)) where value->>'id'=actor_player;
     if player is null then raise exception 'Pemain tidak tersedia.';end if;
     if exists(select 1 from ksh.v20_incident i where i.match_id=mid and i.registration_id=rid and i.athlete_id=actor_player and i.kind='red' and i.voided_at is null) and kind in ('goal','own_goal','yellow','red') then raise exception 'Pemain sudah terkena kartu merah. Koreksi catatan jika keliru.';end if;
     insert into ksh.v20_incident(id,match_id,event_id,registration_id,athlete_id,jersey,player_name,kind,minute,actor) values(incident_id,mid,eid,rid,actor_player,player->>'jersey',player->>'name',kind,(p->>'minute')::int,u);
     score:=ksh.v20_score(mid,mt);
     perform ksh.v17_action('score',score||jsonb_build_object('id',mid,'expectedVersion',coalesce((mt->>'version')::int,0),'penA',0,'penB',0,'final',false,'sets','[]'::jsonb));
    elsif p_action='incident_void' then
     if length(note) not between 5 and 500 then raise exception 'Alasan koreksi wajib.';end if;
     update ksh.v20_incident set voided_at=clock_timestamp(),void_reason=note,voided_by=u where id=(p->>'incidentId')::uuid and match_id=mid and voided_at is null;
     if not found then raise exception 'Catatan tidak ditemukan atau sudah dikoreksi.';end if;
     score:=ksh.v20_score(mid,mt);perform ksh.v17_action('score',score||jsonb_build_object('id',mid,'expectedVersion',coalesce((mt->>'version')::int,0),'penA',0,'penB',0,'final',false,'sets','[]'::jsonb));
    elsif p_action='match_finalize' then
     score:=ksh.v20_score(mid,mt);
     perform ksh.v17_action('score',score||jsonb_build_object('id',mid,'expectedVersion',coalesce((mt->>'version')::int,0),'penA',coalesce((p->>'penA')::int,0),'penB',coalesce((p->>'penB')::int,0),'final',true,'sets','[]'::jsonb));
     d:=d||'{"phase":"final"}'::jsonb;
    else raise exception 'Tindakan Match Center tidak sah.';end if;
   end if;
  end if;
  insert into ksh.v20_match(match_id,event_id,data,revision) values(mid,eid,d,rev+1) on conflict(match_id) do update set data=excluded.data,revision=excluded.revision;
 else raise exception 'Tindakan tidak sah.';end if;
 insert into ksh.audit(event_id,actor,action,details) values(eid,u,'v20_'||p_action,jsonb_strip_nulls(jsonb_build_object('matchId',mid,'registrationId',rid,'incidentId',incident_id,'note',nullif(note,''),'revision',rev+1)));
 return '{"ok":true}';
end$$;

-- Preserve the V1.7 public interface; prevent two scoring sources and validate legacy schedule updates too.
create or replace function public.ksh_action(p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();p jsonb:=p_payload; mid uuid; eid uuid; e jsonb; mt jsonb; ops jsonb; result jsonb; ds jsonb;
begin
 if p_action in ('score','walkover','score_reopen','schedule') then
  mid:=(p->>'id')::uuid;select event_id into eid from ksh.matches where id=mid;
  if eid is not null then
   perform pg_advisory_xact_lock(hashtextextended(eid::text,0));select data into mt from ksh.matches where id=mid;select data into e from ksh.events where id=eid;select data into ops from ksh.v20_match where match_id=mid;
   if p_action='score' and ops->>'mode'='detailed' then raise exception 'Gunakan Match Center; skor dihitung dari kejadian.';end if;
   if p_action='walkover' and ops->>'mode'='detailed' and exists(select 1 from ksh.v20_incident where match_id=mid and voided_at is null) then raise exception 'Koreksi kejadian sebelum walkover. Hubungi Admin Utama.';end if;
   if p_action='schedule' and e->>'sport'='futsal' then
    if u is null or not ksh.enabled(u) or not ksh.can_event(u,eid,array['panitia']) then raise exception 'Akses panitia diperlukan.';end if;
    perform ksh.v20_check_schedule(eid,jsonb_build_array(p||jsonb_build_object('duration',coalesce((mt->>'duration')::int,(ksh.v20_settings(eid)->>'duration')::int))));
   end if;
  end if;
 end if;
 if p_action='event_lifecycle' and p->>'mode'='delete' then
  eid:=(p->>'id')::uuid;perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
  if exists(select 1 from ksh.v20_event where event_id=eid) then raise exception 'Draf memiliki pengaturan, poster, atau data V2.0; arsipkan setelah pembatalan.';end if;
 end if;
 result:=ksh.v17_action(p_action,p);
 if p_action='schedule' and eid is not null then
  update ksh.matches set data=data||jsonb_build_object('duration',coalesce((mt->>'duration')::int,(ksh.v20_settings(eid)->>'duration')::int)) where id=mid;
 end if;
 if p_action='score_reopen' and ops->>'mode'='detailed' then
  -- V1.7 safely clears the downstream slot first. Re-derive score from preserved events.
  select data into mt from ksh.matches where id=mid;
  ds:=ksh.v20_score(mid,mt);
  perform ksh.v17_action('score',ds||jsonb_build_object('id',mid,'expectedVersion',coalesce((mt->>'version')::int,0),'penA',0,'penB',0,'final',false,'sets','[]'::jsonb));
  update ksh.v20_match set data=data||'{"phase":"second"}'::jsonb,revision=revision+1 where match_id=mid;
 elsif p_action='walkover' and ops->>'mode'='detailed' then update ksh.v20_match set data=data||'{"phase":"final"}'::jsonb,revision=revision+1 where match_id=mid;end if;
 return result;
end$$;

create or replace function public.ksh_state() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();j jsonb:=ksh.v17_state(); brand jsonb; eventops jsonb; profiles jsonb; matchops jsonb; incidents jsonb; discipline jsonb; roster jsonb;
begin
 select data||jsonb_build_object('revision',revision) into brand from ksh.v20_brand where id=true;
 select coalesce(jsonb_agg(jsonb_build_object('eventId',v.event_id,'revision',v.revision)
 ||case when ksh.can_event(u,v.event_id,array['panitia']) then v.data else jsonb_strip_nulls(jsonb_build_object('poster',v.data->'poster','awards',v.data->'awards','settings',v.data->'settings')) end),'[]') into eventops
 from ksh.v20_event v where v.event_id::text in (select value->>'id' from jsonb_array_elements(j->'events'));
 select coalesce(jsonb_agg(jsonb_build_object('registrationId',v.registration_id,'eventId',v.event_id,'revision',v.revision)||v.data),'[]') into profiles
 from ksh.v20_team v where v.registration_id::text in (select value->>'id' from jsonb_array_elements(j->'registrations'));
 select coalesce(jsonb_agg(jsonb_build_object('matchId',v.match_id,'eventId',v.event_id,'revision',v.revision)
 ||case when ksh.can_event(u,v.event_id,array['panitia','operator']) then v.data
 else jsonb_strip_nulls(jsonb_build_object('mode',v.data->'mode','phase',v.data->'phase','lineups',
   (select jsonb_object_agg(x.key,x.value) from jsonb_each(coalesce(v.data->'lineups','{}'))x where ksh.can_manage_team(u,x.key::uuid)),
   'checked',(select jsonb_object_agg(x.key,x.value) from jsonb_each(coalesce(v.data->'checked','{}'))x where ksh.can_manage_team(u,x.key::uuid)))) end),'[]') into matchops
 from ksh.v20_match v where v.match_id::text in (select value->>'id' from jsonb_array_elements(j->'matches'));
 -- Public match timeline exposes team, jersey, goals/cards, not names, original athlete IDs, contacts or private documents.
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'eventId',i.event_id,'matchId',i.match_id,'registrationId',i.registration_id,'playerKey',md5(i.registration_id::text||':'||i.athlete_id),'jersey',i.jersey,'kind',i.kind,'minute',i.minute,'createdAt',i.created_at)
 ||case when ksh.can_event(u,i.event_id,array['panitia','operator']) or ksh.can_manage_team(u,i.registration_id) then jsonb_build_object('playerId',i.athlete_id,'playerName',i.player_name,'voidedAt',i.voided_at,'voidReason',i.void_reason) else '{}' end order by i.created_at),'[]') into incidents
 from ksh.v20_incident i where i.match_id::text in (select value->>'id' from jsonb_array_elements(j->'matches')) and (i.voided_at is null or ksh.can_event(u,i.event_id,array['panitia','operator']) or ksh.can_manage_team(u,i.registration_id));
 select coalesce(jsonb_agg(jsonb_build_object('eventId',x.event_id,'registrationId',x.registration_id,'playerId',x.athlete_id,'suspended',x.suspended,'reason',x.reason,'revision',x.revision)),'[]') into discipline
 from ksh.v20_discipline x where x.event_id::text in (select value->>'id' from jsonb_array_elements(j->'events')) and (ksh.can_event(u,x.event_id,array['panitia','operator']) or ksh.can_manage_team(u,x.registration_id));
 select coalesce(jsonb_agg(jsonb_build_object('registrationId',g.id,'eventId',g.event_id,'players',ksh.v20_roster(g.id))),'[]') into roster
 from ksh.registrations g where g.id::text in (select value->>'id' from jsonb_array_elements(j->'registrations')) and (ksh.can_manage_team(u,g.id) or ksh.can_event(u,g.event_id,array['panitia']) or ksh.can_event(u,g.event_id,array['operator']) and ksh.official(g.data));
 return j||jsonb_build_object('matchdayVersion','2.0','brand',coalesce(brand,'{"palette":"green","revision":0}'),'eventOps',eventops,'teamProfiles',profiles,'matchOps',matchops,'incidents',incidents,'discipline',discipline,'rosterDirectory',roster);
end$$;
create or replace function public.ksh_public_pulse() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version','2.0','digest',md5(coalesce(ksh.v17_public_pulse()->>'digest','')||'#'||
 coalesce((select data::text from ksh.v20_brand where id=true),'')||'#'||
 coalesce((select string_agg(v.event_id::text||coalesce(v.data->>'poster','')||coalesce((v.data->'awards')::text,''),'|' order by v.event_id) from ksh.v20_event v join ksh.events e on e.id=v.event_id where e.data->>'status'<>'draft'),'')||'#'||
 coalesce((select string_agg(v.registration_id::text||v.data::text,'|' order by v.registration_id) from ksh.v20_team v join ksh.registrations r on r.id=v.registration_id join ksh.events e on e.id=v.event_id where ksh.official(r.data) and e.data->>'status'<>'draft'),'')||'#'||
 coalesce((select string_agg(v.match_id::text||coalesce(v.data->>'phase',''),'|' order by v.match_id) from ksh.v20_match v join ksh.events e on e.id=v.event_id where e.data->>'status'<>'draft'),'')||'#'||
 coalesce((select string_agg(i.id::text||i.kind||i.minute::text,'|' order by i.id) from ksh.v20_incident i join ksh.events e on e.id=i.event_id where i.voided_at is null and e.data->>'status'<>'draft'),'')
 ))
$$;
revoke all on function ksh.v17_action(text,jsonb),ksh.v17_state(),ksh.v17_public_pulse(),ksh.v20_settings(uuid),ksh.v20_roster(uuid),ksh.v20_score(uuid,jsonb),ksh.v20_check_schedule(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.ksh_action(text,jsonb),public.ksh_v20_action(text,jsonb),public.ksh_state(),public.ksh_public_pulse() from public,anon,authenticated;
grant execute on function public.ksh_action(text,jsonb),public.ksh_v20_action(text,jsonb) to authenticated;
grant execute on function public.ksh_state(),public.ksh_public_pulse() to anon,authenticated;
notify pgrst,'reload schema';
commit;
