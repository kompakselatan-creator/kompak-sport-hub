-- KOMPAK V1.7 Event Lifecycle & High Traffic Reliability. Apply ONLY after V1.6.
begin;
do $$begin
 if to_regclass('ksh.person_assets') is null or to_regprocedure('ksh.v16_can_edit(uuid,uuid)') is null
 or not coalesce(pg_get_functiondef(to_regprocedure('public.ksh_state()')) like '%identityVersion%1.6%',false)
 then raise exception 'Database harus V1.6. Jangan ulangi migrasi awal.';end if;
end$$;

-- Incremental indexes: preserve existing registrations and FK relationships.
create index if not exists ksh_v17_registration_event_owner on ksh.registrations(event_id,owner_id) where data->>'eligibility'<>'withdrawn';
create index if not exists ksh_v17_documents_registration on ksh.documents(registration_id,kind);
create index if not exists ksh_v17_finance_event on ksh.finance(event_id);
create index if not exists ksh_v17_publications_event on ksh.publications(event_id,created_at desc);
create index if not exists ksh_v17_audit_latest on ksh.audit(at desc);
create table if not exists ksh.refunds(
 id uuid primary key,event_id uuid not null references ksh.events(id),registration_id uuid not null references ksh.registrations(id),
 amount bigint not null check(amount>0),refund_date date not null,reference text not null,note text not null,
 actor uuid not null references auth.users(id),created_at timestamptz not null default now(),
 voided_at timestamptz,void_reason text,voided_by uuid references auth.users(id)
);
create index if not exists ksh_v17_refunds_active on ksh.refunds(registration_id) where voided_at is null;
create unique index if not exists ksh_v17_refund_reference on ksh.refunds(registration_id,lower(reference)) where voided_at is null;
create index if not exists ksh_v17_refunds_event on ksh.refunds(event_id,created_at desc);
alter table ksh.refunds enable row level security;
revoke all on ksh.refunds from public,anon,authenticated;

