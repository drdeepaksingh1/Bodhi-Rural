create table public.bodhimart_delivery_partner_applications (
 user_id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check (char_length(full_name) between 2 and 100),
 mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
 pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
 transport text not null check (transport in ('BICYCLE','TWO_WHEELER','OTHER')),
 status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by uuid references auth.users(id)
);
alter table public.bodhimart_delivery_partner_applications enable row level security;
revoke all on public.bodhimart_delivery_partner_applications from public, anon, authenticated;

create function public.bodhimart_apply_delivery_partner(p_name text,p_mobile text,p_pin text,p_transport text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
 if auth.uid() is null or not exists (select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then
  raise exception 'Verify your email before applying.' using errcode='42501';
 end if;
 insert into public.bodhimart_delivery_partner_applications(user_id,full_name,mobile,pincode,transport)
   values(auth.uid(),btrim(p_name),btrim(p_mobile),btrim(p_pin),p_transport)
 on conflict (user_id) do nothing;
end $$;

create function public.bodhimart_my_partner_application()
returns text language sql stable security definer set search_path = ''
as $$ select status from public.bodhimart_delivery_partner_applications where user_id=auth.uid(); $$;

create function public.bodhimart_pending_partner_applications()
returns table(user_id uuid, full_name text, mobile text, pincode text, transport text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
 if auth.uid() is null or not public.is_bodhi_super_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 return query select a.user_id,a.full_name,a.mobile,a.pincode,a.transport,a.created_at
 from public.bodhimart_delivery_partner_applications a where a.status='PENDING' order by a.created_at limit 100;
end $$;

create function public.bodhimart_review_partner_application(p_user uuid,p_approve boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare application public.bodhimart_delivery_partner_applications%rowtype;
  delivery_role uuid;
  existing_profile uuid;
begin
 if auth.uid() is null or not public.is_bodhi_super_admin() or p_approve is null then raise exception 'Administrator access required.' using errcode='42501'; end if;
 select * into strict application from public.bodhimart_delivery_partner_applications a
   where a.user_id=p_user and a.status='PENDING' for update;
 if p_approve then
  select id into strict delivery_role from public.roles where code='DELIVERY';
  insert into public.profiles as profile (id,full_name,phone,role_id,is_active)
   values(p_user,application.full_name,application.mobile,delivery_role,true)
   on conflict(id) do update set role_id=excluded.role_id
   where profile.is_active and (profile.role_id is null or profile.role_id=delivery_role or exists
     (select 1 from public.roles r where r.id=profile.role_id and r.code='CUSTOMER'))
   returning id into existing_profile;
  if existing_profile is null then raise exception 'This account already has a protected role or is inactive.' using errcode='42501'; end if;
 end if;
 update public.bodhimart_delivery_partner_applications
 set status=case when p_approve then 'APPROVED' else 'REJECTED' end, reviewed_at=statement_timestamp(),reviewed_by=auth.uid()
 where user_id=p_user;
end $$;

revoke all on function public.bodhimart_apply_delivery_partner(text,text,text,text) from public,anon;
revoke all on function public.bodhimart_my_partner_application() from public,anon;
revoke all on function public.bodhimart_pending_partner_applications() from public,anon;
revoke all on function public.bodhimart_review_partner_application(uuid,boolean) from public,anon;
grant execute on function public.bodhimart_apply_delivery_partner(text,text,text,text) to authenticated;
grant execute on function public.bodhimart_my_partner_application() to authenticated;
grant execute on function public.bodhimart_pending_partner_applications() to authenticated;
grant execute on function public.bodhimart_review_partner_application(uuid,boolean) to authenticated;
