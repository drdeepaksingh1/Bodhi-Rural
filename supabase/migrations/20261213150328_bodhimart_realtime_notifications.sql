alter table public.marketplace_notifications
  add column if not exists event_key text,
  add column if not exists audience text,
  add column if not exists target_path text;

create unique index if not exists marketplace_notifications_event_idx
  on public.marketplace_notifications (user_id, event_key) where event_key is not null;
create index if not exists marketplace_notifications_inbox_idx
  on public.marketplace_notifications (user_id, created_at desc);
create index if not exists marketplace_notifications_unread_idx
  on public.marketplace_notifications (user_id) where not is_read;

revoke insert, update, delete, truncate on public.marketplace_notifications from public, anon, authenticated;
grant update (is_read) on public.marketplace_notifications to authenticated;

alter table public.bodhimart_order_alert_outbox
  drop constraint bodhimart_order_alert_outbox_audience_check,
  drop constraint bodhimart_order_alert_outbox_channel_check,
  add constraint bodhimart_order_alert_outbox_audience_check check (audience in ('buyer', 'seller', 'delivery')),
  add constraint bodhimart_order_alert_outbox_channel_check check (channel in ('sms', 'whatsapp', 'email', 'web_push')),
  add column notification_id uuid references public.marketplace_notifications(id) on delete cascade;

create table public.bodhimart_push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth_secret text not null,
  updated_at timestamptz not null default now()
);
create index bodhimart_push_subscription_owner_idx on public.bodhimart_push_subscriptions (user_id, updated_at desc);
alter table public.bodhimart_push_subscriptions enable row level security;
revoke all on public.bodhimart_push_subscriptions from public, anon, authenticated;
grant select, delete on public.bodhimart_push_subscriptions to service_role;

create table public.bodhimart_push_credentials (
  singleton boolean primary key default true check (singleton),
  public_key text not null,
  private_key text not null
);
alter table public.bodhimart_push_credentials enable row level security;
revoke all on public.bodhimart_push_credentials from public, anon, authenticated;
grant select, insert on public.bodhimart_push_credentials to service_role;

create function public.bodhimart_push_public_key()
returns text language sql stable security definer set search_path = ''
as $$ select public_key from public.bodhimart_push_credentials where singleton $$;

create function public.bodhimart_register_push(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_endpoint is null or p_p256dh is null or p_auth is null
      or length(p_endpoint) > 2048 or p_p256dh !~ '^B[A-Za-z0-9_-]{86}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$'
      or p_endpoint !~ '^https://(fcm\.googleapis\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[^[:space:]#]+$' then
    raise exception 'Invalid push subscription' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(viewer::text, 0));
  insert into public.bodhimart_push_subscriptions as registered (endpoint, user_id, p256dh, auth_secret)
  values (p_endpoint, viewer, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, updated_at = now()
    where registered.p256dh = excluded.p256dh and registered.auth_secret = excluded.auth_secret;
  if not found then raise exception 'Invalid push subscription' using errcode = '22023'; end if;

  delete from public.bodhimart_push_subscriptions s
  where s.user_id = viewer and s.endpoint in (
    select d.endpoint from public.bodhimart_push_subscriptions d
    where d.user_id = viewer order by d.updated_at desc, d.endpoint offset 10
  );
end;
$$;

create function public.bodhimart_remove_push(p_endpoint text)
returns void language sql security definer set search_path = ''
as $$
  delete from public.bodhimart_push_subscriptions
  where user_id = auth.uid() and endpoint = p_endpoint;
$$;

revoke all on function public.bodhimart_push_public_key(), public.bodhimart_register_push(text, text, text),
  public.bodhimart_remove_push(text) from public, anon, authenticated;
grant execute on function public.bodhimart_push_public_key(), public.bodhimart_register_push(text, text, text),
  public.bodhimart_remove_push(text) to authenticated;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'bodhimart_order_alert_worker_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'bodhimart_order_alert_worker_token');
  end if;
end;
$$;

create function public.bodhimart_worker_token()
returns text language sql security definer set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'bodhimart_order_alert_worker_token';
$$;
revoke all on function public.bodhimart_worker_token() from public, anon, authenticated;
grant execute on function public.bodhimart_worker_token() to service_role;

create function public.bodhimart_request_alert_delivery()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://ddsvokqqwkkjlzcuoimi.supabase.co/functions/v1/bodhimart-order-alerts',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-bodhi-worker-token', s.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  from vault.decrypted_secrets s
  where s.name = 'bodhimart_order_alert_worker_token' and nullif(s.decrypted_secret, '') is not null;
exception when others then
  -- A network queue failure must not block an order, a payment or a chat message.
  -- The existing minute scheduler will retry the durable outbox.
  raise warning 'BodhiMart notification worker could not be queued (%).', sqlstate;
end;
$$;
revoke all on function public.bodhimart_request_alert_delivery() from public, anon, authenticated;

create function public.bodhimart_kick_notification_worker()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from new_alerts where channel in ('email', 'web_push')) then
    perform public.bodhimart_request_alert_delivery();
  end if;
  return null;
