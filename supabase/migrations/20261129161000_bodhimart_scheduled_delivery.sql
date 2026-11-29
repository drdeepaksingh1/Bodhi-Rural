create table public.bodhimart_delivery_slots (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_sellers(id),
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity between 1 and 100),
  fee numeric(10,2) not null check (fee between 0 and 5000),
  open boolean not null default true,
  check (ends_at > starts_at),
  unique (seller_id, pincode, starts_at)
);
alter table public.bodhimart_delivery_slots enable row level security;
revoke all on public.bodhimart_delivery_slots from public, anon, authenticated;

alter table public.marketplace_orders
  add column delivery_slot_id uuid references public.bodhimart_delivery_slots(id),
  add column delivery_window_start timestamptz,
  add column delivery_window_end timestamptz;
create index marketplace_orders_delivery_slot_idx on public.marketplace_orders(delivery_slot_id)
  where delivery_slot_id is not null;

create function public.bodhimart_slot_admin_options()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_bodhi_super_admin() then
    raise exception 'An active super administrator is required.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'sellers', coalesce((select jsonb_agg(x) from (
      select id, seller_id, shop_name from public.marketplace_sellers where status = 'ACTIVE' order by seller_id limit 500
    ) x), '[]'::jsonb),
    'slots', coalesce((select jsonb_agg(x) from (
      select s.id, m.seller_id as seller_code, s.pincode, s.starts_at, s.ends_at, s.capacity, s.fee, s.open,
        (select count(*) from public.marketplace_orders o where o.delivery_slot_id=s.id
          and o.order_status not in ('CANCELLED','RETURNED','REFUNDED')) as booked
      from public.bodhimart_delivery_slots s join public.marketplace_sellers m on m.id=s.seller_id
      where s.ends_at > statement_timestamp() order by s.starts_at limit 200
    ) x), '[]'::jsonb)
  );
end $$;

