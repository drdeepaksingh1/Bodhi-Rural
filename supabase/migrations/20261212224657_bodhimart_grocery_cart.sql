-- Existing cart RLS scopes every read and write in this invoker function.
create function public.bodhimart_change_cart_quantity(p_product uuid, p_direction integer)
returns table (result text, quantity numeric, unit_price numeric)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  buyer uuid := (select auth.uid());
  cart uuid;
  existing public.marketplace_cart_items%rowtype;
  listing record;
  minimum numeric;
  maximum numeric;
  next_quantity numeric;
begin
  if buyer is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'Buyer sign-in is required' using errcode = '42501';
  end if;
  if p_product is null or p_direction is null or p_direction not in (-1, 1) then
    raise exception 'Invalid cart action' using errcode = '22023';
  end if;

  select p.selling_price, p.minimum_order_quantity, p.maximum_order_quantity, i.available_quantity into listing
  from public.marketplace_public_products p
  left join public.marketplace_public_inventory i on i.product_id = p.id
  where p.id = p_product and p.status = 'ACTIVE';
  minimum := coalesce(listing.minimum_order_quantity, 1);
  maximum := least(coalesce(listing.available_quantity, 0), coalesce(listing.maximum_order_quantity, listing.available_quantity, 0));

  if p_direction = 1 then
    if listing.selling_price is null or maximum < minimum then
      return query select 'unavailable'::text, null::numeric, null::numeric;
      return;
    end if;
    insert into public.marketplace_carts (user_id) values (buyer) on conflict (user_id) do nothing;
  end if;

  select c.id into cart from public.marketplace_carts c where c.user_id = buyer for update;
  select i.* into existing from public.marketplace_cart_items i
  where i.cart_id = cart and i.product_id = p_product for update;

  if p_direction = -1 then
    if existing.id is null then
      return query select 'updated'::text, 0::numeric, null::numeric;
    elsif existing.quantity <= minimum then
      delete from public.marketplace_cart_items i where i.id = existing.id;
      return query select 'updated'::text, 0::numeric, null::numeric;
    else
      next_quantity := greatest(minimum, existing.quantity - 1);
      update public.marketplace_cart_items i set quantity = next_quantity, updated_at = now() where i.id = existing.id;
      return query select 'updated'::text, next_quantity, existing.price_snapshot;
    end if;
    return;
  end if;

  next_quantity := greatest(minimum, coalesce(existing.quantity + 1, minimum));
  if next_quantity > maximum then
    return query select 'limit'::text, coalesce(existing.quantity, 0), listing.selling_price::numeric;
    return;
  end if;

  insert into public.marketplace_cart_items as line (cart_id, product_id, quantity, price_snapshot)
  values (cart, p_product, next_quantity, listing.selling_price)
  on conflict (cart_id, product_id) do update
    set quantity = greatest(minimum, line.quantity + 1), price_snapshot = excluded.price_snapshot, updated_at = now()
    where greatest(minimum, line.quantity + 1) <= maximum
  returning line.quantity into next_quantity;
  if not found then
    return query select 'limit'::text, null::numeric, null::numeric;
    return;
  end if;
  return query select 'updated'::text, next_quantity, listing.selling_price::numeric;
end;
$$;

revoke all on function public.bodhimart_change_cart_quantity(uuid, integer) from public, anon;
grant execute on function public.bodhimart_change_cart_quantity(uuid, integer) to authenticated;
