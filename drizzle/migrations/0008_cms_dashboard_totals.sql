create function cms_private.dashboard_totals()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  customer_totals jsonb;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'CMS admin access is required.' using errcode = '42501';
  end if;

  if public.cms_can_read_customers() then
    customer_totals := jsonb_build_object(
      'registered_users', (select count(*) from auth.users u where not coalesce(u.is_anonymous, false) and u.deleted_at is null),
      'saved_scans', (select count(*) from public.scans s join auth.users u on u.id = s.user_id where u.deleted_at is null),
      'demo_scans', (select count(*) from public.scans s join auth.users u on u.id = s.user_id where s.provider = 'simulated' and u.deleted_at is null)
    );
  end if;

  return jsonb_build_object(
    'customers', customer_totals,
    'partners', jsonb_build_object(
      'total', (select count(*) from public.partners),
      'active', (select count(*) from public.partners where active),
      'inventory_items', (select count(*) from public.partner_inventory),
      'live_offers', (select count(*) from public.partner_offers)
    )
  );
end;
$$;

revoke all on function cms_private.dashboard_totals() from public, anon;
grant execute on function cms_private.dashboard_totals() to authenticated;

create function public.cms_dashboard_totals()
returns jsonb
language sql stable security invoker set search_path = ''
begin atomic
  select cms_private.dashboard_totals();
end;

revoke all on function public.cms_dashboard_totals() from public, anon;
grant execute on function public.cms_dashboard_totals() to authenticated;
