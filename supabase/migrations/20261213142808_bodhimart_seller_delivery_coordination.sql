alter table public.marketplace_sellers
  add column pickup_latitude double precision,
  add column pickup_longitude double precision,
  add constraint marketplace_seller_pickup_coordinates check (
    (pickup_latitude is null and pickup_longitude is null) or
    (pickup_latitude is not null and pickup_longitude is not null
      and pickup_latitude between -90 and 90 and pickup_longitude between -180 and 180)
  );

create function bodhimart_payment_private.seller_pickup_point(p_seller uuid)
returns table(latitude double precision, longitude double precision)
language sql stable security invoker set search_path = '' as $$
  select coalesce(s.pickup_latitude, a.shop_latitude), coalesce(s.pickup_longitude, a.shop_longitude)
  from public.marketplace_sellers s
  left join public.marketplace_seller_applications a on a.id = s.application_id
  where s.id = p_seller and s.status = 'ACTIVE'
    and coalesce(s.pickup_latitude, a.shop_latitude) between -90 and 90
    and coalesce(s.pickup_longitude, a.shop_longitude) between -180 and 180;
$$;
revoke all on function bodhimart_payment_private.seller_pickup_point(uuid) from public, anon, authenticated;

create function public.bodhimart_seller_has_pickup_point(p_seller uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.marketplace_sellers s
    cross join lateral bodhimart_payment_private.seller_pickup_point(s.id) point
    where s.id = p_seller and s.user_id = auth.uid()
  );
$$;

