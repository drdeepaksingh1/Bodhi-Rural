create table public.bodhimart_razorpay_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.marketplace_orders(id) on delete restrict,
  amount_paise bigint not null check (amount_paise between 100 and 9007199254740991),
  expires_at bigint not null default (floor(extract(epoch from now()))::bigint + 1800),
  state text not null default 'CREATING' check (state in ('CREATING','OPEN','CLOSED','PAID')),
  link_id text unique check (link_id ~ '^plink_[A-Za-z0-9]+$'),
  payment_id text unique check (payment_id ~ '^pay_[A-Za-z0-9]+$'),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  check (state not in ('OPEN','PAID') or link_id is not null),
  check ((state = 'PAID') = (paid_at is not null and payment_id is not null))
);

create unique index bodhimart_razorpay_one_current_attempt
  on public.bodhimart_razorpay_attempts(order_id) where state <> 'CLOSED';
create index bodhimart_razorpay_attempts_order_id on public.bodhimart_razorpay_attempts(order_id);

alter table public.bodhimart_razorpay_attempts enable row level security;
revoke all on public.bodhimart_razorpay_attempts from public, anon, authenticated;
grant select, insert, update on public.bodhimart_razorpay_attempts to service_role;

create function public.bodhimart_claim_razorpay_attempt(p_order_id uuid, p_buyer_id uuid)
returns public.bodhimart_razorpay_attempts
language plpgsql security invoker set search_path = '' as $$
declare
  order_row public.marketplace_orders%rowtype;
  attempt public.bodhimart_razorpay_attempts%rowtype;
begin
  select * into order_row from public.marketplace_orders
    where id = p_order_id and customer_user_id = p_buyer_id for update;
  if not found or order_row.payment_status <> 'PENDING'
    or order_row.order_status in ('CANCELLED','RETURN_REQUESTED','RETURNED','REFUNDED')
    or order_row.total_amount * 100 not between 100 and 9007199254740991
    or trunc(order_row.total_amount * 100) <> order_row.total_amount * 100
  then
    return null;
  end if;

  select * into attempt from public.bodhimart_razorpay_attempts
    where order_id = p_order_id and state <> 'CLOSED';
  if not found then
    insert into public.bodhimart_razorpay_attempts(order_id, amount_paise)
      values (p_order_id, (order_row.total_amount * 100)::bigint) returning * into attempt;
  end if;
  return attempt;
end;
$$;

create function public.bodhimart_update_razorpay_attempt(
  p_attempt_id uuid, p_link_id text, p_state text, p_amount_paise bigint, p_payment_id text
)
returns public.bodhimart_razorpay_attempts
language plpgsql security invoker set search_path = '' as $$
declare
  order_row public.marketplace_orders%rowtype;
  attempt public.bodhimart_razorpay_attempts%rowtype;
begin
  select * into attempt from public.bodhimart_razorpay_attempts where id = p_attempt_id;
  if not found then return null; end if;

  -- Take locks in the same order as the claim and manual order updates.
  select * into strict order_row from public.marketplace_orders where id = attempt.order_id for update;
  select * into strict attempt from public.bodhimart_razorpay_attempts where id = p_attempt_id for update;

  if attempt.amount_paise is distinct from p_amount_paise
    or (attempt.link_id is not null and attempt.link_id is distinct from p_link_id)
    or (p_state = 'PAID' and attempt.payment_id is not null and attempt.payment_id is distinct from p_payment_id)
  then raise exception 'Razorpay payment does not match the saved order'; end if;

  if attempt.state in ('CLOSED','PAID') then return attempt; end if;

  if p_state = 'CLOSED' then
    -- A missing provider link is only terminal while it has never been shared
    -- and the fixed expiry for this attempt has already passed.
    if p_link_id is null and (attempt.state <> 'CREATING' or attempt.expires_at >= extract(epoch from now())) then
      return attempt;
    end if;
    update public.bodhimart_razorpay_attempts set state = 'CLOSED', link_id = p_link_id
      where id = attempt.id returning * into attempt;
  elsif p_state in ('OPEN','PAID') then
    if order_row.payment_status <> 'PENDING'
      or order_row.order_status in ('CANCELLED','RETURN_REQUESTED','RETURNED','REFUNDED')
      or order_row.total_amount * 100 <> attempt.amount_paise
    then return null; end if;

    update public.bodhimart_razorpay_attempts
      set state = p_state, link_id = p_link_id, payment_id = p_payment_id,
          paid_at = case when p_state = 'PAID' then now() else null end
      where id = attempt.id returning * into attempt;
    if p_state = 'PAID' then
      update public.marketplace_orders set payment_status = 'PAID', updated_at = now()
        where id = attempt.order_id;
    end if;
  else
    raise exception 'Unknown Razorpay payment state';
  end if;
  return attempt;
end;
$$;

-- An open link and manual payment cannot collect the same order. Before a
-- customer or seller cancels the order, close the link at Razorpay.
create function public.bodhimart_guard_order_with_open_razorpay_link()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if (new.payment_status is distinct from old.payment_status
    or new.total_amount is distinct from old.total_amount
    or new.order_status in ('CANCELLED','RETURN_REQUESTED','RETURNED','REFUNDED'))
    and exists (select 1 from public.bodhimart_razorpay_attempts where order_id = old.id and state = 'OPEN')
  then
    raise exception 'A Razorpay payment link is active. Ask the buyer to close it from the order summary before collecting or cancelling.';
  end if;
  return new;
end;
$$;

create trigger bodhimart_guard_order_with_open_razorpay_link
  before update of order_status, payment_status, total_amount on public.marketplace_orders
  for each row execute function public.bodhimart_guard_order_with_open_razorpay_link();

revoke all on function public.bodhimart_guard_order_with_open_razorpay_link() from public, anon, authenticated;
revoke all on function public.bodhimart_claim_razorpay_attempt(uuid, uuid) from public, anon, authenticated;
revoke all on function public.bodhimart_update_razorpay_attempt(uuid, text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.bodhimart_claim_razorpay_attempt(uuid, uuid) to service_role;
grant execute on function public.bodhimart_update_razorpay_attempt(uuid, text, text, bigint, text) to service_role;