end;
$$;
revoke all on function public.bodhimart_kick_notification_worker() from public, anon, authenticated;
create trigger bodhimart_kick_notification_worker after insert on public.bodhimart_order_alert_outbox
  referencing new table as new_alerts for each statement execute function public.bodhimart_kick_notification_worker();

-- The previous scheduler only uses these two channels for new orders.
-- Keep the trigger name stable while moving new-order delivery to the inbox.
drop trigger bodhimart_enqueue_order_alerts on public.marketplace_seller_orders;

create function public.bodhimart_notification_delivery()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  recipient_role text := coalesce(new.audience, 'seller');
begin
  if new.order_id is null or (new.audience is null and new.notification_type not in ('NEW_ORDER', 'ORDER_CANCELLED')) then
    return new;
  end if;
  insert into public.bodhimart_order_alert_outbox (order_id, user_id, audience, channel, reference, notification_id)
  select new.order_id, new.user_id, recipient_role, c.channel, new.id::text, new.id
  from (values ('email'), ('web_push')) c(channel)
  where (c.channel = 'email' and exists (
    select 1 from auth.users where id = new.user_id and email_confirmed_at is not null and nullif(email, '') is not null
  )) or (c.channel = 'web_push' and exists (
    select 1 from public.bodhimart_push_subscriptions where user_id = new.user_id
  ))
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.bodhimart_notification_delivery() from public, anon, authenticated;
create trigger bodhimart_notification_delivery after insert on public.marketplace_notifications
  for each row execute function public.bodhimart_notification_delivery();

create function public.bodhimart_claim_notifications(p_channels text[])
returns table (
  id bigint, notification_id uuid, user_id uuid, audience text, channel text,
  reference text, title text, target_path text, destination text, attempts integer
) language plpgsql security definer set search_path = ''
as $$
begin
  update public.bodhimart_order_alert_outbox q set status = 'review'
    where q.status = 'sending' and q.channel in ('email', 'web_push')
      and q.claimed_at < now() - interval '5 minutes';

  return query
  with candidates as (
    select q.id from public.bodhimart_order_alert_outbox q
    where q.status = 'pending' and q.channel in ('email', 'web_push') and q.channel = any(p_channels)
      and q.next_attempt_at <= now()
    order by q.next_attempt_at, q.id limit 30 for update skip locked
  ), claimed as (
    update public.bodhimart_order_alert_outbox q
    set status = 'sending', attempts = q.attempts + 1, claimed_at = now()
    from candidates c where c.id = q.id returning q.*
  )
  select q.id, q.notification_id, q.user_id, q.audience, q.channel,
    case when n.id is null then q.reference else coalesce(o.order_number, '') end,
    coalesce(n.title, case q.audience when 'seller' then 'New BodhiMart seller order' else 'BodhiMart order placed' end),
    coalesce(n.target_path, case q.audience when 'seller' then '/bodhimart/seller/orders' else '/bodhimart/orders' end),
    case
      when q.channel <> 'email' or q.created_at < now() - interval '24 hours' then null
      when n.id is null and o.order_status in ('CANCELLED', 'REFUNDED', 'RETURNED') then null
      when u.email_confirmed_at is not null then nullif(u.email, '')::text
    end,
    q.attempts
  from claimed q
  join auth.users u on u.id = q.user_id
  join public.marketplace_orders o on o.id = q.order_id
  left join public.marketplace_notifications n on n.id = q.notification_id;
end;
$$;
revoke all on function public.bodhimart_claim_notifications(text[]) from public, anon, authenticated;
grant execute on function public.bodhimart_claim_notifications(text[]) to service_role;

-- Prevent legacy workers from releasing held channels.
revoke execute on function public.bodhimart_claim_order_alerts(text[]) from public, anon, authenticated, service_role;

