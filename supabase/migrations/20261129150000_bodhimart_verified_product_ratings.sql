create table public.marketplace_product_ratings (
  product_id uuid not null references public.marketplace_products(id) on delete cascade,
  customer_user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (product_id, customer_user_id)
);

alter table public.marketplace_product_ratings enable row level security;
revoke all on table public.marketplace_product_ratings from public, anon, authenticated;

create function public.can_rate_bodhimart_product(p_product uuid, p_customer uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_customer is not null and exists (
    select 1
    from public.marketplace_order_items i
    join public.marketplace_orders o on o.id = i.order_id
    where i.product_id = p_product and o.customer_user_id = p_customer
      and o.order_status not in ('CANCELLED', 'RETURNED', 'REFUNDED')
      and (
        exists (
          select 1 from public.marketplace_seller_orders so
          where so.order_id = o.id and so.seller_id = i.seller_id and so.status = 'DELIVERED'
        )
        or (
          o.order_status = 'DELIVERED'
          and not exists (select 1 from public.marketplace_seller_orders so where so.order_id = o.id)
        )
      )
  );
$$;

create function public.get_bodhimart_product_rating(p_product uuid)
returns table (average_rating numeric, rating_count integer, my_rating smallint, eligible boolean)
language sql stable security definer set search_path = ''
as $$
  select round(avg(r.rating), 1), count(r.rating)::integer,
    max(r.rating) filter (where r.customer_user_id = auth.uid()),
    public.can_rate_bodhimart_product(p_product, auth.uid())
  from public.marketplace_products p
  left join public.marketplace_product_ratings r on r.product_id = p.id
  where p.id = p_product and p.status = 'ACTIVE'
  group by p.id;
$$;

create function public.save_bodhimart_product_rating(p_product uuid, p_rating integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  buyer uuid := auth.uid();
begin
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Rating must be between 1 and 5.' using errcode = '22023';
  end if;
  if not public.can_rate_bodhimart_product(p_product, buyer)
    or not exists (select 1 from public.marketplace_products where id=p_product and status='ACTIVE') then
    raise exception 'A delivered purchase is required to rate this product.' using errcode = '42501';
  end if;

  insert into public.marketplace_product_ratings (product_id, customer_user_id, rating)
    values (p_product, buyer, p_rating)
    on conflict (product_id, customer_user_id) do update
      set rating=excluded.rating, updated_at=statement_timestamp();
end;
$$;

revoke execute on function public.can_rate_bodhimart_product(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.get_bodhimart_product_rating(uuid) from public;
revoke execute on function public.save_bodhimart_product_rating(uuid, integer) from public, anon;
grant execute on function public.get_bodhimart_product_rating(uuid) to anon, authenticated;
grant execute on function public.save_bodhimart_product_rating(uuid, integer) to authenticated;

create function public.list_bodhimart_product_rating_summaries(p_products uuid[])
returns table (product_id uuid, average_rating numeric, rating_count integer)
language sql stable security definer set search_path = ''
as $$
  select r.product_id, round(avg(r.rating), 1), count(*)::integer
  from public.marketplace_product_ratings r
  join public.marketplace_products p on p.id=r.product_id and p.status='ACTIVE'
  where r.product_id=any(p_products[1:1000])
  group by r.product_id;
$$;

revoke execute on function public.list_bodhimart_product_rating_summaries(uuid[]) from public;
grant execute on function public.list_bodhimart_product_rating_summaries(uuid[]) to anon, authenticated;
