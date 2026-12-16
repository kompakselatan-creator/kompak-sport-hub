-- KOMPAK V1.4 — additional roster metadata, no table drops or data deletion.
-- Run after V1.2 (also the schema used by V1.3). Backup and staging first.
begin;
do $$begin
 if to_regprocedure('ksh.action_v10(text,jsonb)') is null or to_regprocedure('ksh.state_v10()') is null
    or to_regclass('ksh.guest_receipts') is null or to_regclass('ksh.managed_users') is null
    or to_regprocedure('public.ksh_admin_check()') is null then
  raise exception 'Database V1.2 belum terpasang; jangan menjalankan upgrade ini.';
 end if;
end$$;

create or replace function ksh.v14_limits(v jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare outv jsonb:='{}'; k text; n int;
begin
 if v is null then return '{"coach":1,"assistant":1,"medical":1}'::jsonb;end if;
 if jsonb_typeof(v) is distinct from 'object' then raise exception 'Batas personel tidak sah.';end if;
 foreach k in array array['coach','assistant','medical'] loop
  if jsonb_typeof(v->k) is distinct from 'number' or coalesce(v->>k,'') !~ '^[0-3]$' then raise exception 'Batas personel harus 0–3 orang per peran.';end if;
  n:=(v->>k)::int;outv:=outv||jsonb_build_object(k,n);
 end loop;
 return outv;
end$$;
revoke all on function ksh.v14_limits(jsonb) from public,anon,authenticated;

create or replace function ksh.v14_roster(p jsonb,ev jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare origin text; limits jsonb:=ksh.v14_limits(ev->'personnelLimits'); members jsonb:='[]'; metas jsonb:='[]'; item jsonb; nm text; kind text; pos text; jersey int; jerseys int[]:='{}'; seen text[]:='{}'; tag text; n int; counts jsonb:='{"coach":0,"assistant":0,"medical":0}';
begin
 if p->>'registrationFormat' is distinct from '1.4' then raise exception 'Muat ulang aplikasi V1.4 untuk formulir personel.';end if;
 origin:=btrim(p->>'teamOrigin');
 if jsonb_typeof(p->'teamOrigin') is distinct from 'string' or coalesce(length(origin),0) not between 1 and 120 then raise exception 'Asal tim wajib diisi (maksimal 120 karakter).';end if;
 if jsonb_typeof(p->'personnel') is distinct from 'array' then raise exception 'Daftar personel tidak sah.';end if;
 if jsonb_array_length(p->'personnel')>9 then raise exception 'Jumlah personel pendamping berlebih.';end if;
 for item in select value from jsonb_array_elements(p->'personnel') loop
  nm:=btrim(item->>'name');kind:=item->>'role';
  if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'name') is distinct from 'string'
     or coalesce(kind,'') not in ('coach','assistant','medical') or coalesce(length(nm),0) not between 1 and 100 then
   raise exception 'Nama atau peran personel tidak sah.';
  end if;
  n:=(counts->>kind)::int+1;
  if n>(limits->>kind)::int then raise exception 'Jumlah personel melebihi ketentuan event (%).',kind;end if;
  counts:=jsonb_set(counts,array[kind],to_jsonb(n));
  tag:=kind||'|'||lower(nm);
  if tag=any(seen) then raise exception 'Nama personel ganda pada peran yang sama.';end if;
  seen:=array_append(seen,tag);
  members:=members||jsonb_build_array(jsonb_build_object('role',kind,'name',nm));
 end loop;
 if jsonb_typeof(p->'players') is distinct from 'array' then raise exception 'Daftar pemain tidak sah.';end if;
 for item in select value from jsonb_array_elements(p->'players') loop
  if jsonb_typeof(item->'jerseyNumber') is distinct from 'number' or coalesce(item->>'jerseyNumber','') !~ '^[1-9][0-9]?$' then
   raise exception 'Nomor punggung wajib diisi 1–99.';
  end if;
  jersey:=(item->>'jerseyNumber')::int;
  if jersey=any(jerseys) then raise exception 'Nomor punggung tidak boleh ganda dalam satu tim.';end if;
  jerseys:=array_append(jerseys,jersey);
  pos:=coalesce(item->>'position','');
  if pos not in ('','kiper','anchor','flank','pivot','universal') then raise exception 'Posisi pemain tidak sah.';end if;
  metas:=metas||jsonb_build_array(jsonb_build_object('jerseyNumber',jersey,'position',pos));
 end loop;
 return jsonb_build_object('registrationFormat','1.4','teamOrigin',origin,'personnel',members,'playersMeta',metas);
end$$;
revoke all on function ksh.v14_roster(jsonb,jsonb) from public,anon,authenticated;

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
 j:=j||jsonb_build_object('schemaVersion','1.2','rosterVersion','1.4','serverNow',statement_timestamp(),'guest',ksh.is_guest(u),'events',es);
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

create or replace function public.ksh_action(p_action text,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p jsonb:=p_payload; eid uuid; rid uuid; current_event jsonb; current_reg jsonb; current_match jsonb; result jsonb; deadline_value timestamptz; rev int; secret text; legacy_action text:=p_action; isguest boolean:=ksh.is_guest(u); limits jsonb; extra jsonb; roster jsonb;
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
  update ksh.events set data=data||jsonb_build_object('registrationDeadline',deadline_value,'revision',rev+1)
   ||case when limits is not null then jsonb_build_object('personnelLimits',limits) else '{}'::jsonb end where id=eid;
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


notify pgrst,'reload schema';
commit;
