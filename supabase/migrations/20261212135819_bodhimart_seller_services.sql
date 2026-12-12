create function bodhimart_payment_private.can_message_seller_order(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.marketplace_seller_orders so
    join public.marketplace_orders o on o.id = so.order_id
    join public.marketplace_sellers s on s.id = so.seller_id
    where so.id = p_id and s.status = 'ACTIVE'
      and (o.customer_user_id = (select auth.uid()) or s.user_id = (select auth.uid()))
  );
$$;
revoke all on function bodhimart_payment_private.can_message_seller_order(uuid) from public, anon, authenticated;
grant execute on function bodhimart_payment_private.can_message_seller_order(uuid) to authenticated;

create table public.bodhimart_order_messages (
  id uuid primary key default gen_random_uuid(),
  seller_order_id uuid not null references public.marketplace_seller_orders(id) on delete restrict,
  sender_id uuid not null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 1500 and char_length(body) <= 1500),
  created_at timestamptz not null default statement_timestamp()
);
create index bodhimart_order_messages_thread_idx on public.bodhimart_order_messages(seller_order_id,created_at desc,id);
create index bodhimart_order_messages_sender_idx on public.bodhimart_order_messages(sender_id,created_at desc);
alter table public.bodhimart_order_messages enable row level security;
revoke all on public.bodhimart_order_messages from public, anon, authenticated;
grant select on public.bodhimart_order_messages to authenticated;
grant insert (seller_order_id,body) on public.bodhimart_order_messages to authenticated;
create policy seller_order_message_read on public.bodhimart_order_messages for select to authenticated
  using (bodhimart_payment_private.can_message_seller_order(seller_order_id));
create policy seller_order_message_send on public.bodhimart_order_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and bodhimart_payment_private.can_message_seller_order(seller_order_id));

create function bodhimart_payment_private.limit_order_messages()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.sender_id is distinct from (select auth.uid()) then raise exception 'Invalid message sender'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bodhimart-message:' || new.sender_id::text, 0));
  if (select count(*) from public.bodhimart_order_messages
      where sender_id = new.sender_id and created_at > statement_timestamp() - interval '1 minute') >= 20 then
    raise exception 'Message limit reached; try again shortly';
  end if;
  return new;
end;
$$;
revoke all on function bodhimart_payment_private.limit_order_messages() from public, anon, authenticated;
create trigger bodhimart_order_message_rate_limit before insert on public.bodhimart_order_messages
  for each row execute function bodhimart_payment_private.limit_order_messages();

create table public.bodhimart_seller_ads (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_sellers(id) on delete restrict,
  product_id uuid not null references public.marketplace_products(id) on delete restrict,
  budget_paise bigint not null check (budget_paise between 10000 and 5000000 and budget_paise % 100 = 0),
  days integer not null check (days in (7,14,30)),
  status text not null default 'REQUESTED' check (status in ('REQUESTED','APPROVED','DECLINED','EXPIRED','ACTIVE')),
  link_id text unique check (link_id ~ '^plink_[A-Za-z0-9]+$'),
  payment_id text unique check (payment_id ~ '^pay_[A-Za-z0-9]+$'),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default statement_timestamp(),
  check (status <> 'ACTIVE' or (payment_id is not null and link_id is not null and starts_at is not null and ends_at > starts_at))
);
create index bodhimart_seller_ads_seller_idx on public.bodhimart_seller_ads(seller_id, created_at desc);
create index bodhimart_seller_ads_active_idx on public.bodhimart_seller_ads(ends_at) where status = 'ACTIVE';
create unique index bodhimart_seller_ads_one_request_idx on public.bodhimart_seller_ads(product_id)
  where status in ('REQUESTED','APPROVED');
alter table public.bodhimart_seller_ads enable row level security;
revoke all on public.bodhimart_seller_ads from public, anon, authenticated;
grant select on public.bodhimart_seller_ads to authenticated;
grant insert (seller_id,product_id,budget_paise,days) on public.bodhimart_seller_ads to authenticated;
grant update (status) on public.bodhimart_seller_ads to authenticated;
grant select,update on public.bodhimart_seller_ads to service_role;
create policy seller_ads_read on public.bodhimart_seller_ads for select to authenticated using (
  (select public.is_bodhi_super_admin()) or exists (select 1 from public.marketplace_sellers s
    where s.id = bodhimart_seller_ads.seller_id and s.user_id = (select auth.uid()) and s.status = 'ACTIVE')
);
create policy seller_ads_request on public.bodhimart_seller_ads for insert to authenticated with check (
  status = 'REQUESTED' and exists (select 1 from public.marketplace_products p join public.marketplace_sellers s on s.id=p.seller_id
    where p.id = bodhimart_seller_ads.product_id and p.seller_id = bodhimart_seller_ads.seller_id
    and p.status = 'ACTIVE' and s.status = 'ACTIVE' and s.user_id = (select auth.uid()))
);
create policy seller_ads_review on public.bodhimart_seller_ads for update to authenticated
  using (status = 'REQUESTED' and (select public.is_bodhi_super_admin()))
  with check (status in ('APPROVED','DECLINED') and (select public.is_bodhi_super_admin()));

