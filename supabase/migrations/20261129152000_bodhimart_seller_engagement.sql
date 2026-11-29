create index if not exists marketplace_wishlist_product_idx
  on public.marketplace_wishlist_items (product_id);

create function public.get_bodhimart_seller_engagement()
returns table (product_count integer, order_count integer, wishlist_count integer, rating_count integer, average_rating numeric)
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*)::integer from public.marketplace_products p where p.seller_id = s.id),
    (select count(*)::integer from public.marketplace_seller_orders o where o.seller_id = s.id),
    (select count(*)::integer from public.marketplace_wishlist_items w
       join public.marketplace_products p on p.id=w.product_id where p.seller_id=s.id),
    (select count(*)::integer from public.marketplace_product_ratings r
       join public.marketplace_products p on p.id=r.product_id where p.seller_id=s.id),
    (select round(avg(r.rating),1) from public.marketplace_product_ratings r
       join public.marketplace_products p on p.id=r.product_id where p.seller_id=s.id)
  from public.marketplace_sellers s
  where s.user_id=auth.uid() and s.status='ACTIVE'
  order by s.id
  limit 1;
$$;
revoke execute on function public.get_bodhimart_seller_engagement() from public, anon;
grant execute on function public.get_bodhimart_seller_engagement() to authenticated;
