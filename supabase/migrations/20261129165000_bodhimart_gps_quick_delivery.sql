alter table public.bodhimart_delivery_slots
  add column quick_minutes integer check (quick_minutes in (15,30,60,90,120)),
  add column quick_radius_km numeric check (quick_radius_km > 0 and quick_radius_km <= 10),
  add constraint bodhimart_quick_slot_config check ((quick_minutes is null) = (quick_radius_km is null));

create function public.bodhimart_quick_gps_eligible(p_slot uuid,p_lat double precision,p_lon double precision,p_accuracy double precision)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.bodhimart_delivery_slots s
    join public.marketplace_sellers seller on seller.id=s.seller_id and seller.status='ACTIVE'
    join public.marketplace_seller_applications a on a.id=seller.application_id
    where s.id=p_slot and s.quick_minutes is not null
      and exists (select 1 from public.profiles p join public.roles r on r.id=p.role_id where p.is_active and r.code='DELIVERY')
      and s.ends_at <= statement_timestamp() + make_interval(mins=>s.quick_minutes)
      and p_lat between -90 and 90 and p_lon between -180 and 180 and p_accuracy between 0 and 150
      and a.shop_latitude between -90 and 90 and a.shop_longitude between -180 and 180
      and 6371 * acos(least(1::double precision,greatest(-1::double precision,
        sin(radians(p_lat))*sin(radians(a.shop_latitude))
        + cos(radians(p_lat))*cos(radians(a.shop_latitude))*cos(radians(p_lon-a.shop_longitude)))))
        + p_accuracy/1000 <= s.quick_radius_km
  );
$$;
revoke all on function public.bodhimart_quick_gps_eligible(uuid,double precision,double precision,double precision) from public,anon,authenticated;