create function bodhimart_payment_private.sponsored_listing_ids()
returns table(product_id uuid) language sql stable security definer set search_path = '' as $$
  select campaign.product_id from public.bodhimart_seller_ads campaign
  join public.marketplace_products p on p.id = campaign.product_id and p.seller_id = campaign.seller_id
  join public.marketplace_sellers s on s.id = p.seller_id
  join public.marketplace_inventory i on i.product_id = p.id
  where campaign.status = 'ACTIVE' and campaign.starts_at <= statement_timestamp() and campaign.ends_at > statement_timestamp()
    and p.status = 'ACTIVE' and s.status = 'ACTIVE' and i.available_quantity > 0
  group by campaign.product_id
  order by pg_catalog.md5(campaign.product_id::text || floor(extract(epoch from statement_timestamp()) / 60)::text)
  limit 4;
$$;
create function public.bodhimart_sponsored_listing_ids()
returns table(product_id uuid) language sql stable security invoker set search_path = '' as $$
  select * from bodhimart_payment_private.sponsored_listing_ids();
$$;
revoke all on function bodhimart_payment_private.sponsored_listing_ids() from public, anon, authenticated;
revoke all on function public.bodhimart_sponsored_listing_ids() from public, anon, authenticated;
grant usage on schema bodhimart_payment_private to anon;
grant execute on function bodhimart_payment_private.sponsored_listing_ids() to anon,authenticated;
grant execute on function public.bodhimart_sponsored_listing_ids() to anon,authenticated;

create table public.bodhimart_partner_requests (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_sellers(id) on delete restrict,
  service text not null check (service in ('CATALOG','LOGISTICS','ACCOUNTING','ONBOARDING')),
  details text not null check (char_length(btrim(details)) between 1 and 1500 and char_length(details) <= 1500),
  status text not null default 'NEW' check (status in ('NEW','IN_PROGRESS','RESOLVED')),
  seller_update text check (char_length(seller_update) <= 1500),
  created_at timestamptz not null default statement_timestamp()
);
create index bodhimart_partner_requests_seller_idx on public.bodhimart_partner_requests(seller_id,created_at desc);
alter table public.bodhimart_partner_requests enable row level security;
revoke all on public.bodhimart_partner_requests from public, anon, authenticated;
grant select on public.bodhimart_partner_requests to authenticated;
grant insert (seller_id,service,details) on public.bodhimart_partner_requests to authenticated;
grant update (status,seller_update) on public.bodhimart_partner_requests to authenticated;
create policy seller_service_request_read on public.bodhimart_partner_requests for select to authenticated using (
  (select public.is_bodhi_super_admin()) or exists (select 1 from public.marketplace_sellers s
    where s.id=bodhimart_partner_requests.seller_id and s.user_id = (select auth.uid()) and s.status='ACTIVE')
);
create policy seller_service_request_create on public.bodhimart_partner_requests for insert to authenticated with check (
  status='NEW' and exists (select 1 from public.marketplace_sellers s
    where s.id=bodhimart_partner_requests.seller_id and s.user_id = (select auth.uid()) and s.status='ACTIVE')
);
create policy seller_service_request_manage on public.bodhimart_partner_requests for update to authenticated
  using ((select public.is_bodhi_super_admin())) with check ((select public.is_bodhi_super_admin()));

create table public.bodhimart_seller_payout_accounts (
  seller_id uuid primary key references public.marketplace_sellers(id) on delete restrict,
  fund_account_id text not null unique check (fund_account_id ~ '^fa_[A-Za-z0-9]+$'),
  verified_at timestamptz not null default statement_timestamp(),
  verified_by uuid not null
);
alter table public.bodhimart_seller_payout_accounts enable row level security;
revoke all on public.bodhimart_seller_payout_accounts from public, anon, authenticated;
grant select (seller_id,verified_at) on public.bodhimart_seller_payout_accounts to authenticated;
grant select,insert,update on public.bodhimart_seller_payout_accounts to service_role;
create policy seller_payout_account_status on public.bodhimart_seller_payout_accounts for select to authenticated using (
  (select public.is_bodhi_super_admin()) or exists (select 1 from public.marketplace_sellers s
    where s.id=bodhimart_seller_payout_accounts.seller_id and s.user_id = (select auth.uid()) and s.status='ACTIVE')
);

create table public.bodhimart_seller_payouts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_sellers(id) on delete restrict,
  seller_order_id uuid not null unique references public.marketplace_seller_orders(id) on delete restrict,
  fund_account_id text not null check (fund_account_id ~ '^fa_[A-Za-z0-9]+$'),
  buyer_payment_id text not null check (buyer_payment_id ~ '^pay_[A-Za-z0-9]+$'),
  buyer_amount_paise bigint not null,
  amount_paise bigint not null check (amount_paise >= 100 and amount_paise <= buyer_amount_paise),
  provider_payout_id text unique check (provider_payout_id ~ '^pout_[A-Za-z0-9]+$'),
  state text not null default 'QUEUED' check (state in ('QUEUED','SUBMITTING','PROCESSING','PAID','REVIEW','FAILED','BLOCKED')),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);
