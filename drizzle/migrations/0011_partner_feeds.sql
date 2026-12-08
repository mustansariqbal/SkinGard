create table public.partner_feed_state (
  partner_id uuid primary key references public.partners(id) on delete cascade,
  provider text not null check (provider in ('amazon', 'shopify')),
  last_attempt_at timestamptz not null,
  last_success_at timestamptz,
  last_error text,
  verified_skus jsonb not null default '[]'::jsonb,
  summary jsonb
);

alter table public.partner_feed_state enable row level security;
revoke all on public.partner_feed_state from public, anon, authenticated;
grant select on public.partner_feed_state to authenticated;
grant select, insert, update on public.partner_feed_state to service_role;
grant select, update on public.partner_inventory to service_role;
grant select on public.partners to service_role;

create policy "Partner feed state is visible to CMS admins"
  on public.partner_feed_state for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create function public.apply_partner_snapshot(
  p_partner uuid, p_provider text, p_started timestamptz, p_rows jsonb,
  p_duplicate_count integer, p_error text
)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  previous public.partner_feed_state;
  report jsonb;
  positive_skus jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_partner::text, 2611));
  if not exists (select 1 from public.partners where id = p_partner and active) then
    return;
  end if;
  select * into previous from public.partner_feed_state where partner_id = p_partner;
  if previous.last_attempt_at >= p_started then return; end if;

  if p_rows is null then
    insert into public.partner_feed_state as state (partner_id, provider, last_attempt_at, last_error)
      values (p_partner, p_provider, p_started, p_error)
      on conflict (partner_id) do update set
        last_attempt_at = excluded.last_attempt_at,
        last_error = excluded.last_error;
    return;
  end if;

  if pg_catalog.jsonb_typeof(p_rows) <> 'array' or pg_catalog.jsonb_array_length(p_rows) > 2000 then
    raise exception 'Invalid partner snapshot';
  end if;

  with feed as materialized (
    select * from pg_catalog.jsonb_to_recordset(p_rows) as f(
      sku text, title text, quantity integer, retailer_url text, price_minor integer, currency text
    )
  ), mapped as (
    select i.id, i.sku, f.quantity, f.retailer_url, f.price_minor, f.currency
      from public.partner_inventory i left join feed f on i.sku = f.sku
      where i.partner_id = p_partner
  ), updated as (
    update public.partner_inventory i set
      quantity = case when m.retailer_url <> '' then m.quantity else 0 end,
      retailer_url = coalesce(nullif(m.retailer_url, ''), i.retailer_url),
      price_minor = m.price_minor,
      currency = coalesce(m.currency, i.currency),
      updated_at = pg_catalog.now()
    from mapped m where i.id = m.id
    returning i.sku
  )
  select pg_catalog.jsonb_build_object(
    'listings', (select count(*) from feed),
    'matched', (select count(*) from feed f join updated u using (sku)),
    'duplicates', p_duplicate_count,
    'unmapped', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'sku', f.sku, 'title', f.title, 'quantity', f.quantity, 'retailer_url', f.retailer_url
      ) order by f.title, f.sku)
      from feed f where not exists (select 1 from updated u where u.sku = f.sku)
    ), '[]'::jsonb)
  ), (select coalesce(pg_catalog.jsonb_agg(f.sku), '[]'::jsonb) from feed f
    where f.quantity > 0 and f.retailer_url <> '')
  into report, positive_skus;

  insert into public.partner_feed_state (
    partner_id, provider, last_attempt_at, last_success_at, last_error, verified_skus, summary
  ) values (p_partner, p_provider, p_started, pg_catalog.now(), null, positive_skus, report)
    on conflict (partner_id) do update set
      provider = excluded.provider,
      last_attempt_at = excluded.last_attempt_at,
      last_success_at = excluded.last_success_at,
      last_error = null,
      verified_skus = excluded.verified_skus,
      summary = excluded.summary;
end;
$$;

revoke all on function public.apply_partner_snapshot(uuid, text, timestamptz, jsonb, integer, text)
  from public, anon, authenticated;
grant execute on function public.apply_partner_snapshot(uuid, text, timestamptz, jsonb, integer, text)
  to service_role;

-- This intentionally exposes only the existing filtered public offer projection.
-- Connected inventory is hidden when the last successful snapshot is too old.
create or replace view public.partner_offers with (security_barrier = true) as
  select i.id, i.inci_product_id, p.name as partner_name, i.price_minor, i.currency, i.retailer_url
    from public.partner_inventory i
    join public.partners p on p.id = i.partner_id
    join public.inci_products c on c.id = i.inci_product_id
    left join public.partner_feed_state f on f.partner_id = p.id
    where p.active and i.listed and i.quantity > 0 and i.retailer_url <> ''
      and c.status = 'published'
      and (f.partner_id is null or (
        f.last_success_at > pg_catalog.now() - interval '2 hours'
        and f.verified_skus ? i.sku
      ));
