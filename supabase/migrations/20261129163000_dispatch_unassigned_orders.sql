create or replace function public.bodhimart_assign_delivery(p_order_id uuid, p_partner_id uuid)
returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or not public.is_bodhi_super_admin() then
    raise exception 'Only an active super administrator can assign deliveries.' using errcode = '42501';
  end if;

  perform 1 from public.profiles p
  join public.roles r on r.id = p.role_id
  where p.id = p_partner_id and p.is_active and r.code = 'DELIVERY';
  if not found then
    raise exception 'Choose an active delivery partner.' using errcode = '22023';
  end if;

  perform 1 from public.marketplace_orders o
  where o.id = p_order_id and o.delivery_method in ('STANDARD', 'EXPRESS')
    and (o.order_status in ('CONFIRMED', 'PROCESSING', 'PACKED', 'READY_FOR_DISPATCH')
      or (o.order_status = 'DISPATCHED' and not exists (
        select 1 from public.bodhimart_delivery_assignments a where a.order_id=o.id
      )))
  for update;
  if not found then
    raise exception 'Choose an active order or an unassigned dispatched order.' using errcode = '22023';
  end if;

  insert into public.bodhimart_delivery_assignments (order_id, partner_id, assigned_by)
  values (p_order_id, p_partner_id, auth.uid())
  on conflict (order_id) do update
    set partner_id = excluded.partner_id, assigned_by = excluded.assigned_by, assigned_at = now();
end;
$$;

create or replace function public.bodhimart_delivery_dispatch_options()
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or not public.is_bodhi_super_admin() then
    raise exception 'Only an active super administrator can manage deliveries.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'orders', coalesce((
      select jsonb_agg(to_jsonb(o) order by o.created_at desc, o.id)
      from (
        select o.id, o.order_number, o.order_status, o.created_at, a.partner_id, o.delivery_window_start, o.delivery_window_end
        from public.marketplace_orders o
        left join public.bodhimart_delivery_assignments a on a.order_id = o.id
        where o.delivery_method in ('STANDARD','EXPRESS')
          and (o.order_status in ('CONFIRMED','PROCESSING','PACKED','READY_FOR_DISPATCH')
            or (o.order_status='DISPATCHED' and a.order_id is null))
        order by o.created_at desc, o.id
        limit 100
      ) o
    ), '[]'::jsonb),
    'partners', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(nullif(p.full_name, ''), p.id::text))
        order by p.full_name, p.id)
      from public.profiles p
      join public.roles r on r.id = p.role_id
      where p.is_active and r.code = 'DELIVERY'
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.bodhimart_delivery_dispatch_options() from public, anon, authenticated;
grant execute on function public.bodhimart_delivery_dispatch_options() to authenticated;

