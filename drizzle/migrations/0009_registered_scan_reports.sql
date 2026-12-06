create policy "Registered accounts save scans" on public.scans
  as restrictive for insert to authenticated
  with check (coalesce((select auth.jwt()) ->> 'is_anonymous', 'true') = 'false');

revoke insert on public.scan_insights from authenticated;
drop policy if exists "Opted-in users insert" on public.scan_insights;

create or replace function cms_private.customer_scan_report_quality(p_customer_id uuid, p_scan_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.cms_can_read_customers() then
    raise exception 'Customer data access is required.' using errcode = '42501';
  end if;
  return (
    select coalesce((
      select jsonb_object_agg(checks.key, jsonb_build_object(
        'status', s.quality -> checks.key ->> 'status',
        'note', left(s.quality -> checks.key ->> 'note', 240)
      ))
      from (values ('lighting'), ('focus'), ('position'), ('angle')) as checks(key)
      where s.quality -> checks.key ->> 'status' in ('pass', 'warn', 'fail', 'unverified')
    ), '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
      'evidence', case when s.provider = 'on-device' and octet_length(s.quality ->> 'evidence') <= 5000 then s.quality -> 'evidence' end,
      'photo', case when s.provider = 'on-device' and s.quality -> 'report_photo_shared' = 'true'::jsonb
        and octet_length(s.thumbnail) <= 500000 and s.thumbnail like 'data:image/jpeg;base64,%'
        then s.thumbnail end
    ))
    from public.scans s
    where s.user_id = p_customer_id and s.id = p_scan_id
  );
end;
$$;