create index bodhimart_seller_payouts_seller_idx on public.bodhimart_seller_payouts(seller_id,created_at desc);
create index bodhimart_seller_payouts_work_idx on public.bodhimart_seller_payouts(state,updated_at);
alter table public.bodhimart_seller_payouts enable row level security;
revoke all on public.bodhimart_seller_payouts from public, anon, authenticated;
grant select (id,seller_id,seller_order_id,amount_paise,state,created_at,updated_at) on public.bodhimart_seller_payouts to authenticated;
grant select,insert,update on public.bodhimart_seller_payouts to service_role;
create policy seller_payout_records on public.bodhimart_seller_payouts for select to authenticated using (
  (select public.is_bodhi_super_admin()) or exists (select 1 from public.marketplace_sellers s
    where s.id=bodhimart_seller_payouts.seller_id and s.user_id = (select auth.uid()) and s.status='ACTIVE')
);

create function public.bodhimart_queue_eligible_seller_payouts(p_max bigint)
returns void language sql security invoker set search_path = '' as $$
  insert into public.bodhimart_seller_payouts(seller_id,seller_order_id,fund_account_id,buyer_payment_id,buyer_amount_paise,amount_paise)
  select so.seller_id, so.id, destination.fund_account_id, a.payment_id, a.amount_paise, (so.seller_amount*100)::bigint
  from public.marketplace_seller_orders so
  join public.marketplace_sellers s on s.id=so.seller_id and s.status='ACTIVE'
  join public.bodhimart_seller_payout_accounts destination on destination.seller_id=s.id
  join public.marketplace_orders o on o.id=so.order_id
  join public.bodhimart_razorpay_attempts a on a.order_id=o.id and a.state='PAID'
  where p_max between 100 and 100000000
    and so.status in ('DELIVERED','PICKED_UP','COMPLETED')
    and o.order_status in ('DELIVERED','PICKED_UP','COMPLETED')
    and o.payment_status='PAID' and o.razorpay_collection_state='PAID'
    and o.created_at >= destination.verified_at
    and greatest(so.updated_at, o.updated_at, a.paid_at) <= statement_timestamp() - interval '7 days'
    and so.seller_amount * 100 between 100 and least(p_max,a.amount_paise)
    and trunc(so.seller_amount*100) = so.seller_amount*100
    and (select sum(greatest(other.seller_amount,0))*100 from public.marketplace_seller_orders other where other.order_id=o.id) <= a.amount_paise
    and not exists (select 1 from public.bodhimart_seller_payouts payout where payout.seller_order_id=so.id)
  order by so.updated_at, so.id limit 100
  on conflict (seller_order_id) do nothing;
$$;

create function public.bodhimart_claim_seller_payout(p_id uuid,p_max bigint)
returns public.bodhimart_seller_payouts language sql security invoker set search_path = '' as $$
  update public.bodhimart_seller_payouts payout set
    state = case when exists (
      select 1 from public.marketplace_seller_orders so
      join public.marketplace_orders o on o.id=so.order_id
      join public.marketplace_sellers s on s.id=so.seller_id and s.status='ACTIVE'
      join public.bodhimart_seller_payout_accounts destination on destination.seller_id=s.id
      join public.bodhimart_razorpay_attempts a on a.order_id=o.id and a.state='PAID'
      where so.id=payout.seller_order_id and so.seller_id=payout.seller_id
        and destination.fund_account_id=payout.fund_account_id and a.payment_id=payout.buyer_payment_id
        and a.amount_paise=payout.buyer_amount_paise and so.seller_amount*100=payout.amount_paise
        and payout.amount_paise <= p_max and o.created_at >= destination.verified_at
        and so.status in ('DELIVERED','PICKED_UP','COMPLETED')
        and o.order_status in ('DELIVERED','PICKED_UP','COMPLETED')
        and o.payment_status='PAID' and o.razorpay_collection_state='PAID'
        and greatest(so.updated_at, o.updated_at, a.paid_at) <= statement_timestamp() - interval '7 days'
        and (select sum(greatest(other.seller_amount,0))*100 from public.marketplace_seller_orders other where other.order_id=o.id) <= a.amount_paise
    ) then 'SUBMITTING' else 'BLOCKED' end, updated_at=statement_timestamp()
  where payout.id=p_id and payout.state='QUEUED' returning payout.*;
$$;
revoke all on function public.bodhimart_queue_eligible_seller_payouts(bigint), public.bodhimart_claim_seller_payout(uuid,bigint) from public,anon,authenticated;
grant execute on function public.bodhimart_queue_eligible_seller_payouts(bigint), public.bodhimart_claim_seller_payout(uuid,bigint) to service_role;
