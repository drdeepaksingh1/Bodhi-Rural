-- Public menu fields are deliberately limited to active restaurants and public listings.
create function private.bodhimart_restaurant_menu()
returns table (
  listing_id uuid, product_code text, restaurant_id uuid, restaurant_name text,
  name text, description text, image_url text, category_slug text,
  price numeric, mrp numeric, available boolean, delivery_available boolean
)
language sql stable security definer set search_path = '' as $$
  with recursive restaurant_categories as (
    select c.id, c.slug from public.marketplace_categories c where c.slug = 'hotels-restaurants'
    union
    select c.id, c.slug from public.marketplace_categories c
    join restaurant_categories parent on c.parent_id = parent.id
  )
  select p.id, p.product_id::text, s.id, s.shop_name::text,
    p.name::text, p.description::text, p.image_url::text, c.slug::text,
    p.selling_price, p.mrp, coalesce(i.available_quantity >= coalesce(p.minimum_order_quantity, 1), false),
    coalesce(p.delivery_available, false)
  from public.marketplace_products p
  join restaurant_categories c on c.id = p.category_id
  join public.marketplace_sellers s on s.id = p.seller_id and s.status = 'ACTIVE'
  left join public.marketplace_inventory i on i.product_id = p.id
  where p.status = 'ACTIVE' and private.is_public_marketplace_product(p.id);
$$;

create function public.bodhimart_restaurant_menu()
returns table (
  listing_id uuid, product_code text, restaurant_id uuid, restaurant_name text,
  name text, description text, image_url text, category_slug text,
  price numeric, mrp numeric, available boolean, delivery_available boolean
)
language sql stable security invoker set search_path = '' as $$
  select * from private.bodhimart_restaurant_menu();
$$;

revoke all on function private.bodhimart_restaurant_menu(), public.bodhimart_restaurant_menu() from public;
grant execute on function private.bodhimart_restaurant_menu(), public.bodhimart_restaurant_menu() to anon, authenticated;

-- An order-again request restores quantities into the buyer's cart, keeping larger existing
-- quantities and skipping unavailable dishes. It never creates or pays for an order.
create function private.bodhimart_restore_order_to_cart(p_order uuid)
returns table (ready integer, unavailable integer)
language plpgsql security definer set search_path = '' as $$
declare
  buyer uuid := (select auth.uid());
  target_cart uuid;
  item record;
  touched integer;
  usable integer := 0;
  skipped integer := 0;
begin
  if buyer is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
    or not exists (
      select 1 from public.marketplace_orders o where o.id = p_order and o.customer_user_id = buyer
      and o.order_status in ('DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED')
    ) then raise exception 'Order unavailable' using errcode = '42501';
  end if;

  insert into public.marketplace_carts (user_id) values (buyer) on conflict (user_id) do nothing;
  select c.id into strict target_cart from public.marketplace_carts c where c.user_id = buyer for update;

  for item in
    select oi.product_id, oi.quantity as previous_quantity, m.price, m.available,
      p.minimum_order_quantity, p.maximum_order_quantity, i.available_quantity
    from (
      select oi.product_id, sum(oi.quantity) as quantity
      from public.marketplace_order_items oi where oi.order_id = p_order group by oi.product_id
    ) oi
    left join private.bodhimart_restaurant_menu() m on m.listing_id = oi.product_id
    left join public.marketplace_products p on p.id = m.listing_id
    left join public.marketplace_inventory i on i.product_id = m.listing_id
    order by oi.product_id
  loop
    if item.available is not true or item.previous_quantity < coalesce(item.minimum_order_quantity, 1)
      or item.previous_quantity > least(item.available_quantity, coalesce(item.maximum_order_quantity, item.available_quantity)) then
      skipped := skipped + 1;
      continue;
    end if;
    insert into public.marketplace_cart_items as ci (cart_id, product_id, quantity, price_snapshot)
    values (target_cart, item.product_id, item.previous_quantity, item.price)
    on conflict (cart_id, product_id) do update
      set quantity = greatest(ci.quantity, excluded.quantity), price_snapshot = excluded.price_snapshot, updated_at = now()
      where greatest(ci.quantity, excluded.quantity) <= least(item.available_quantity, coalesce(item.maximum_order_quantity, item.available_quantity));
    get diagnostics touched = row_count;
    usable := usable + touched;
    skipped := skipped + 1 - touched;
  end loop;
  return query select usable, skipped;
end;
$$;

create function public.bodhimart_restore_order_to_cart(p_order uuid)
returns table (ready integer, unavailable integer)
language sql security invoker set search_path = '' as $$
  select * from private.bodhimart_restore_order_to_cart(p_order);
$$;

revoke all on function private.bodhimart_restore_order_to_cart(uuid), public.bodhimart_restore_order_to_cart(uuid) from public, anon;
grant execute on function private.bodhimart_restore_order_to_cart(uuid), public.bodhimart_restore_order_to_cart(uuid) to authenticated;

-- The buyer receives the code and the assigned active courier can only verify it.
create table private.bodhimart_delivery_verification (
  order_id uuid primary key references public.marketplace_orders (id) on delete cascade,
  code text not null check (code ~ '^[0-9]{6}$'),
  failures smallint not null default 0 check (failures between 0 and 5)
);
alter table private.bodhimart_delivery_verification enable row level security;
revoke all on private.bodhimart_delivery_verification from public, anon, authenticated;