create function public.bodhimart_add_notification(
  p_user uuid, p_audience text, p_order uuid, p_package uuid, p_event text,
  p_type text, p_title text, p_message text, p_path text
) returns void language sql security definer set search_path = ''
as $$
  insert into public.marketplace_notifications (user_id, audience, order_id, seller_order_id, event_key, notification_type, title, message, target_path)
  select p_user, p_audience, p_order, p_package, p_event, p_type, p_title, p_message, p_path
  where p_user is not null
  on conflict (user_id, event_key) where event_key is not null do nothing;
$$;
revoke all on function public.bodhimart_add_notification(uuid, text, uuid, uuid, text, text, text, text, text)
  from public, anon, authenticated;

create function public.bodhimart_notify_order_lifecycle()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  order_path text := '/bodhimart/orders/' || new.id;
  order_subject text := 'Order ' || coalesce(new.order_number, '');
  milestone text;
  subject text;
  detail text;
begin
  if tg_op = 'INSERT' and new.order_status = 'PLACED' then
    perform public.bodhimart_add_notification(new.customer_user_id, 'buyer', new.id, null,
      'placed:' || new.id, 'ORDER_PLACED', 'Order placed', order_subject || ' was placed.', order_path);
  end if;

  if new.payment_status = 'PAID' and (tg_op = 'INSERT' or old.payment_status is distinct from 'PAID') then
    perform public.bodhimart_add_notification(new.customer_user_id, 'buyer', new.id, null,
      'paid:' || new.id, 'PAYMENT_CONFIRMED', 'Payment confirmed', order_subject || ' has been paid.', order_path);
    perform public.bodhimart_add_notification(s.user_id, 'seller', new.id, so.id,
      'paid:' || new.id, 'PAYMENT_CONFIRMED', 'Payment confirmed', order_subject || ' has been paid.',
      '/bodhimart/seller/orders?search=' || so.id)
      from public.marketplace_seller_orders so join public.marketplace_sellers s on s.id = so.seller_id
      where so.order_id = new.id;
  end if;

  if tg_op = 'UPDATE' and new.order_status is distinct from old.order_status then
    case
      when new.order_status = 'CONFIRMED' then
        milestone := 'ORDER_ACCEPTED'; subject := 'Order accepted'; detail := order_subject || ' was accepted.';
      when new.order_status = 'READY_FOR_DISPATCH' and new.delivery_method = 'PICKUP' then
        milestone := 'PICKUP_READY'; subject := 'Order ready for pickup'; detail := order_subject || ' is ready for pickup.';
      when new.order_status in ('DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY') and new.delivery_method is distinct from 'PICKUP' then
        milestone := 'OUT_FOR_DELIVERY'; subject := 'Order on the way'; detail := order_subject || ' is out for delivery.';
      when new.order_status = 'DELIVERED' then
        milestone := 'ORDER_DELIVERED'; subject := 'Order delivered'; detail := order_subject || ' was marked delivered.';
      when new.order_status = 'CANCELLED' then
        milestone := 'ORDER_CANCELLED'; subject := 'Order cancelled'; detail := order_subject || ' was cancelled.';
      else null;
    end case;
    if milestone is not null then
      perform public.bodhimart_add_notification(new.customer_user_id, 'buyer', new.id, null,
        milestone || ':' || new.id, milestone, subject, detail, order_path);
    end if;
    if milestone = 'ORDER_DELIVERED' then
      perform public.bodhimart_add_notification(s.user_id, 'seller', new.id, so.id,
        milestone || ':' || new.id, milestone, subject, detail, '/bodhimart/seller/orders?search=' || so.id)
        from public.marketplace_seller_orders so join public.marketplace_sellers s on s.id = so.seller_id
        where so.order_id = new.id;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.bodhimart_notify_order_lifecycle() from public, anon, authenticated;
create trigger bodhimart_notify_order_lifecycle after insert or update of payment_status, order_status on public.marketplace_orders
  for each row execute function public.bodhimart_notify_order_lifecycle();

create function public.bodhimart_notify_order_chat()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  order_row record;
  event text := 'message:' || new.id;
  thread_suffix text := case when new.audience = 'delivery' then '&thread=delivery' else '' end;
