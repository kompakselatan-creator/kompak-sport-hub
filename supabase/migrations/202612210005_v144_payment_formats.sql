-- V1.4.4: expand supported photo formats for payment evidence only.
-- Run once on existing KOMPAK V1.4 database after backup. Safe to run again.
begin;
do $$begin
 if to_regprocedure('public.ksh_document_access(text,boolean)') is null
 or not exists(select 1 from storage.buckets where id='ksh-documents' and public=false)
 or to_regclass('ksh.registrations') is null then
  raise exception 'Database KOMPAK V1.4 atau bucket privat belum siap.';
 end if;
end$$;
update storage.buckets
 set allowed_mime_types=array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif','image/avif','image/gif','image/bmp','image/tiff']
 where id='ksh-documents' and public=false;
create or replace function public.ksh_document_access(p_name text,p_write boolean) returns boolean language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); rid uuid; kind text; x record;
begin
 if u is null or not ksh.enabled(u) or p_name is null or p_name !~ '^[0-9a-f-]{36}/(identity/[0-9a-f-]{36}[.](pdf|jpg|png|webp)|payment/[0-9a-f-]{36}[.](pdf|jpg|png|webp|heic|heif|avif|gif|bmp|tiff))$' then return false; end if;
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
revoke all on function public.ksh_document_access(text,boolean) from public,anon,authenticated;
grant execute on function public.ksh_document_access(text,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
