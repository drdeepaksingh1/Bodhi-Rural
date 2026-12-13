alter table public.bodhimart_delivery_partner_applications
  add column resubmitted_at timestamptz;

create function public.bodhimart_my_partner_application_details()
returns table(status text, full_name text, mobile text, pincode text, transport text, submitted_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select a.status, a.full_name, a.mobile, a.pincode, a.transport,
         coalesce(a.resubmitted_at, a.created_at)
  from public.bodhimart_delivery_partner_applications a
  where a.user_id = auth.uid();
$$;

create function public.bodhimart_reapply_delivery_partner(
  p_name text, p_mobile text, p_pin text, p_transport text, p_submitted_at timestamptz
)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null
  ) then
    raise exception 'Verify your email before applying.' using errcode = '42501';
  end if;

  update public.bodhimart_delivery_partner_applications a
  set full_name = btrim(p_name), mobile = btrim(p_mobile), pincode = btrim(p_pin),
      transport = p_transport, status = 'PENDING', reviewed_at = null, reviewed_by = null,
      resubmitted_at = greatest(clock_timestamp(), coalesce(a.resubmitted_at, a.created_at) + interval '1 microsecond')
  where a.user_id = auth.uid() and a.status = 'REJECTED'
    and coalesce(a.resubmitted_at, a.created_at) = p_submitted_at;
  return found;
end;
$$;

create or replace function public.bodhimart_pending_partner_applications()
returns table(user_id uuid, full_name text, mobile text, pincode text, transport text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_bodhi_super_admin() is not true then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;

  return query
    select a.user_id, a.full_name, a.mobile, a.pincode, a.transport,
           coalesce(a.resubmitted_at, a.created_at)
    from public.bodhimart_delivery_partner_applications a
    where a.status = 'PENDING'
    order by coalesce(a.resubmitted_at, a.created_at), a.user_id
    limit 100;
end;
$$;

create function public.bodhimart_review_partner_application(p_user uuid, p_approve boolean, p_submitted_at timestamptz)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  application public.bodhimart_delivery_partner_applications%rowtype;
  delivery_role uuid;
  existing_profile uuid;
begin
  if auth.uid() is null or public.is_bodhi_super_admin() is not true or p_approve is null then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;

  select * into application
  from public.bodhimart_delivery_partner_applications a
  where a.user_id = p_user and a.status = 'PENDING'
    and (coalesce(a.resubmitted_at, a.created_at) = p_submitted_at
      or (p_submitted_at is null and a.resubmitted_at is null))
  for update;
  if not found then
    raise exception 'This application changed. Refresh the application queue and review the latest submission.'
      using errcode = 'P0002';
  end if;

  if p_approve then
    select id into strict delivery_role from public.roles where code = 'DELIVERY';
    insert into public.profiles as profile (id, full_name, phone, role_id, is_active)
    values (p_user, application.full_name, application.mobile, delivery_role, true)
    on conflict(id) do update set role_id = excluded.role_id
    where profile.is_active and (profile.role_id is null or profile.role_id = delivery_role or exists (
      select 1 from public.roles r where r.id = profile.role_id and r.code = 'CUSTOMER'
    ))
    returning id into existing_profile;
    if existing_profile is null then
      raise exception 'This account already has a protected role or is inactive.' using errcode = '42501';
    end if;
  end if;

  update public.bodhimart_delivery_partner_applications
  set status = case when p_approve then 'APPROVED' else 'REJECTED' end,
      reviewed_at = statement_timestamp(), reviewed_by = auth.uid()
  where user_id = p_user;
end;
$$;

-- Older review forms can continue reviewing first submissions.
create or replace function public.bodhimart_review_partner_application(p_user uuid, p_approve boolean)
returns void language sql security invoker set search_path = ''
as $$
  select public.bodhimart_review_partner_application(p_user, p_approve, null::timestamptz);
$$;

revoke all on function public.bodhimart_my_partner_application_details() from public, anon;
revoke all on function public.bodhimart_reapply_delivery_partner(text, text, text, text, timestamptz) from public, anon;
revoke all on function public.bodhimart_review_partner_application(uuid, boolean, timestamptz) from public, anon;
grant execute on function public.bodhimart_my_partner_application_details() to authenticated;
grant execute on function public.bodhimart_reapply_delivery_partner(text, text, text, text, timestamptz) to authenticated;
grant execute on function public.bodhimart_review_partner_application(uuid, boolean, timestamptz) to authenticated;
