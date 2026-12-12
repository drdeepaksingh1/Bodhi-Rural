-- Expose only the fields an active seller needs for orders assigned to that seller.
create function bodhimart_payment_private.seller_order_context(p_orders uuid[])
returns table (
  id uuid, order_number text, order_status text, payment_status text,
  payment_method text, delivery_method text, razorpay_collection_state text, customer_notes text
)
language sql stable security definer set search_path = '' as $$
  select o.id, o.order_number::text, o.order_status::text, o.payment_status::text,
         o.payment_method::text, o.delivery_method::text, o.razorpay_collection_state::text,
         o.customer_notes::text
  from public.marketplace_orders o
  where cardinality(p_orders) between 1 and 100
    and o.id = any (p_orders)
    and exists (
      select 1
      from public.marketplace_seller_orders so
      join public.marketplace_sellers s on s.id = so.seller_id
      where so.order_id = o.id and s.status = 'ACTIVE' and s.user_id = (select auth.uid())
    );
$$;

create function public.bodhimart_seller_order_context(p_orders uuid[])
returns table (
  id uuid, order_number text, order_status text, payment_status text,
  payment_method text, delivery_method text, razorpay_collection_state text, customer_notes text
)
language sql stable security invoker set search_path = '' as $$
  select * from bodhimart_payment_private.seller_order_context(p_orders);
$$;

revoke all on function bodhimart_payment_private.seller_order_context(uuid[]) from public, anon, authenticated;
revoke all on function public.bodhimart_seller_order_context(uuid[]) from public, anon, authenticated;
grant execute on function bodhimart_payment_private.seller_order_context(uuid[]) to authenticated;
grant execute on function public.bodhimart_seller_order_context(uuid[]) to authenticated;