create function private.bodhimart_buyer_delivery_code(p_order uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  verification private.bodhimart_delivery_verification%rowtype;
  seed bytea;
begin
  if not exists (
    select 1 from public.marketplace_orders o
    join public.bodhimart_delivery_assignments a on a.order_id = o.id
    where o.id = p_order and o.customer_user_id = (select auth.uid())
      and o.order_status in ('DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY')
      and o.delivery_method in ('STANDARD', 'EXPRESS')
  ) then return null;
  end if;

  select * into verification from private.bodhimart_delivery_verification v where v.order_id = p_order;
  if not found then
    seed := extensions.gen_random_bytes(4);
    insert into private.bodhimart_delivery_verification (order_id, code)
    values (p_order, lpad(((get_byte(seed, 0)::bigint * 16777216 + get_byte(seed, 1) * 65536
      + get_byte(seed, 2) * 256 + get_byte(seed, 3)) % 1000000)::text, 6, '0'))
    on conflict (order_id) do nothing;
    select * into verification from private.bodhimart_delivery_verification v where v.order_id = p_order;
  end if;
  return case when verification.failures < 5 then verification.code end;
end;
$$;

create function private.bodhimart_courier_confirm_delivery(p_number text, p_code text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  verification private.bodhimart_delivery_verification%rowtype;
begin
  if p_code is null or p_code !~ '^[0-9]{6}$' or p_number is null or char_length(p_number) > 80 then
    return 'invalid';
  end if;
  select o.id into target
  from public.marketplace_orders o
  join public.bodhimart_delivery_assignments a on a.order_id = o.id
  join public.profiles p on p.id = a.partner_id and p.is_active
  join public.roles r on r.id = p.role_id and r.code = 'DELIVERY'
  where o.order_number = p_number and a.partner_id = (select auth.uid())
    and o.order_status in ('DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY')
    and o.delivery_method in ('STANDARD', 'EXPRESS')
  for update of o;
  if not found then return 'unavailable'; end if;
  if not exists (select 1 from public.marketplace_seller_orders so where so.order_id = target and so.status = 'DISPATCHED')
    or exists (select 1 from public.marketplace_seller_orders so where so.order_id = target
      and so.status not in ('DISPATCHED','DELIVERED','CANCELLED','RETURNED')) then return 'unavailable';
  end if;

  select * into verification from private.bodhimart_delivery_verification v where v.order_id = target for update;
  if not found then return 'code_required'; end if;
  if verification.failures >= 5 then return 'locked'; end if;
  if verification.code <> p_code then
    update private.bodhimart_delivery_verification v set failures = failures + 1 where v.order_id = target;
    return case when verification.failures = 4 then 'locked' else 'incorrect' end;
  end if;

  update public.marketplace_seller_orders so set status = 'DELIVERED', updated_at = now()
  where so.order_id = target and so.status = 'DISPATCHED';
  update public.marketplace_orders o set order_status = 'DELIVERED', updated_at = now() where o.id = target;
  delete from private.bodhimart_delivery_verification v where v.order_id = target;
  return 'delivered';
end;
$$;

create function private.bodhimart_my_delivery_dropoffs()
returns table (order_number text, recipient text, address_line1 text, address_line2 text, landmark text, pincode text)
language sql stable security definer set search_path = '' as $$
  select o.order_number::text, o.delivery_address_snapshot->>'recipient_name',
    o.delivery_address_snapshot->>'address_line1', o.delivery_address_snapshot->>'address_line2',
    o.delivery_address_snapshot->>'landmark', o.delivery_address_snapshot->>'pincode'
  from public.marketplace_orders o
  join public.bodhimart_delivery_assignments a on a.order_id = o.id
  join public.profiles p on p.id = a.partner_id and p.is_active
  join public.roles r on r.id = p.role_id and r.code = 'DELIVERY'
  where a.partner_id = (select auth.uid()) and o.delivery_method in ('STANDARD', 'EXPRESS')
    and o.order_status in ('DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY')
  order by a.assigned_at desc limit 100;
$$;

create function public.bodhimart_buyer_delivery_code(p_order uuid)
returns text language sql security invoker set search_path = '' as $$
  select private.bodhimart_buyer_delivery_code(p_order);
$$;
create function public.bodhimart_courier_confirm_delivery(p_number text, p_code text)
returns text language sql security invoker set search_path = '' as $$
  select private.bodhimart_courier_confirm_delivery(p_number, p_code);
$$;
create function public.bodhimart_my_delivery_dropoffs()
returns table (order_number text, recipient text, address_line1 text, address_line2 text, landmark text, pincode text)
language sql stable security invoker set search_path = '' as $$
  select * from private.bodhimart_my_delivery_dropoffs();
$$;

revoke all on function private.bodhimart_buyer_delivery_code(uuid), public.bodhimart_buyer_delivery_code(uuid),
  private.bodhimart_courier_confirm_delivery(text,text), public.bodhimart_courier_confirm_delivery(text,text),
  private.bodhimart_my_delivery_dropoffs(), public.bodhimart_my_delivery_dropoffs() from public, anon;
grant execute on function private.bodhimart_buyer_delivery_code(uuid), public.bodhimart_buyer_delivery_code(uuid),
  private.bodhimart_courier_confirm_delivery(text,text), public.bodhimart_courier_confirm_delivery(text,text),
  private.bodhimart_my_delivery_dropoffs(), public.bodhimart_my_delivery_dropoffs() to authenticated;