create function public.bodhimart_create_delivery_slot(
  p_seller uuid, p_pincode text, p_start timestamptz, p_end timestamptz, p_capacity integer, p_fee numeric
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare result uuid;
begin
  if auth.uid() is null or not public.is_bodhi_super_admin() then
    raise exception 'An active super administrator is required.' using errcode = '42501';
  end if;
  if p_start <= statement_timestamp() or p_start > statement_timestamp() + interval '30 days'
     or p_end > p_start + interval '8 hours'
     or not exists (select 1 from public.marketplace_sellers where id=p_seller and status='ACTIVE') then
    raise exception 'Choose an active seller and a future slot within 30 days.' using errcode = '22023';
  end if;
  insert into public.bodhimart_delivery_slots(seller_id,pincode,starts_at,ends_at,capacity,fee)
    values(p_seller,p_pincode,p_start,p_end,p_capacity,p_fee) returning id into result;
  return result;
end $$;

create function public.bodhimart_close_delivery_slot(p_slot uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_bodhi_super_admin() then
    raise exception 'An active super administrator is required.' using errcode = '42501';
  end if;
  update public.bodhimart_delivery_slots set open=false where id=p_slot;
end $$;

create function public.bodhimart_checkout_delivery_slots(p_address uuid)
returns table(id uuid, starts_at timestamptz, ends_at timestamptz, fee numeric)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.starts_at, s.ends_at, s.fee
  from public.bodhimart_delivery_slots s
  join public.marketplace_customer_addresses a on a.pincode=s.pincode and a.id=p_address and a.user_id=auth.uid()
  join public.marketplace_carts cart on cart.user_id=auth.uid()
  where s.open and s.starts_at > statement_timestamp()
    and exists (select 1 from public.marketplace_cart_items i where i.cart_id=cart.id)
    and not exists (
      select 1 from public.marketplace_cart_items i left join public.marketplace_products p on p.id=i.product_id
      where i.cart_id=cart.id and (p.seller_id is distinct from s.seller_id or p.delivery_available is distinct from true or p.status is distinct from 'ACTIVE')
    )
    and (select count(*) from public.marketplace_orders o where o.delivery_slot_id=s.id
      and o.order_status not in ('CANCELLED','RETURNED','REFUNDED')) < s.capacity
  order by s.starts_at limit 40;
$$;

create function public.bodhimart_place_scheduled_order(
  p_checkout_request_id uuid, p_delivery_address_id uuid, p_slot uuid, p_expected_fee numeric, p_customer_notes text
) returns table(order_id uuid, order_number text, total_amount numeric)
language plpgsql security definer set search_path = ''
as $$
declare
  customer uuid := auth.uid();
  slot public.bodhimart_delivery_slots%rowtype;
  previous public.marketplace_orders%rowtype;
  placed record;
begin
  if customer is null or p_checkout_request_id is null then
    raise exception 'Sign in to book a delivery slot.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(customer::text || p_checkout_request_id::text,0));
  select o.* into previous from public.marketplace_orders o
  where o.customer_user_id=customer and o.checkout_request_id=p_checkout_request_id;
  if found then
    if previous.delivery_slot_id is distinct from p_slot then
      raise exception 'This checkout request already belongs to another delivery option.' using errcode = '22023';
    end if;
    return query select previous.id, previous.order_number, previous.total_amount; return;
  end if;

  select s.* into slot from public.bodhimart_delivery_slots s where s.id=p_slot for update;
  if not found or not slot.open or slot.starts_at <= clock_timestamp() or slot.fee is distinct from p_expected_fee
    or not exists (select 1 from public.marketplace_customer_addresses a
      where a.id=p_delivery_address_id and a.user_id=customer and a.pincode=slot.pincode)
    or (select count(*) from public.marketplace_orders o where o.delivery_slot_id=slot.id
      and o.order_status not in ('CANCELLED','RETURNED','REFUNDED')) >= slot.capacity then
    raise exception 'That delivery window is unavailable. Refresh checkout and choose another window.' using errcode = '22023';
  end if;

  select * into strict placed from public.place_marketplace_order(
    p_checkout_request_id, p_delivery_address_id, 'STANDARD', p_customer_notes
  );
  if not exists (select 1 from public.marketplace_order_items i where i.order_id=placed.order_id)
    or exists (
      select 1 from public.marketplace_order_items i left join public.marketplace_products p on p.id=i.product_id
      where i.order_id=placed.order_id and (i.seller_id is distinct from slot.seller_id or p.delivery_available is distinct from true)
    ) then
    raise exception 'This delivery window is unavailable for one or more items in your cart.' using errcode = '22023';
  end if;

  update public.marketplace_orders o set delivery_slot_id=slot.id, delivery_window_start=slot.starts_at,
    delivery_window_end=slot.ends_at, delivery_charge=slot.fee, total_amount=o.total_amount+slot.fee
  where o.id=placed.order_id and o.customer_user_id=customer and o.delivery_slot_id is null
    and o.delivery_method='STANDARD' and o.delivery_address_snapshot->>'pincode'=slot.pincode
  returning o.id,o.order_number,o.total_amount into order_id,order_number,total_amount;
  if not found then raise exception 'Delivery changed while placing the order. Refresh checkout.' using errcode = '22023'; end if;
  return next;
end $$;

revoke all on function public.bodhimart_slot_admin_options() from public, anon;
revoke all on function public.bodhimart_create_delivery_slot(uuid,text,timestamptz,timestamptz,integer,numeric) from public, anon;
revoke all on function public.bodhimart_close_delivery_slot(uuid) from public, anon;
revoke all on function public.bodhimart_checkout_delivery_slots(uuid) from public, anon;
revoke all on function public.bodhimart_place_scheduled_order(uuid,uuid,uuid,numeric,text) from public, anon;
grant execute on function public.bodhimart_slot_admin_options() to authenticated;
grant execute on function public.bodhimart_create_delivery_slot(uuid,text,timestamptz,timestamptz,integer,numeric) to authenticated;
grant execute on function public.bodhimart_close_delivery_slot(uuid) to authenticated;
grant execute on function public.bodhimart_checkout_delivery_slots(uuid) to authenticated;
grant execute on function public.bodhimart_place_scheduled_order(uuid,uuid,uuid,numeric,text) to authenticated;

create or replace function public.bodhimart_delivery_dispatch_options()
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or not public.is_bodhi_super_admin() then
    raise exception 'Only an active super administrator can manage deliveries.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'orders', coalesce((
      select jsonb_agg(to_jsonb(o) order by o.created_at desc, o.id)
      from (
        select o.id, o.order_number, o.order_status, o.created_at, a.partner_id, o.delivery_window_start, o.delivery_window_end
        from public.marketplace_orders o
        left join public.bodhimart_delivery_assignments a on a.order_id = o.id
        where o.delivery_method in ('STANDARD','EXPRESS')
          and o.order_status in ('CONFIRMED','PROCESSING','PACKED','READY_FOR_DISPATCH')
        order by o.created_at desc, o.id
        limit 100
      ) o
    ), '[]'::jsonb),
    'partners', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(nullif(p.full_name, ''), p.id::text))
        order by p.full_name, p.id)
      from public.profiles p
      join public.roles r on r.id = p.role_id
      where p.is_active and r.code = 'DELIVERY'
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.bodhimart_delivery_dispatch_options() from public, anon, authenticated;
grant execute on function public.bodhimart_delivery_dispatch_options() to authenticated;

create function public.bodhimart_seller_delivery_windows(p_orders uuid[])
returns table(order_id uuid, delivery_window_start timestamptz, delivery_window_end timestamptz)
language sql stable security definer set search_path = ''
as $$
  select distinct o.id, o.delivery_window_start, o.delivery_window_end
  from public.marketplace_orders o
  join public.marketplace_seller_orders so on so.order_id=o.id
  join public.marketplace_sellers s on s.id=so.seller_id
  where s.user_id=auth.uid() and s.status='ACTIVE'
    and o.id=any(p_orders[1:100]) and o.delivery_slot_id is not null;
$$;
revoke all on function public.bodhimart_seller_delivery_windows(uuid[]) from public, anon;
grant execute on function public.bodhimart_seller_delivery_windows(uuid[]) to authenticated;
