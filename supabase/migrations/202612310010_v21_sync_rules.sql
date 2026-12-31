-- KOMPAK 2.1.0: additive, rerunnable migration. Run only after V2.0.
-- No existing business table is published to Realtime and no existing records are rewritten.
begin;
do $$begin
 if to_regprocedure('public.ksh_v20_action(text,jsonb)') is null then
   raise exception 'Migrasi V2.0 belum terpasang. Jalankan terlebih dahulu.';
 end if;
end$$;

create table if not exists ksh.v21_rules (
 event_id uuid primary key references ksh.events(id) on delete cascade,
 path text,
 title text not null default '',
 revision integer not null default 0 check(revision>=0),
 updated_at timestamptz not null default now()
);
alter table ksh.v21_rules enable row level security;
revoke all on ksh.v21_rules from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ksh-event-rules','ksh-event-rules',false,10485760,array['application/pdf'])
 on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['application/pdf'];

-- Only active Admin Utama can upload a new, uniquely named PDF for an existing futsal event.
create or replace function public.ksh_v21_rules_upload_allowed(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
 select case when coalesce(p_path,'') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
 then public.ksh_admin_check() and exists(select 1 from ksh.events e
    where e.id=split_part(p_path,'/',1)::uuid and e.data->>'sport'='futsal')
 else false end
$$;
revoke all on function public.ksh_v21_rules_upload_allowed(text) from public,anon,authenticated;
grant execute on function public.ksh_v21_rules_upload_allowed(text) to authenticated;
drop policy if exists ksh_v21_rules_insert on storage.objects;
create policy ksh_v21_rules_insert on storage.objects for insert to authenticated
 with check(bucket_id='ksh-event-rules' and public.ksh_v21_rules_upload_allowed(name));
-- Private bucket. Only the approved, current object is served via a tightly scoped Pages proxy.

create or replace function public.ksh_v21_rules_meta(p_event uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('available',r.path is not null,'path',r.path,'title',coalesce(r.title,''),
   'revision',coalesce(r.revision,0),'updatedAt',r.updated_at)
 from ksh.events e left join ksh.v21_rules r on r.event_id=e.id
 where e.id=p_event and e.data->>'sport'='futsal'
 and (e.data->>'status'<>'draft' or public.ksh_admin_check())
$$;
revoke all on function public.ksh_v21_rules_meta(uuid) from public,anon,authenticated;
grant execute on function public.ksh_v21_rules_meta(uuid) to anon,authenticated;

create or replace function public.ksh_v21_rules_save(p_event uuid,p_path text,p_title text,p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r integer; now_at timestamptz:=clock_timestamp();title_value text:=btrim(coalesce(p_title,''));
begin
 if not public.ksh_admin_check() then raise exception 'Akses Admin Utama diperlukan.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,0));
 if not exists(select 1 from ksh.events e where e.id=p_event and e.data->>'sport'='futsal') then raise exception 'Event tidak ditemukan.';end if;
 select revision into r from ksh.v21_rules where event_id=p_event;
 r:=coalesce(r,0);
 if p_revision is distinct from r then raise exception 'Tata tertib diubah perangkat lain. Buka ulang pengelolaan dokumen.';end if;
 if p_path is not null then
  if not coalesce(public.ksh_v21_rules_upload_allowed(p_path),false) or split_part(p_path,'/',1)<>p_event::text
    or length(title_value) not between 1 and 120 or not exists(select 1 from storage.objects where bucket_id='ksh-event-rules' and name=p_path)
    then raise exception 'Berkas tata tertib tidak sah atau belum diunggah.';end if;
 else title_value:='';end if;
 insert into ksh.v21_rules(event_id,path,title,revision,updated_at) values(p_event,p_path,title_value,r+1,now_at)
 on conflict(event_id) do update set path=excluded.path,title=excluded.title,revision=excluded.revision,updated_at=excluded.updated_at;
 insert into ksh.audit(event_id,actor,action,details) values(p_event,auth.uid(),case when p_path is null then 'rules_unpublish' else 'rules_publish' end,jsonb_build_object('revision',r+1));
 return jsonb_build_object('ok',true,'revision',r+1);
end$$;
revoke all on function public.ksh_v21_rules_save(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.ksh_v21_rules_save(uuid,text,text,integer) to authenticated;

-- An intentionally content-free public Broadcast invalidation signal.
-- No table name, event id, team id, actor, roster, cash amount, rules path or row payload.
-- This does not grant SELECT/publication on any business table.
-- Missing/disabled Realtime must not prevent registrations or match recording.
create or replace function ksh.v21_invalidate()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if to_regnamespace('realtime') is not null then
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
  begin
   execute 'select realtime.send($1,$2,$3,$4)' using '{"changed":true}'::jsonb,'invalidate','ksh-live-v21',false;
  exception when others then
   -- Delivery is best-effort; polling provides recovery. Never expose underlying error.
   null;
  end;
  end if;
 end if;
 return null;
end$$;
revoke all on function ksh.v21_invalidate() from public,anon,authenticated;

do $$declare t text;begin
 foreach t in array array['admins','events','staff','registrations','matches','finance','teams','athletes','documents','publications','reports','managed_users','guest_receipts','team_access_keys','team_access_grants','team_access_key_history','team_revision_windows','person_assets','refunds','v20_brand','v20_event','v20_team','v20_match','v20_incident','v20_discipline','v21_rules'] loop
  if to_regclass('ksh.'||t) is not null then
   execute format('drop trigger if exists ksh_v21_sync on ksh.%I',t);
   execute format('create trigger ksh_v21_sync after insert or update or delete on ksh.%I for each statement execute function ksh.v21_invalidate()',t);
  end if;
 end loop;
end$$;
create or replace function public.ksh_v21_status() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version','2.1','rules',true,'broadcast',case when to_regnamespace('realtime') is null then false else to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null end)
$$;
revoke all on function public.ksh_v21_status() from public,anon,authenticated;
grant execute on function public.ksh_v21_status() to anon,authenticated;
commit;