-- Lifecycle state is separate from operational status only when a postponed event explicitly keeps registration open.
-- No participant or staff can call these private helpers. Public ksh_action takes the same event lock before calling.
create or replace function ksh.v17_lifecycle(eid uuid,u uuid,p jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare e jsonb; previous_status text; new_status text; mode text:=p->>'mode'; reason text:=btrim(coalesce(p->>'note',''));
 rev int; has_matches boolean; start_date date; end_date date; cutoff timestamptz; revise_until timestamptz;
 notice jsonb; updated jsonb;
begin
 if not ksh.is_admin(u) or not ksh.enabled(u) or ksh.is_guest(u) then raise exception 'Hanya Admin Utama dapat mengelola siklus event.';end if;
 if eid is null then raise exception 'Event tidak ditemukan.';end if;
 perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
 select data into e from ksh.events where id=eid;
 if not found then raise exception 'Event tidak ditemukan.';end if;
 rev:=coalesce((e->>'revision')::int,0);
 if coalesce((p->>'expectedRevision')::int,-1)<>rev then raise exception 'Event diubah perangkat lain. Muat ulang data.';end if;
 if length(reason) not between 5 and 500 then raise exception 'Isi alasan (5–500 karakter).';end if;
 if mode not in ('postpone','resume','cancel','archive','unarchive','delete') or mode is null then raise exception 'Tindakan event tidak sah.';end if;
 if e ? 'archivedAt' and mode<>'unarchive' then raise exception 'Event telah diarsipkan. Keluarkan dari arsip terlebih dahulu.';end if;
 previous_status:=case when e->>'lifecyclePhase'='postponed' then e->>'statusBeforePostpone' else e->>'status' end;
 has_matches:=exists(select 1 from ksh.matches m where m.event_id=eid);
 updated:=e;
 if mode='delete' then
  if e->>'status'<>'draft' or e->>'lifecyclePhase'='postponed'
   or exists(select 1 from ksh.registrations where event_id=eid)
   or exists(select 1 from ksh.staff where event_id=eid)
   or has_matches or exists(select 1 from ksh.finance where event_id=eid)
   or exists(select 1 from ksh.publications where event_id=eid)
   or exists(select 1 from ksh.reports where event_id=eid)
   or exists(select 1 from ksh.refunds where event_id=eid) then
   raise exception 'Hanya event draf kosong tanpa peserta, petugas, jadwal, pengumuman, laporan atau transaksi yang dapat dihapus.';
  end if;
  -- Audit has a foreign key to the event. Preserve every audit row with its former identity.
  update ksh.audit set event_id=null,details=details||jsonb_build_object('deletedEventId',eid,'deletedEventName',e->>'name') where event_id=eid;
  delete from ksh.events where id=eid;
  insert into ksh.audit(event_id,actor,action,details) values(null,u,'event_deleted',jsonb_build_object('deletedEventId',eid,'deletedEventName',e->>'name','note',reason));
  return jsonb_build_object('ok',true);
 elsif mode='archive' then
  if e->>'status' not in ('finished','cancelled') then raise exception 'Arsipkan hanya event selesai atau dibatalkan.';end if;
  updated:=e||jsonb_build_object('archivedAt',clock_timestamp());
 elsif mode='unarchive' then
  if not (e ? 'archivedAt') then raise exception 'Event belum diarsipkan.';end if;
  updated:=e-'archivedAt';
 elsif mode='cancel' then
  if e->>'status' not in ('draft','open','closed','running','postponed') then raise exception 'Event tidak dapat dibatalkan.';end if;
  updated:=(e-'statusBeforePostpone')||jsonb_build_object('status','cancelled','lifecyclePhase','cancelled','cancelledAt',clock_timestamp());
  notice:=jsonb_build_object('type','cancelled','reason',reason,'at',clock_timestamp());
 elsif mode in ('postpone','resume') then
  if mode='postpone' and (e->>'status' not in ('open','closed','running','postponed') or e->>'lifecyclePhase'='postponed' and e->>'status'='open') then
   raise exception 'Tunda hanya event aktif yang belum ditunda. Gunakan aktifkan kembali untuk mengubah jadwal.';
  end if;
  if mode='postpone' and e->>'lifecyclePhase'='postponed' then raise exception 'Event sudah ditunda.';end if;
  if mode='resume' and e->>'lifecyclePhase' is distinct from 'postponed' then raise exception 'Hanya event ditunda yang dapat diaktifkan kembali.';end if;
  if previous_status not in ('open','closed','running') or previous_status is null then raise exception 'Status awal tidak sah.';end if;
  -- Optional dates on postponement; complete dates required when resuming.
  if nullif(p->>'start','') is not null then start_date:=(p->>'start')::date;end if;
  if nullif(p->>'end','') is not null then end_date:=(p->>'end')::date;end if;
  if (start_date is null)<> (end_date is null) or (end_date<start_date) then raise exception 'Isi tanggal mulai dan selesai yang sah.';end if;
  if mode='resume' and start_date is null then raise exception 'Tetapkan jadwal baru sebelum mengaktifkan kembali.';end if;
  if p ? 'registrationDeadline' then cutoff:=ksh.v16_timestamp(p->>'registrationDeadline');else cutoff:=ksh.deadline(e);end if;
  if p ? 'revisionDeadline' then revise_until:=ksh.v16_timestamp(p->>'revisionDeadline');else revise_until:=ksh.v16_timestamp(e->>'revisionDeadline');end if;
  if mode='postpone' then
   new_status:='postponed';
   if p->'keepRegistrationOpen'='true'::jsonb then
    if has_matches or previous_status='running' then raise exception 'Pendaftaran tidak dapat dibuka setelah drawing.';end if;
    new_status:='open';
   end if;
  else
   new_status:=p->>'resumeStatus';
   if has_matches then
    if new_status is distinct from 'running' then raise exception 'Drawing telah dibuat; lanjutkan event dengan status berlangsung.';end if;
   elsif new_status is null or new_status not in ('open','closed') then raise exception 'Pilih status pendaftaran buka atau tutup.';end if;
  end if;
  if new_status='open' and (cutoff is null or cutoff<=clock_timestamp() or revise_until is not null and revise_until<cutoff) then raise exception 'Tetapkan batas daftar mendatang dan batas revisi yang tidak lebih awal.';end if;
  if new_status='open' and coalesce((e->>'fee')::bigint,0)>0 and coalesce(length(btrim(e->>'paymentInstructions')),0)=0 then raise exception 'Isi petunjuk pembayaran sebelum membuka pendaftaran.';end if;
  updated:=e||jsonb_build_object('status',new_status,'registrationDeadline',cutoff,'revisionDeadline',revise_until);
  if start_date is not null then updated:=updated||jsonb_build_object('start',start_date,'end',end_date);end if;
  if mode='postpone' then updated:=updated||jsonb_build_object('lifecyclePhase','postponed','statusBeforePostpone',previous_status);
  else updated:=(updated-'statusBeforePostpone')||jsonb_build_object('lifecyclePhase','active');end if;
  notice:=jsonb_build_object('type',case when mode='postpone' then 'postponed' else 'resumed' end,'reason',reason,'at',clock_timestamp(),
   'newStart',start_date,'newEnd',end_date);
 end if;
 if notice is not null then updated:=updated||jsonb_build_object('lifecycleNotice',notice);end if;
 update ksh.events set data=updated||jsonb_build_object('revision',rev+1) where id=eid;
 insert into ksh.audit(event_id,actor,action,details) values(eid,u,'event_'||mode,jsonb_build_object('note',reason,'beforeStatus',e->>'status','afterStatus',updated->>'status','beforeStart',e->>'start','afterStart',updated->>'start','revision',rev+1));
 return jsonb_build_object('ok',true);
end$$;

-- A refund is a manual ledger entry, not an external bank transfer; keep original payment paid.
create or replace function ksh.v17_refund(eid uuid,u uuid,act text,p jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare e jsonb; g jsonb; rid uuid; fid uuid; refund_amount bigint; paid_amount bigint; total_refunded bigint;
 refund_date_value date; ref text:=btrim(coalesce(p->>'reference','')); reason text:=btrim(coalesce(p->>'note','')); old ksh.refunds%rowtype;
begin
 if not ksh.is_admin(u) or not ksh.enabled(u) or ksh.is_guest(u) then raise exception 'Akses Admin Utama diperlukan.';end if;
 if eid is null then raise exception 'Event atau tim tidak ditemukan.';end if;
 perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
 select data into e from ksh.events where id=eid;
 if e->>'status' is distinct from 'cancelled' then raise exception 'Pengembalian biaya hanya untuk event dibatalkan.';end if;
 if length(reason) not between 5 and 500 then raise exception 'Isi catatan (5–500 karakter).';end if;
 if act='refund_void' then
  fid:=(p->>'id')::uuid;
  select * into old from ksh.refunds where id=fid and event_id=eid;
  if not found or old.voided_at is not null then raise exception 'Catatan pengembalian tidak ditemukan atau sudah dikoreksi.';end if;
  update ksh.refunds set voided_at=clock_timestamp(),void_reason=reason,voided_by=u where id=fid;
  insert into ksh.audit(event_id,actor,action,details) values(eid,u,'refund_voided',jsonb_build_object('registrationId',old.registration_id,'refundId',fid,'amount',old.amount,'note',reason));
  return jsonb_build_object('ok',true);
 end if;
 rid:=(p->>'id')::uuid; fid:=(p->>'refundId')::uuid;
 if fid is null then raise exception 'ID transaksi pengembalian wajib.';end if;
 select data into g from ksh.registrations where id=rid and event_id=eid;
 if not found or g->>'payment' is distinct from 'paid' or g->>'eligibility'='withdrawn' then raise exception 'Hanya tim yang telah tercatat lunas.';end if;
 paid_amount:=coalesce((e->>'fee')::bigint,0);
 refund_amount:=(p->>'amount')::bigint; refund_date_value:=(p->>'date')::date;
 if coalesce(refund_amount,0)<=0 or length(ref) not between 1 and 120 or refund_date_value is null or refund_date_value>(clock_timestamp() at time zone 'Asia/Pontianak')::date then raise exception 'Nominal, tanggal realisasi dan referensi pengembalian wajib sah.';end if;
 select * into old from ksh.refunds where id=fid;
 if found then
  if old.registration_id=rid and old.event_id=eid and old.amount=refund_amount and old.refund_date=refund_date_value and old.reference=ref and old.note=reason and old.voided_at is null then return jsonb_build_object('ok',true,'repeated',true);end if;
  raise exception 'ID pengembalian sudah digunakan.';
 end if;
 if exists(select 1 from ksh.refunds where registration_id=rid and lower(reference)=lower(ref) and voided_at is null) then raise exception 'Referensi pengembalian sudah tercatat untuk tim ini. Periksa riwayat.';end if;
 select coalesce(sum(amount),0) into total_refunded from ksh.refunds where registration_id=rid and voided_at is null;
 if total_refunded+refund_amount>paid_amount then raise exception 'Jumlah pengembalian melebihi biaya yang tercatat diterima.';end if;
 insert into ksh.refunds(id,event_id,registration_id,amount,refund_date,reference,note,actor) values(fid,eid,rid,refund_amount,refund_date_value,ref,reason,u);
 insert into ksh.audit(event_id,actor,action,details) values(eid,u,'refund_recorded',jsonb_build_object('registrationId',rid,'refundId',fid,'amount',refund_amount,'note',reason));
 return jsonb_build_object('ok',true);
end$$;
revoke all on function ksh.v17_lifecycle(uuid,uuid,jsonb),ksh.v17_refund(uuid,uuid,text,jsonb) from public,anon,authenticated;

-- Anonymous, inexpensive change detector; no private roster, document, financial or user metadata.
-- Polls transfer only the digest; full public state is requested when visible event/score/announcement/quota changes.
create or replace function public.ksh_public_pulse() returns jsonb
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
revoke all on function public.ksh_public_pulse() from public,anon,authenticated;
grant execute on function public.ksh_public_pulse() to anon,authenticated;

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
create or replace function public.ksh_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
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
create or replace function public.ksh_guest_status(p_id uuid,p_token text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb; e jsonb; ts timestamptz;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null;end if;
 select g.data,v.data,t.created_at into r,e,ts from ksh.guest_receipts t
 join ksh.registrations g on g.id=t.registration_id join ksh.events v on v.id=g.event_id
 where t.registration_id=p_id and t.token_hash=ksh.token_hash(p_token);
 if not found then return null;end if;
 return jsonb_build_object('id',p_id,'team',r->>'team','event',e->>'name','eligibility',r->>'eligibility','payment',r->>'payment','submittedAt',ts,'eventStatus',e->>'status','lifecyclePhase',e->>'lifecyclePhase','lifecycleNotice',e->'lifecycleNotice',
  'refundAmount',coalesce((select sum(f.amount) from ksh.refunds f where f.registration_id=p_id and f.voided_at is null),0));
end$$;
create or replace function public.ksh_person_asset_attach(p_id uuid,p_path text,p_revision int)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); eid uuid; r jsonb; target text; kind_value text;
begin
 if u is null or not ksh.enabled(u) then raise exception 'Sesi tidak tersedia.';end if;
 select event_id into eid from ksh.registrations where id=p_id;
 if eid is null then raise exception 'Tim tidak ditemukan.';end if;
 perform pg_advisory_xact_lock(hashtextextended(eid::text,0));
 select data into r from ksh.registrations where id=p_id;
 -- Safe same-path retry only when caller can still manage this team; never replace a newer asset.
 if (ksh.is_admin(u) or ksh.can_manage_team(u,p_id)) and exists(select 1 from ksh.person_assets a join ksh.v16_people(r) s on s.person_key=a.person_key where a.registration_id=p_id and a.path=p_path) then
  return jsonb_build_object('ok',true,'repeated',true,'revision',coalesce((r->>'revision')::int,0));
 end if;
 if coalesce((r->>'revision')::int,0) is distinct from p_revision then raise exception 'Pendaftaran telah berubah di perangkat lain. Muat ulang dan unggah ulang.';end if;
 if not coalesce(public.ksh_person_asset_access(p_path,true),false) or split_part(p_path,'/',1)<>p_id::text or not exists(select 1 from storage.objects where bucket_id='ksh-person-assets' and name=p_path) then raise exception 'Foto/dokumen tidak ditemukan atau revisi terkunci.';end if;
 target:=split_part(p_path,'/',2);kind_value:=split_part(p_path,'/',3);
 insert into ksh.person_assets(registration_id,person_key,kind,path,updated_by) values(p_id,target,kind_value,p_path,u)
 on conflict(registration_id,person_key,kind) do update set path=excluded.path,updated_by=u,updated_at=now();
 update ksh.registrations set data=data||jsonb_build_object('revision',p_revision+1) where id=p_id;
 insert into ksh.audit(event_id,actor,action,details) values(eid,u,'person_asset_updated',jsonb_build_object('registrationId',p_id,'kind',kind_value,'personKey',target,'newRevision',p_revision+1));
 return jsonb_build_object('ok',true,'revision',p_revision+1);
end$$;
revoke all on function public.ksh_state(),public.ksh_action(text,jsonb),public.ksh_guest_status(uuid,text),public.ksh_person_asset_attach(uuid,text,int) from public,anon,authenticated;
grant execute on function public.ksh_state(),public.ksh_guest_status(uuid,text) to anon,authenticated;
grant execute on function public.ksh_action(text,jsonb),public.ksh_person_asset_attach(uuid,text,int) to authenticated;
notify pgrst,'reload schema';
commit;
