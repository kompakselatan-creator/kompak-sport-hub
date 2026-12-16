-- V1.1: apply ONCE to existing RC1 after database backup and staging test.
-- Do not rerun initial migration on existing projects.
begin;
-- Keep previous implementations internal, without direct API access.
alter function public.ksh_state() set schema ksh;
alter function ksh.ksh_state() rename to state_v10;
revoke all on function ksh.state_v10() from public, anon, authenticated;
alter function public.ksh_action(text,jsonb) set schema ksh;
alter function ksh.ksh_action(text,jsonb) rename to action_v10;
revoke all on function ksh.action_v10(text,jsonb) from public, anon, authenticated;

-- Trusted confirmed phone from auth.users, never supplied by clients.
create function ksh.verified_phone(u uuid) returns text language sql stable
set search_path='' as $$
 select case when regexp_replace(coalesce(phone,''),'^[+]','') ~ '^[1-9][0-9]{7,14}$'
             then '+'||regexp_replace(phone,'^[+]','') else null end
 from auth.users where id=u and phone_confirmed_at is not null
$$;
revoke all on function ksh.verified_phone(uuid) from public, anon, authenticated;

create function public.ksh_state() returns jsonb language sql stable security definer set search_path='' as $$
 select ksh.state_v10() || jsonb_build_object('schemaVersion','1.1','verifiedPhone',ksh.verified_phone(auth.uid()))
$$;
revoke all on function public.ksh_state() from public, anon, authenticated;
grant execute on function public.ksh_state() to anon, authenticated;

-- Retain registration ownership, authorization, audit, quota and transaction logic.
-- Participants must have a confirmed phone, and cannot spoof the official's contact.
-- Admin retains delegated/manual registration capability; never gets an OTP badge for manual contact.
create function public.ksh_action(p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p jsonb:=p_payload; ph text; res jsonb; rid uuid; verified_at timestamptz;
begin
 if u is null then raise exception 'Login diperlukan.'; end if;
 if jsonb_typeof(p) is distinct from 'object' then raise exception 'Payload tidak sah.'; end if;
 if p_action in ('register','registration_update') and not ksh.is_admin(u) then
   ph:=ksh.verified_phone(u);
   if ph is null then raise exception 'Verifikasi nomor WhatsApp official terlebih dahulu.'; end if;
   p:=p||jsonb_build_object('contact',ph);
   select phone_confirmed_at into verified_at from auth.users where id=u;
 end if;
 res:=ksh.action_v10(p_action,p);
 if p_action in ('register','registration_update') and ph is not null then
   rid:=(p->>'id')::uuid;
   update ksh.registrations set data=data||jsonb_build_object(
      'officialPhoneVerified',true,'officialPhoneVerifiedAt',verified_at)
      where id=rid and owner_id=u;
 end if;
 return res;
end$$;
revoke all on function public.ksh_action(text,jsonb) from public, anon, authenticated;
grant execute on function public.ksh_action(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
