create function cms_private.customer_scan_report_quality(p_customer_id uuid, p_scan_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.cms_can_read_customers() then
    raise exception 'Customer data access is required.' using errcode = '42501';
  end if;
  return (
    select jsonb_object_agg(checks.key, jsonb_build_object(
      'status', s.quality -> checks.key ->> 'status',
      'note', left(s.quality -> checks.key ->> 'note', 240)
    ))
    from public.scans s
    cross join (values ('lighting'), ('focus'), ('position'), ('angle')) as checks(key)
    where s.user_id = p_customer_id and s.id = p_scan_id
      and s.quality -> checks.key ->> 'status' in ('pass', 'warn', 'fail', 'unverified')
  );
end;
$$;

revoke all on function cms_private.customer_scan_report_quality(uuid, uuid) from public, anon;
grant execute on function cms_private.customer_scan_report_quality(uuid, uuid) to authenticated;

create function public.cms_scan_report_quality(customer_id uuid, scan_id uuid)
returns jsonb
language sql stable security invoker set search_path = ''
begin atomic
  select cms_private.customer_scan_report_quality(customer_id, scan_id);
end;

revoke all on function public.cms_scan_report_quality(uuid, uuid) from public, anon;
grant execute on function public.cms_scan_report_quality(uuid, uuid) to authenticated;
