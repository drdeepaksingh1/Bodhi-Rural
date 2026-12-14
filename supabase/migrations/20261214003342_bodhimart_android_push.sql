create table public.bodhimart_android_push_devices (
  token text primary key,
  binding uuid not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references auth.sessions(id) on delete cascade,
  app text not null check (app in ('buyer', 'seller', 'delivery')),
  updated_at timestamptz not null default now()
);
create index bodhimart_android_push_owner_idx
  on public.bodhimart_android_push_devices (user_id, app, updated_at desc);
alter table public.bodhimart_android_push_devices enable row level security;
revoke all on public.bodhimart_android_push_devices from public, anon, authenticated;
grant select, delete on public.bodhimart_android_push_devices to service_role;

create function public.bodhimart_register_android_push(p_token text, p_binding uuid, p_app text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  active_session uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if viewer is null or active_session is null or not exists (
    select 1 from auth.sessions where id = active_session and user_id = viewer
      and (not_after is null or not_after > now())
  ) then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) not between 20 and 512 or p_token !~ '^[a-zA-Z0-9:_-]+$' or p_binding is null or
      p_app is null or p_app not in ('buyer', 'seller', 'delivery') then
    raise exception 'Invalid Android push registration' using errcode = '22023';
  end if;
  if (p_app = 'seller' and not exists (
    select 1 from public.marketplace_sellers where user_id = viewer and status = 'ACTIVE'
  )) or (p_app = 'delivery' and not exists (
    select 1 from public.profiles p join public.roles r on r.id = p.role_id
    where p.id = viewer and p.is_active and r.code = 'DELIVERY'
  )) then
    raise exception 'An active BodhiMart account for this app is required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(viewer::text || ':' || p_app, 0));
  delete from public.bodhimart_android_push_devices
    where binding = p_binding and user_id = viewer and token <> p_token;
  insert into public.bodhimart_android_push_devices (token, binding, user_id, session_id, app)
    values (p_token, p_binding, viewer, active_session, p_app)
  on conflict (token) do update
    set binding = excluded.binding, user_id = excluded.user_id, session_id = excluded.session_id,
      app = excluded.app, updated_at = now();

  delete from public.bodhimart_android_push_devices devices
  where devices.user_id = viewer and devices.app = p_app and devices.binding in (
    select other.binding from public.bodhimart_android_push_devices other
    where other.user_id = viewer and other.app = p_app
    order by other.updated_at desc, other.binding offset 10
  );
end;
$$;

create function public.bodhimart_remove_android_push(p_binding uuid)
returns void language sql security definer set search_path = ''
as $$
  delete from public.bodhimart_android_push_devices where user_id = auth.uid() and binding = p_binding;
$$;

create function public.bodhimart_android_push_recipients(p_user uuid, p_app text)
returns table(token text, binding uuid) language sql stable security definer set search_path = ''
as $$
  select d.token, d.binding
  from public.bodhimart_android_push_devices d
  join auth.sessions s on s.id = d.session_id and s.user_id = d.user_id
  where d.user_id = p_user and d.app = p_app and (s.not_after is null or s.not_after > now());
$$;

revoke all on function public.bodhimart_register_android_push(text, uuid, text),
  public.bodhimart_remove_android_push(uuid), public.bodhimart_android_push_recipients(uuid, text)
  from public, anon, authenticated;
grant execute on function public.bodhimart_register_android_push(text, uuid, text),
  public.bodhimart_remove_android_push(uuid) to authenticated;
grant execute on function public.bodhimart_android_push_recipients(uuid, text) to service_role;

alter table public.bodhimart_order_alert_outbox
  drop constraint bodhimart_order_alert_outbox_channel_check,
  add constraint bodhimart_order_alert_outbox_channel_check
    check (channel in ('sms', 'whatsapp', 'email', 'web_push', 'android_push'));

create or replace function public.bodhimart_notification_delivery()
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
  from (values ('email'), ('web_push'), ('android_push')) c(channel)
  where (c.channel = 'email' and exists (
    select 1 from auth.users where id = new.user_id and email_confirmed_at is not null and nullif(email, '') is not null
  )) or (c.channel = 'web_push' and exists (
    select 1 from public.bodhimart_push_subscriptions where user_id = new.user_id
  )) or (c.channel = 'android_push' and exists (
    select 1 from public.bodhimart_android_push_recipients(new.user_id, recipient_role)
  ))
  on conflict do nothing;
  return new;
end;
$$;

create or replace function public.bodhimart_kick_notification_worker()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from new_alerts where channel in ('email', 'web_push', 'android_push')) then
    perform public.bodhimart_request_alert_delivery();
  end if;
  return null;
end;
$$;

create or replace function public.bodhimart_claim_notifications(p_channels text[])
returns table (
  id bigint, notification_id uuid, user_id uuid, audience text, channel text,
  reference text, title text, target_path text, destination text, attempts integer
) language plpgsql security definer set search_path = ''
as $$
begin
  update public.bodhimart_order_alert_outbox q set status = 'review'
    where q.status = 'sending' and q.channel in ('email', 'web_push', 'android_push')
      and q.claimed_at < now() - interval '5 minutes';

  return query
  with candidates as (
    select q.id from public.bodhimart_order_alert_outbox q
    where q.status = 'pending' and q.channel in ('email', 'web_push', 'android_push') and q.channel = any(p_channels)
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