create function public.bodhimart_create_quick_delivery_slot(
 p_seller uuid,p_pincode text,p_start timestamptz,p_end timestamptz,p_capacity integer,p_fee numeric,p_minutes integer,p_radius numeric
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare slot_id uuid;
begin
 if auth.uid() is null or not public.is_bodhi_super_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_minutes is null or p_minutes not in (15,30,60,90,120) or p_radius is null or p_radius <= 0 or p_radius > 10
   or p_end > p_start + make_interval(mins=>p_minutes)
   or not exists (
     select 1 from public.marketplace_sellers s join public.marketplace_seller_applications a on a.id=s.application_id
     where s.id=p_seller and a.shop_latitude between -90 and 90 and a.shop_longitude between -180 and 180
   ) then raise exception 'Quick delivery requires a seller GPS point, a valid radius and a supported time.' using errcode='22023'; end if;
 if not exists (select 1 from public.profiles p join public.roles r on r.id=p.role_id where p.is_active and r.code='DELIVERY') then
   raise exception 'Approve an active delivery partner before opening quick delivery.' using errcode='22023';
 end if;
 slot_id:=public.bodhimart_create_delivery_slot(p_seller,p_pincode,p_start,p_end,p_capacity,p_fee);
 update public.bodhimart_delivery_slots set quick_minutes=p_minutes,quick_radius_km=p_radius where id=slot_id;
 return slot_id;
end $$;
revoke all on function public.bodhimart_create_quick_delivery_slot(uuid,text,timestamptz,timestamptz,integer,numeric,integer,numeric) from public,anon;
grant execute on function public.bodhimart_create_quick_delivery_slot(uuid,text,timestamptz,timestamptz,integer,numeric,integer,numeric) to authenticated;

create or replace function public.bodhimart_checkout_delivery_slots(p_address uuid)
returns table(id uuid, starts_at timestamptz, ends_at timestamptz, fee numeric)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.starts_at, s.ends_at, s.fee
  from public.bodhimart_delivery_slots s
  join public.marketplace_customer_addresses a on a.pincode=s.pincode and a.id=p_address and a.user_id=auth.uid()
  join public.marketplace_carts cart on cart.user_id=auth.uid()
  where s.quick_minutes is null and s.open and s.starts_at > statement_timestamp()
    and exists (select 1 from public.marketplace_cart_items i where i.cart_id=cart.id)
    and not exists (
      select 1 from public.marketplace_cart_items i left join public.marketplace_products p on p.id=i.product_id
      where i.cart_id=cart.id and (p.seller_id is distinct from s.seller_id or p.delivery_available is distinct from true or p.status is distinct from 'ACTIVE')
    )
    and (select count(*) from public.marketplace_orders o where o.delivery_slot_id=s.id
      and o.order_status not in ('CANCELLED','RETURNED','REFUNDED')) < s.capacity
  order by s.starts_at limit 40;
$$;

create function public.bodhimart_checkout_quick_slots(p_address uuid,p_lat double precision,p_lon double precision,p_accuracy double precision)
returns table(id uuid, starts_at timestamptz, ends_at timestamptz, fee numeric, quick_minutes integer)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.starts_at, s.ends_at, s.fee, s.quick_minutes
  from public.bodhimart_delivery_slots s
  join public.marketplace_customer_addresses a on a.pincode=s.pincode and a.id=p_address and a.user_id=auth.uid()
  join public.marketplace_carts cart on cart.user_id=auth.uid()
  where public.bodhimart_quick_gps_eligible(s.id,p_lat,p_lon,p_accuracy) and s.open and s.starts_at > statement_timestamp()
    and exists (select 1 from public.marketplace_cart_items i where i.cart_id=cart.id)
    and not exists (
      select 1 from public.marketplace_cart_items i left join public.marketplace_products p on p.id=i.product_id
      where i.cart_id=cart.id and (p.seller_id is distinct from s.seller_id or p.delivery_available is distinct from true or p.status is distinct from 'ACTIVE')
    )
    and (select count(*) from public.marketplace_orders o where o.delivery_slot_id=s.id
      and o.order_status not in ('CANCELLED','RETURNED','REFUNDED')) < s.capacity
  order by s.starts_at limit 40;
$$;

create function public.bodhimart_place_delivery_slot_order(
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

  if (slot.quick_minutes is null and p_lat is not null) or
     (slot.quick_minutes is not null and not public.bodhimart_quick_gps_eligible(slot.id,p_lat,p_lon,p_accuracy)) then
    raise exception 'A current GPS location in the delivery area is required for quick delivery.' using errcode='22023';
  end if;

  select * into strict placed from public.place_marketplace_order(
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


create or replace function public.bodhimart_place_scheduled_order(
 p_checkout_request_id uuid,p_delivery_address_id uuid,p_slot uuid,p_expected_fee numeric,p_customer_notes text
) returns table(order_id uuid,order_number text,total_amount numeric)
language sql security definer set search_path = ''
as $$ select * from public.bodhimart_place_delivery_slot_order(p_checkout_request_id,p_delivery_address_id,p_slot,p_expected_fee,p_customer_notes,null,null,null); $$;

create function public.bodhimart_place_quick_order(
 p_checkout_request_id uuid,p_delivery_address_id uuid,p_slot uuid,p_expected_fee numeric,p_customer_notes text,
 p_lat double precision,p_lon double precision,p_accuracy double precision
) returns table(order_id uuid,order_number text,total_amount numeric)
language plpgsql security definer set search_path = ''
as $$
begin
 if p_lat is null or p_lon is null or p_accuracy is null then
   raise exception 'GPS is required for quick delivery.' using errcode='22023';
 end if;
 return query select * from public.bodhimart_place_delivery_slot_order(p_checkout_request_id,p_delivery_address_id,p_slot,p_expected_fee,p_customer_notes,p_lat,p_lon,p_accuracy);
end $$;

revoke all on function public.bodhimart_place_delivery_slot_order(uuid,uuid,uuid,numeric,text,double precision,double precision,double precision) from public,anon,authenticated;
revoke all on function public.bodhimart_place_quick_order(uuid,uuid,uuid,numeric,text,double precision,double precision,double precision) from public,anon;
revoke all on function public.bodhimart_checkout_quick_slots(uuid,double precision,double precision,double precision) from public,anon;
grant execute on function public.bodhimart_place_quick_order(uuid,uuid,uuid,numeric,text,double precision,double precision,double precision) to authenticated;
grant execute on function public.bodhimart_checkout_quick_slots(uuid,double precision,double precision,double precision) to authenticated;
