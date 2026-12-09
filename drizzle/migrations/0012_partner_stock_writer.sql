create schema partner_stock_internal;
revoke all on schema partner_stock_internal from public, authenticated, anon;

create table partner_stock_internal.allowed_writers (
  partner_id uuid primary key references public.partners(id) on delete cascade,
  provider text not null check (provider in ('amazon', 'shopify')),
  token_sha256 bytea not null check (pg_catalog.octet_length(token_sha256) = 32)
);
revoke all on table partner_stock_internal.allowed_writers from public, authenticated, anon;

create function partner_stock_internal.submit_snapshot(
  p_partner uuid, p_provider text, p_started timestamptz, p_rows jsonb,
  p_duplicate_count integer, p_error text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  p_token text := nullif(pg_catalog.current_setting('request.headers', true), '')::jsonb ->> 'x-partner-writer-token';
begin
  if p_token is null or length(p_token) <> 64 or p_token !~ '^[a-f0-9]{64}$' or
     not exists (
       select 1 from partner_stock_internal.allowed_writers w
       where w.partner_id = p_partner and w.provider = p_provider
         and w.token_sha256 = pg_catalog.sha256(pg_catalog.convert_to(p_token, 'UTF8'))
     ) then
    raise exception using errcode = 'PT403', message = 'Stock writer not authorised';
  end if;
  if p_started is null or p_started not between pg_catalog.now() - interval '20 minutes' and pg_catalog.now() + interval '1 minute'
     or p_duplicate_count is null or p_duplicate_count not between 0 and 2000
     or (p_rows is null and (p_error is null or length(p_error) > 250))
     or (p_rows is not null and p_error is not null) then
    raise exception using errcode = 'PT400', message = 'Invalid stock snapshot';
  end if;
  perform public.apply_partner_snapshot(p_partner, p_provider, p_started, p_rows, p_duplicate_count, p_error);
end;
$$;

revoke all on function partner_stock_internal.submit_snapshot(uuid, text, timestamptz, jsonb, integer, text)
  from public, anon, authenticated;
grant usage on schema partner_stock_internal to anon;
grant execute on function partner_stock_internal.submit_snapshot(uuid, text, timestamptz, jsonb, integer, text) to anon;

-- PostgREST only exposes the public wrapper. The private function owns the
-- credential check and delegates to the existing inventory-only procedure.
create function public.submit_partner_stock_snapshot(
  p_partner uuid, p_provider text, p_started timestamptz, p_rows jsonb,
  p_duplicate_count integer, p_error text
)
returns void language sql security invoker set search_path = '' as $$
  select partner_stock_internal.submit_snapshot(
    p_partner, p_provider, p_started, p_rows, p_duplicate_count, p_error
  )
$$;

revoke all on function public.submit_partner_stock_snapshot(uuid, text, timestamptz, jsonb, integer, text)
  from public, anon, authenticated;
grant execute on function public.submit_partner_stock_snapshot(uuid, text, timestamptz, jsonb, integer, text)
  to anon;