create function public.bodhimart_update_seller_shop(
  p_seller uuid, p_shop_name text, p_mobile text, p_email text, p_address text,
  p_lat double precision, p_lon double precision, p_accuracy double precision
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  seller public.marketplace_sellers%rowtype;
  shop_name text := nullif(btrim(p_shop_name), '');
  contact_number text := nullif(regexp_replace(btrim(p_mobile), '[[:space:]()-]', '', 'g'), '');
  contact_email text := nullif(btrim(p_email), '');
  shop_address text := nullif(btrim(p_address), '');
  captured boolean := p_lat is not null or p_lon is not null or p_accuracy is not null;
begin
  select * into seller from public.marketplace_sellers s
    where s.id = p_seller and s.user_id = auth.uid() and s.status = 'ACTIVE' for update;
  if not found then
    raise exception 'An active seller account is required.' using errcode = '42501';
  end if;

  if shop_name is null or char_length(shop_name) not between 2 and 120
    or char_length(shop_address) > 500
    or (contact_number is not null and contact_number !~ '^[+]?[0-9]{10,15}$')
    or (contact_email is not null and (char_length(contact_email) > 254
      or contact_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')) then
    raise exception 'Check your shop name, address, and contact details.' using errcode = '22023';
  end if;

  if captured and (
    p_lat is null or not (p_lat between -90 and 90) or p_lon is null or not (p_lon between -180 and 180)
    or p_accuracy is null or not (p_accuracy between 0 and 150)
  ) then
    raise exception 'Capture a precise GPS location at your shop.' using errcode = '22023';
  end if;

  if not captured and nullif(btrim(seller.address), '') is distinct from shop_address
    and exists (select 1 from bodhimart_payment_private.seller_pickup_point(p_seller)) then
    raise exception 'Capture your shop GPS again when changing the pickup address.' using errcode = '22023';
  end if;

  update public.marketplace_sellers s
  set shop_name = btrim(p_shop_name), mobile = contact_number, email = contact_email, address = shop_address,
      pickup_latitude = coalesce(p_lat, s.pickup_latitude), pickup_longitude = coalesce(p_lon, s.pickup_longitude)
  where s.id = p_seller and s.user_id = auth.uid();
end;
$$;
revoke all on function public.bodhimart_seller_has_pickup_point(uuid) from public, anon;
revoke all on function public.bodhimart_update_seller_shop(uuid,text,text,text,text,double precision,double precision,double precision) from public, anon;
grant execute on function public.bodhimart_seller_has_pickup_point(uuid) to authenticated;
grant execute on function public.bodhimart_update_seller_shop(uuid,text,text,text,text,double precision,double precision,double precision) to authenticated;

-- Quick Delivery can use only a validated slot. Standard delivery and pickup retain the original checkout routine.
alter function public.place_marketplace_order(uuid,uuid,text,text) set schema bodhimart_payment_private;
revoke all on function bodhimart_payment_private.place_marketplace_order(uuid,uuid,text,text) from public, anon, authenticated;
create function public.place_marketplace_order(
  p_checkout_request_id uuid, p_delivery_address_id uuid, p_delivery_method text, p_customer_notes text default null
)
returns table(order_id uuid, order_number text, total_amount numeric)
language plpgsql security definer set search_path = '' as $$
begin
  if p_delivery_method = 'EXPRESS' then
    raise exception 'Choose a Quick Delivery slot with GPS in checkout.' using errcode = '22023';
  end if;
  return query
    select * from bodhimart_payment_private.place_marketplace_order(
      p_checkout_request_id, p_delivery_address_id, p_delivery_method, p_customer_notes
    );
end;
$$;
revoke all on function public.place_marketplace_order(uuid,uuid,text,text) from public, anon;
grant execute on function public.place_marketplace_order(uuid,uuid,text,text) to authenticated;

create or replace function public.bodhimart_quick_gps_eligible(p_slot uuid,p_lat double precision,p_lon double precision,p_accuracy double precision)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.bodhimart_delivery_slots s
    join public.marketplace_sellers seller on seller.id=s.seller_id and seller.status='ACTIVE'
    cross join lateral bodhimart_payment_private.seller_pickup_point(seller.id) point
    where s.id=p_slot and s.quick_minutes is not null
      and exists (select 1 from public.profiles p join public.roles r on r.id=p.role_id where p.is_active and r.code='DELIVERY')
      and s.ends_at <= statement_timestamp() + make_interval(mins=>s.quick_minutes)
      and p_lat between -90 and 90 and p_lon between -180 and 180 and p_accuracy between 0 and 150
      and 6371 * acos(least(1::double precision,greatest(-1::double precision,
        sin(radians(p_lat))*sin(radians(point.latitude))
        + cos(radians(p_lat))*cos(radians(point.latitude))*cos(radians(p_lon-point.longitude)))))
        + p_accuracy/1000 <= s.quick_radius_km
  );
$$;

create or replace function public.bodhimart_create_quick_delivery_slot(
 p_seller uuid,p_pincode text,p_start timestamptz,p_end timestamptz,p_capacity integer,p_fee numeric,p_minutes integer,p_radius numeric
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare slot_id uuid;
begin
 if auth.uid() is null or public.is_bodhi_super_admin() is not true then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_minutes is null or p_minutes not in (15,30,60,90,120) or p_radius is null or p_radius <= 0 or p_radius > 10
   or p_end > p_start + make_interval(mins=>p_minutes)
   or not exists (
     select 1 from bodhimart_payment_private.seller_pickup_point(p_seller)
   ) then raise exception 'Quick delivery requires a seller GPS point, a valid radius and a supported time.' using errcode='22023'; end if;
 if not exists (select 1 from public.profiles p join public.roles r on r.id=p.role_id where p.is_active and r.code='DELIVERY') then
   raise exception 'Approve an active delivery partner before opening quick delivery.' using errcode='22023';
 end if;
 slot_id:=public.bodhimart_create_delivery_slot(p_seller,p_pincode,p_start,p_end,p_capacity,p_fee);
 update public.bodhimart_delivery_slots set quick_minutes=p_minutes,quick_radius_km=p_radius where id=slot_id;
 return slot_id;
end $$;

create or replace function public.bodhimart_place_delivery_slot_order(
  p_checkout_request_id uuid, p_delivery_address_id uuid, p_slot uuid, p_expected_fee numeric, p_customer_notes text, p_lat double precision, p_lon double precision, p_accuracy double precision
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

  if slot.quick_minutes is not null then
    perform 1 from public.marketplace_sellers where id = slot.seller_id for share;
  end if;

  if (slot.quick_minutes is null and p_lat is not null) or
     (slot.quick_minutes is not null and not public.bodhimart_quick_gps_eligible(slot.id,p_lat,p_lon,p_accuracy)) then
    raise exception 'A current GPS location in the delivery area is required for quick delivery.' using errcode='22023';
  end if;

  select * into strict placed from bodhimart_payment_private.place_marketplace_order(
    p_checkout_request_id, p_delivery_address_id, case when slot.quick_minutes is null then 'STANDARD' else 'EXPRESS' end, p_customer_notes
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
    and o.delivery_method=case when slot.quick_minutes is null then 'STANDARD' else 'EXPRESS' end and o.delivery_address_snapshot->>'pincode'=slot.pincode
  returning o.id,o.order_number,o.total_amount into order_id,order_number,total_amount;
  if not found then raise exception 'Delivery changed while placing the order. Refresh checkout.' using errcode = '22023'; end if;
  return next;
end $$;

alter table public.bodhimart_order_messages
  add column audience text not null default 'buyer_seller' check (audience in ('buyer_seller','delivery'));

create index bodhimart_order_messages_audience_idx
  on public.bodhimart_order_messages(seller_order_id, audience, created_at desc, id desc);
grant insert (audience) on public.bodhimart_order_messages to authenticated;

create function bodhimart_payment_private.is_order_delivery_partner(p_order uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.bodhimart_delivery_assignments a
    join public.marketplace_orders o on o.id = a.order_id
    join public.profiles p on p.id = a.partner_id and p.is_active
    join public.roles r on r.id = p.role_id and r.code = 'DELIVERY'
    where a.order_id = p_order and a.partner_id = auth.uid()
      and o.order_status not in ('CANCELLED','RETURNED','REFUNDED')
  );
$$;
revoke all on function bodhimart_payment_private.is_order_delivery_partner(uuid) from public, anon, authenticated;

create function bodhimart_payment_private.can_message_delivery_order(p_package uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select bodhimart_payment_private.can_message_seller_order(p_package) or exists (
    select 1 from public.marketplace_seller_orders so
    join public.marketplace_sellers s on s.id = so.seller_id and s.status = 'ACTIVE'
    where so.id = p_package and bodhimart_payment_private.is_order_delivery_partner(so.order_id)
  );
$$;
revoke all on function bodhimart_payment_private.can_message_delivery_order(uuid) from public, anon, authenticated;
grant execute on function bodhimart_payment_private.can_message_delivery_order(uuid) to authenticated;

alter policy seller_order_message_read on public.bodhimart_order_messages using (
  (audience = 'buyer_seller' and bodhimart_payment_private.can_message_seller_order(seller_order_id))
  or (audience = 'delivery' and bodhimart_payment_private.can_message_delivery_order(seller_order_id))
);
alter policy seller_order_message_send on public.bodhimart_order_messages with check (
  sender_id = (select auth.uid()) and (
    (audience = 'buyer_seller' and bodhimart_payment_private.can_message_seller_order(seller_order_id))
    or (audience = 'delivery' and bodhimart_payment_private.can_message_delivery_order(seller_order_id))
  )
);

create function public.bodhimart_delivery_chat_messages(p_package uuid)
returns table(id uuid, sender_id uuid, sender_role text, body text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.sender_id,
    case when m.sender_id = o.customer_user_id then 'buyer'
         when m.sender_id = s.user_id then 'seller'
         else 'delivery' end,
    m.body, m.created_at
  from public.bodhimart_order_messages m
  join public.marketplace_seller_orders so on so.id = m.seller_order_id
  join public.marketplace_orders o on o.id = so.order_id
  join public.marketplace_sellers s on s.id = so.seller_id
  where m.seller_order_id = p_package and m.audience = 'delivery'
    and bodhimart_payment_private.can_message_delivery_order(p_package)
  order by m.created_at desc, m.id desc limit 100;
$$;

create function public.bodhimart_my_delivery_chat_packages(p_order_number text)
returns table(
  id uuid, seller_order_number text, status text, shop_name text, shop_address text,
  pickup_latitude double precision, pickup_longitude double precision
)
language sql stable security definer set search_path = '' as $$
  select so.id, so.seller_order_number::text, so.status::text, s.shop_name, s.address, point.latitude, point.longitude
  from public.marketplace_orders o
  join public.marketplace_seller_orders so on so.order_id = o.id
  join public.marketplace_sellers s on s.id = so.seller_id and s.status = 'ACTIVE'
  left join lateral bodhimart_payment_private.seller_pickup_point(s.id) point on true
  where o.order_number = p_order_number and bodhimart_payment_private.is_order_delivery_partner(o.id)
  order by so.seller_order_number, so.id;
$$;
revoke all on function public.bodhimart_delivery_chat_messages(uuid) from public, anon;
revoke all on function public.bodhimart_my_delivery_chat_packages(text) from public, anon;
grant execute on function public.bodhimart_delivery_chat_messages(uuid) to authenticated;
grant execute on function public.bodhimart_my_delivery_chat_packages(text) to authenticated;