begin
  select o.id, o.order_number, o.customer_user_id, s.user_id as seller_user, a.partner_id
  into order_row from public.marketplace_seller_orders so
  join public.marketplace_orders o on o.id = so.order_id
  join public.marketplace_sellers s on s.id = so.seller_id
  left join public.bodhimart_delivery_assignments a on a.order_id = o.id
  where so.id = new.seller_order_id;
  if not found then return new; end if;

  if order_row.customer_user_id is distinct from new.sender_id then
    perform public.bodhimart_add_notification(order_row.customer_user_id, 'buyer', order_row.id, new.seller_order_id,
      event, 'ORDER_MESSAGE', 'New order message', 'You have a new message about order ' || order_row.order_number || '.',
      '/bodhimart/messages?order=' || order_row.id || '&package=' || new.seller_order_id || thread_suffix);
  end if;
  if order_row.seller_user is distinct from new.sender_id then
    perform public.bodhimart_add_notification(order_row.seller_user, 'seller', order_row.id, new.seller_order_id,
      event, 'ORDER_MESSAGE', 'New order message', 'You have a new message about order ' || order_row.order_number || '.',
      '/bodhimart/seller/chat?package=' || new.seller_order_id || thread_suffix);
  end if;
  if new.audience = 'delivery' and order_row.partner_id is distinct from new.sender_id and exists (
    select 1 from public.profiles p join public.roles r on r.id = p.role_id
    where p.id = order_row.partner_id and p.is_active and r.code = 'DELIVERY'
  ) then
    perform public.bodhimart_add_notification(order_row.partner_id, 'delivery', order_row.id, new.seller_order_id,
      event, 'ORDER_MESSAGE', 'New delivery message', 'You have a new delivery coordination message.',
      '/bodhimart/delivery/messages?order=' || order_row.order_number || '&package=' || new.seller_order_id);
  end if;
  return new;
end;
$$;
revoke all on function public.bodhimart_notify_order_chat() from public, anon, authenticated;
create trigger bodhimart_notify_order_chat after insert on public.bodhimart_order_messages
  for each row execute function public.bodhimart_notify_order_chat();

create function public.bodhimart_notify_delivery_assignment()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  order_row public.marketplace_orders%rowtype;
  assignment_event text := 'assignment:' || new.order_id || ':' || new.partner_id;
begin
  if tg_op = 'UPDATE' and new.partner_id is not distinct from old.partner_id then return new; end if;
  select * into order_row from public.marketplace_orders where id = new.order_id;
  if not found or order_row.delivery_method = 'PICKUP' then return new; end if;

  perform public.bodhimart_add_notification(new.partner_id, 'delivery', new.order_id, null,
    assignment_event, 'DELIVERY_ASSIGNED', 'New delivery assignment',
    'Order ' || order_row.order_number || ' has been assigned to you.',
    '/bodhimart/delivery?tab=ongoing');
  perform public.bodhimart_add_notification(order_row.customer_user_id, 'buyer', new.order_id, null,
    assignment_event, 'DELIVERY_ASSIGNED', 'Delivery partner assigned',
    'A delivery partner has been assigned to order ' || order_row.order_number || '.',
    '/bodhimart/orders/' || new.order_id);
  perform public.bodhimart_add_notification(s.user_id, 'seller', new.order_id, so.id,
    assignment_event, 'DELIVERY_ASSIGNED', 'Delivery partner assigned',
    'A delivery partner has been assigned to order ' || order_row.order_number || '.',
    '/bodhimart/seller/orders?search=' || so.id)
    from public.marketplace_seller_orders so join public.marketplace_sellers s on s.id = so.seller_id
    where so.order_id = new.order_id;
  return new;
end;
$$;
revoke all on function public.bodhimart_notify_delivery_assignment() from public, anon, authenticated;
create trigger bodhimart_notify_delivery_assignment after insert or update of partner_id on public.bodhimart_delivery_assignments
  for each row execute function public.bodhimart_notify_delivery_assignment();

create function public.bodhimart_notify_tracking_ready()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.partner_id is not distinct from new.partner_id then return new; end if;
  perform public.bodhimart_add_notification(o.customer_user_id, 'buyer', o.id, null,
    'tracking:' || o.id || ':' || new.partner_id, 'TRACKING_READY', 'Live delivery tracking is available',
    'Your delivery partner started sharing their location.',
    '/bodhimart/orders/' || o.id || '#live-location')
    from public.marketplace_orders o where o.id = new.order_id and o.delivery_method = 'EXPRESS';
  return new;
end;
$$;
revoke all on function public.bodhimart_notify_tracking_ready() from public, anon, authenticated;
create trigger bodhimart_notify_tracking_ready after insert or update of partner_id on public.bodhimart_delivery_locations
  for each row execute function public.bodhimart_notify_tracking_ready();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'marketplace_notifications'
  ) then
    alter publication supabase_realtime add table public.marketplace_notifications;
  end if;
end;
$$;
