create table public.bodhimart_delivery_locations (
  order_id uuid primary key references public.bodhimart_delivery_assignments(order_id) on delete cascade,
  partner_id uuid not null references public.profiles(id),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_m double precision not null check (accuracy_m between 0 and 5000),
  updated_at timestamptz not null default now()
);
alter table public.bodhimart_delivery_locations enable row level security;
revoke all on public.bodhimart_delivery_locations from public, anon, authenticated;

create function public.bodhimart_share_delivery_location(
  p_order_number text, p_latitude double precision, p_longitude double precision, p_accuracy_m double precision
) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_order uuid;
begin
  if p_latitude is null or p_longitude is null or p_accuracy_m is null
     or not (p_latitude between -90 and 90 and p_longitude between -180 and 180 and p_accuracy_m between 0 and 5000)
  then raise exception 'A valid location fix is required.' using errcode = '22023'; end if;

  select o.id into v_order
  from public.marketplace_orders o
  join public.bodhimart_delivery_assignments a on a.order_id = o.id
  join public.profiles p on p.id = a.partner_id
  join public.roles r on r.id = p.role_id
  where o.order_number = p_order_number and o.order_status = 'DISPATCHED'
    and a.partner_id = auth.uid() and p.is_active and r.code = 'DELIVERY'
  for update of o, a;
  if v_order is null then
    raise exception 'An active assigned delivery is required.' using errcode = '42501';
  end if;

  insert into public.bodhimart_delivery_locations (order_id, partner_id, latitude, longitude, accuracy_m)
  values (v_order, auth.uid(), p_latitude, p_longitude, p_accuracy_m)
  on conflict (order_id) do update set partner_id = excluded.partner_id, latitude = excluded.latitude,
    longitude = excluded.longitude, accuracy_m = excluded.accuracy_m, updated_at = statement_timestamp()
  where bodhimart_delivery_locations.partner_id <> excluded.partner_id
    or bodhimart_delivery_locations.updated_at <= statement_timestamp() - interval '10 seconds';
end;
$$;

create function public.bodhimart_stop_delivery_location(p_order_number text) returns void
language sql security definer set search_path = ''
as $$
  delete from public.bodhimart_delivery_locations l using public.marketplace_orders o
  where l.order_id=o.id and o.order_number=p_order_number and l.partner_id=auth.uid();
$$;

create function public.bodhimart_get_delivery_location(p_order_id uuid)
returns table (latitude double precision, longitude double precision, accuracy_m double precision, updated_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select l.latitude, l.longitude, l.accuracy_m, l.updated_at
  from public.bodhimart_delivery_locations l
  join public.marketplace_orders o on o.id = l.order_id
  join public.bodhimart_delivery_assignments a on a.order_id = l.order_id and a.partner_id = l.partner_id
  join public.profiles p on p.id = a.partner_id
  join public.roles r on r.id = p.role_id
  where o.id = p_order_id and o.customer_user_id = auth.uid() and o.order_status = 'DISPATCHED'
    and p.is_active and r.code = 'DELIVERY'
    and l.updated_at > statement_timestamp() - interval '90 seconds';
$$;

create function public.bodhimart_cleanup_delivery_location() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.order_status is distinct from 'DISPATCHED' then
    delete from public.bodhimart_delivery_locations where order_id = new.id;
  end if;
  return new;
end;
$$;

create trigger bodhimart_cleanup_delivery_location_on_status
after update of order_status on public.marketplace_orders
for each row when (old.order_status is distinct from new.order_status)
execute function public.bodhimart_cleanup_delivery_location();

create function public.bodhimart_reject_delivery_offer(p_order_id uuid) returns boolean
language sql security definer set search_path = ''
as $$
  with rejected as (
    update public.bodhimart_delivery_offers f set expires_at = statement_timestamp()
    where f.order_id = p_order_id and f.partner_id = auth.uid() and f.expires_at > statement_timestamp()
      and exists (select 1 from public.profiles p join public.roles r on r.id = p.role_id
                  where p.id = auth.uid() and p.is_active and r.code = 'DELIVERY')
    returning 1
  )
  select exists (select 1 from rejected);
$$;

revoke all on function public.bodhimart_share_delivery_location(text, double precision, double precision, double precision) from public, anon;
revoke all on function public.bodhimart_stop_delivery_location(text) from public, anon;
revoke all on function public.bodhimart_get_delivery_location(uuid) from public, anon;
revoke all on function public.bodhimart_reject_delivery_offer(uuid) from public, anon;
revoke all on function public.bodhimart_cleanup_delivery_location() from public, anon, authenticated;
grant execute on function public.bodhimart_share_delivery_location(text, double precision, double precision, double precision) to authenticated;
grant execute on function public.bodhimart_stop_delivery_location(text) to authenticated;
grant execute on function public.bodhimart_get_delivery_location(uuid) to authenticated;
grant execute on function public.bodhimart_reject_delivery_offer(uuid) to authenticated;
