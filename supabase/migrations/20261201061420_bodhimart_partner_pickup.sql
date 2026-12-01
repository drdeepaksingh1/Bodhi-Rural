alter table public.bodhimart_delivery_assignments add column if not exists picked_up_at timestamptz;

create or replace function public.bodhimart_partner_trip(p_order_number text)
returns table (
  order_number text, order_status text, assigned_at timestamptz, picked_up_at timestamptz,
  total_amount numeric, payment_status text, recipient_name text, destination text, contact_number text
)
language sql stable security definer set search_path = pg_catalog, public
as $$
  select o.order_number::text, o.order_status::text, a.assigned_at, a.picked_up_at,
    o.total_amount, o.payment_status::text,
    case when a.picked_up_at is not null then o.delivery_address_snapshot->>'recipient_name' end,
    case when a.picked_up_at is not null then nullif(concat_ws(', ',
      o.delivery_address_snapshot->>'address_line1', o.delivery_address_snapshot->>'address_line2',
      o.delivery_address_snapshot->>'landmark', o.delivery_address_snapshot->>'pincode'), '') end,
    case when a.picked_up_at is not null then o.delivery_address_snapshot->>'mobile' end
  from public.bodhimart_delivery_assignments a
  join public.marketplace_orders o on o.id = a.order_id
  join public.profiles p on p.id = a.partner_id
  join public.roles r on r.id = p.role_id
  where a.partner_id = auth.uid() and p.is_active and r.code = 'DELIVERY'
    and o.order_number = p_order_number
    and o.order_status in ('PACKED', 'READY_FOR_DISPATCH', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY');
$$;

create or replace function public.bodhimart_partner_record_pickup(p_order_number text)
returns boolean
language plpgsql security definer set search_path = pg_catalog, public
as $$
begin
  update public.bodhimart_delivery_assignments a
  set picked_up_at = coalesce(a.picked_up_at, clock_timestamp())
  from public.marketplace_orders o, public.profiles p, public.roles r
  where a.order_id = o.id and a.partner_id = auth.uid()
    and p.id = a.partner_id and p.is_active and r.id = p.role_id and r.code = 'DELIVERY'
    and o.order_number = p_order_number
    and o.order_status in ('DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY');
  return found;
end;
$$;

revoke all on function public.bodhimart_partner_trip(text) from public;
revoke all on function public.bodhimart_partner_record_pickup(text) from public;
grant execute on function public.bodhimart_partner_trip(text) to authenticated;
grant execute on function public.bodhimart_partner_record_pickup(text) to authenticated;
