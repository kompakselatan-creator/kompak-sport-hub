-- KOMPAK Sport Hub V1.2. Existing V1.1 ONLY. Backup and test in staging first.
-- No existing tables or records are dropped. All modifications are transactional.
begin;
do $$begin if to_regprocedure('ksh.action_v10(text,jsonb)') is null or to_regprocedure('ksh.state_v10()') is null then raise exception 'Migrasi V1.1 belum terpasang.'; end if; end$$;

create table ksh.guest_receipts(
 registration_id uuid primary key references ksh.registrations(id),
 token_hash text not null unique check(token_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now()
);
create table ksh.managed_users(
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(length(display_name) between 1 and 100),
 preferred_role text not null check(preferred_role in ('panitia','operator')),
 active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table ksh.guest_receipts enable row level security;
alter table ksh.managed_users enable row level security;
revoke all on ksh.guest_receipts,ksh.managed_users from public,anon,authenticated;

create function ksh.enabled(u uuid) returns boolean language sql stable set search_path='' as $$
 select not exists(select 1 from ksh.managed_users where user_id=u and not active)
$$;
create function ksh.is_guest(u uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce((select is_anonymous from auth.users where id=u),false)
$$;
create function ksh.token_hash(t text) returns text language sql immutable set search_path='' as $$
 select encode(sha256(convert_to(t,'UTF8')),'hex')
$$;
create function ksh.deadline(d jsonb) returns timestamptz language sql stable set search_path='' as $$
 select nullif(d->>'registrationDeadline','')::timestamptz
$$;
revoke all on function ksh.enabled(uuid),ksh.is_guest(uuid),ksh.token_hash(text),ksh.deadline(jsonb) from public,anon,authenticated;

-- No guest contact, roster, documents or secret in this read-only tracking response.
create function public.ksh_guest_status(p_id uuid,p_token text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb; e jsonb; ts timestamptz;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null;end if;
 select g.data,v.data,t.created_at into r,e,ts from ksh.guest_receipts t
 join ksh.registrations g on g.id=t.registration_id join ksh.events v on v.id=g.event_id
 where t.registration_id=p_id and t.token_hash=ksh.token_hash(p_token);
 if not found then return null;end if;
 return jsonb_build_object('id',p_id,'team',r->>'team','event',e->>'name','eligibility',r->>'eligibility','payment',r->>'payment','submittedAt',ts);
end$$;
revoke all on function public.ksh_guest_status(uuid,text) from public,anon,authenticated;
grant execute on function public.ksh_guest_status(uuid,text) to anon,authenticated;

create function public.ksh_admin_check() returns boolean language sql stable security definer set search_path='' as $$
 select ksh.is_admin(auth.uid()) and ksh.enabled(auth.uid()) and not ksh.is_guest(auth.uid())
$$;
revoke all on function public.ksh_admin_check() from public,anon,authenticated;
grant execute on function public.ksh_admin_check() to authenticated;

-- Admin-only metadata and default role, with optional first event assignment.
-- Auth user is created by a Pages Function, not by exposing a service key.
create function public.ksh_user_manage(p_action text,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); target uuid; pref text; display text; eid uuid; onoff boolean;
begin
 if not public.ksh_admin_check() then raise exception 'Akses Admin Utama diperlukan.';end if;
 if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Data akun tidak sah.';end if;
 target:=(p_payload->>'userId')::uuid;
 if target is null or target=u or ksh.is_admin(target) or ksh.is_guest(target) or not exists(select 1 from auth.users where id=target and email is not null) then raise exception 'Akun petugas tidak sah.';end if;
 if p_action='add' then
  pref:=p_payload->>'role';display:=btrim(p_payload->>'name');eid:=nullif(p_payload->>'eventId','')::uuid;
  if coalesce(pref,'') not in ('panitia','operator') or coalesce(length(display),0) not between 1 and 100 then raise exception 'Nama atau peran tidak sah.';end if;
  insert into ksh.managed_users(user_id,display_name,preferred_role) values(target,display,pref);
  if eid is not null then perform ksh.action_v10('staff_set',jsonb_build_object('eventId',eid,'userId',target,'role',pref));end if;
 elsif p_action in ('disable','enable') then
  onoff:=p_action='enable';update ksh.managed_users set active=onoff where user_id=target;
  if not found then raise exception 'Akun petugas tidak ditemukan.';end if;
 else raise exception 'Aksi pengguna tidak sah.';end if;
 insert into ksh.audit(event_id,actor,action,details) values(eid,u,'user_'||p_action,jsonb_build_object('userId',target));
 return jsonb_build_object('ok',true);
end$$;
revoke all on function public.ksh_user_manage(text,jsonb) from public,anon,authenticated;
grant execute on function public.ksh_user_manage(text,jsonb) to authenticated;

-- State with server time, effective automatic closing and admin-only account list.
create or replace function public.ksh_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); j jsonb; es jsonb; managed jsonb; pref text;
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
 j:=j||jsonb_build_object('schemaVersion','1.2','serverNow',statement_timestamp(),'guest',ksh.is_guest(u),'events',es);
 if ksh.is_admin(u) then
  select coalesce(jsonb_agg(jsonb_build_object('userId',m.user_id,'name',m.display_name,'email',a.email,'role',m.preferred_role,'active',m.active) order by m.created_at),'[]'::jsonb) into managed from ksh.managed_users m join auth.users a on a.id=m.user_id;
  j:=j||jsonb_build_object('managedUsers',managed);
 elsif j->>'role'='participant' and exists(select 1 from ksh.managed_users where user_id=u) then
  select preferred_role into pref from ksh.managed_users where user_id=u;
  -- Unassigned internal accounts have no access to events until assigned.
  j:=j||jsonb_build_object('role',pref,'events','[]'::jsonb,'registrations','[]'::jsonb,'matches','[]'::jsonb,'publications','[]'::jsonb);
 end if;
 return j;
end$$;
revoke all on function public.ksh_state() from public,anon,authenticated;
grant execute on function public.ksh_state() to anon,authenticated;

-- Maintain the existing RPC implementation and transactional per-event locks.
-- Guest sessions are invisible to official; they are not staff accounts.
create or replace function public.ksh_action(p_action text,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p jsonb:=p_payload; eid uuid; rid uuid; current_event jsonb; current_reg jsonb; current_match jsonb; result jsonb; deadline_value timestamptz; rev int; secret text; legacy_action text:=p_action; isguest boolean:=ksh.is_guest(u);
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
  if p->>'status'='open' and (deadline_value is null or deadline_value<=clock_timestamp()) then raise exception 'Atur batas pendaftaran pada masa mendatang sebelum membuka event.';end if;
  result:=ksh.action_v10(p_action,p);
  update ksh.events set data=data||jsonb_build_object('registrationDeadline',deadline_value,'revision',rev+1) where id=eid;
  return result;
 end if;

 if p_action='guest_register' then
  secret:=p->>'receiptToken';
  if secret is null or secret !~ '^[0-9a-f]{64}$' or rid is null then raise exception 'Tanda terima tidak sah.';end if;
  -- A retry of exactly the same receipt returns success even after deadline.
  if exists(select 1 from ksh.guest_receipts t join ksh.registrations g on g.id=t.registration_id where t.registration_id=rid and t.token_hash=ksh.token_hash(secret) and g.owner_id=u and g.event_id=eid) then return jsonb_build_object('ok',true,'repeated',true);end if;
  if exists(select 1 from ksh.registrations where id=rid) then raise exception 'Nomor registrasi sudah digunakan.';end if;
  -- One active team per guest session per event. Another team needs separate registration session.
  if exists(select 1 from ksh.registrations where owner_id=u and event_id=eid and data->>'eligibility'<>'withdrawn') then raise exception 'Sesi ini sudah digunakan untuk mendaftarkan tim pada event tersebut.';end if;
  legacy_action:='register';
  p:=p-'receiptToken';
 end if;
 if p_action in ('register','guest_register','registration_update') then
  if current_event is null or current_event->>'status'<>'open' or ksh.deadline(current_event) is null or ksh.deadline(current_event)<=clock_timestamp() then raise exception 'Pendaftaran sudah ditutup atau batas waktu belum ditetapkan.';end if;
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
 if p_action='draw' and current_event->>'status'='open' and ksh.deadline(current_event)<=clock_timestamp() then
  -- Effective cutoff is also materialized when panitia starts drawing.
  if not ksh.can_event(u,eid,array['panitia']) then raise exception 'Akses panitia diperlukan.';end if;
  update ksh.events set data=jsonb_set(data,'{status}','"closed"') where id=eid;
 end if;
 result:=ksh.action_v10(legacy_action,p);
 if p_action='guest_register' then
  insert into ksh.guest_receipts(registration_id,token_hash) values(rid,ksh.token_hash(secret));
 end if;
 if p_action in ('register','guest_register','registration_update','registration_withdraw','verify','payment','document_attach') then
  update ksh.registrations set data=data||jsonb_build_object('revision',coalesce((data->>'revision')::int,coalesce(rev,0))+1) where id=rid;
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
revoke all on function public.ksh_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.ksh_action(text,jsonb) to authenticated;

create or replace function public.ksh_document_access(p_name text,p_write boolean) returns boolean language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); rid uuid; kind text; x record;
begin
 if u is null or not ksh.enabled(u) or p_name is null or p_name !~ '^[0-9a-f-]{36}/(identity|payment)/[0-9a-f-]{36}[.](pdf|jpg|png|webp)$' then return false; end if;
 begin rid:=split_part(p_name,'/',1)::uuid; perform split_part(split_part(p_name,'/',3),'.',1)::uuid; exception when invalid_text_representation then return false; end;
 kind:=split_part(p_name,'/',2);
 select g.owner_id,g.event_id,g.data,e.data as event_data into x from ksh.registrations g join ksh.events e on e.id=g.event_id where g.id=rid;
 if not found then return false;end if;
 if p_write then
  return (ksh.is_admin(u) or x.owner_id=u) and x.event_data->>'status' in ('open','closed') and x.data->>'eligibility'<>'withdrawn'
    and (case when kind='identity' then x.data->>'eligibility'<>'approved' else x.data->>'payment'<>'paid' end)
    and not exists(select 1 from ksh.matches m where m.event_id=x.event_id)
    and (select count(*) from storage.objects o where o.bucket_id='ksh-documents' and split_part(o.name,'/',1)=rid::text and split_part(o.name,'/',2)=split_part(p_name,'/',2) and o.name<>p_name)<20;
 end if;
 return ksh.is_admin(u) or x.owner_id=u or (kind='identity' and ksh.can_event(u,x.event_id,array['panitia']));
end$$;

create or replace function ksh.advance(eid uuid, m jsonb) returns void language plpgsql set search_path='' as $$
declare key text:=case when (m->>'slot')::int%2=1 then 'a' else 'b' end; loser jsonb;
begin
 if m->>'kind'<>'main' then return; end if;
 update ksh.matches set data=jsonb_set(data,array[key],m->'winner')||jsonb_build_object('version',coalesce((data->>'version')::int,0)+1) where event_id=eid and data->>'kind'='main' and (data->>'round')::int=(m->>'round')::int+1 and (data->>'slot')::int=((m->>'slot')::int+1)/2;
 if m->>'a' is not null and m->>'b' is not null then
 loser:=case when m->>'winner'=m->>'a' then m->'b' else m->'a' end;
 update ksh.matches set data=jsonb_set(data,array[key],loser)||jsonb_build_object('version',coalesce((data->>'version')::int,0)+1) where event_id=eid and data->>'kind'='third' and (data->>'round')::int=(m->>'round')::int+1;
 end if;
end$$;

notify pgrst,'reload schema';
commit;
