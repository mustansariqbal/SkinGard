create schema if not exists cms_private;
revoke all on schema cms_private from public, anon, authenticated;

create table cms_private.customer_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);

create function public.cms_can_read_customers()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role((select auth.uid()), 'admin')
    and exists (select 1 from cms_private.customer_access a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.cms_can_read_customers() from public, anon;
grant execute on function public.cms_can_read_customers() to authenticated;

create function public.cms_list_customers(search_text text, page_offset integer)
returns table (
  id uuid, email text, display_name text, registered_at timestamptz, confirmed_at timestamptz,
  last_sign_in_at timestamptz, insights_consent boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.cms_can_read_customers() then
    raise exception 'Customer data access is required.' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, p.display_name, u.created_at, u.email_confirmed_at,
      u.last_sign_in_at, coalesce(p.insights_consent, false)
    from auth.users u left join public.profiles p on p.id = u.id
    where lower(trim(coalesce(search_text, ''))) = ''
      or strpos(lower(coalesce(u.email, '')), lower(left(trim(search_text), 160))) > 0
      or strpos(lower(coalesce(p.display_name, '')), lower(left(trim(search_text), 160))) > 0
    order by u.created_at desc nulls last, u.id
    limit 26 offset greatest(coalesce(page_offset, 0), 0);
end;
$$;

create index scans_customer_history_idx on public.scans (user_id, created_at desc, id);
create function public.cms_customer_scans(customer_id uuid, page_offset integer)
returns table (
  id uuid, created_at timestamptz, overall integer, signals jsonb, confidence text, provider text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.cms_can_read_customers() then
    raise exception 'Customer data access is required.' using errcode = '42501';
  end if;
  return query
    select s.id, s.created_at, s.overall, s.signals, s.confidence, s.provider
    from public.scans s join auth.users u on u.id = s.user_id where s.user_id = customer_id
    order by s.created_at desc, s.id limit 26 offset greatest(coalesce(page_offset, 0), 0);
end;
$$;
revoke all on function public.cms_list_customers(text, integer) from public, anon;
revoke all on function public.cms_customer_scans(uuid, integer) from public, anon;
grant execute on function public.cms_list_customers(text, integer), public.cms_customer_scans(uuid, integer) to authenticated;

create table public.customer_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  skin_type text check (skin_type in ('Dry', 'Oily', 'Combination', 'Sensitive', 'Normal'))
);
create table public.customer_favourites (
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('catalogue', 'inci')),
  product_key text not null check (length(product_key) between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (user_id, source, product_key)
);
alter table public.customer_preferences enable row level security;
alter table public.customer_favourites enable row level security;
revoke all on public.customer_preferences, public.customer_favourites from public, anon, authenticated;
grant select, insert, update on public.customer_preferences to authenticated;
grant select, insert, delete on public.customer_favourites to authenticated;
create policy "Read own skin preference or authorised customer records" on public.customer_preferences
  for select to authenticated using (user_id = (select auth.uid()) or (select public.cms_can_read_customers()));
create policy "Add own skin preference" on public.customer_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Edit own skin preference" on public.customer_preferences
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Read own favourites or authorised customer records" on public.customer_favourites
  for select to authenticated using (user_id = (select auth.uid()) or (select public.cms_can_read_customers()));
create policy "Save existing products to own favourites" on public.customer_favourites
  for insert to authenticated with check (user_id = (select auth.uid()) and (
    (source = 'catalogue' and exists (select 1 from public.products p where p.id = product_key)) or
    (source = 'inci' and exists (select 1 from public.inci_products p where p.id::text = product_key and p.status = 'published'))
  ));
create policy "Remove own favourites" on public.customer_favourites
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 140),
  platform text not null default '' check (length(platform) <= 100),
  website_url text not null default '' check (website_url = '' or website_url ~ '^https://[^/@[:space:]]+([/?#][^[:space:]]*)?$' and length(website_url) <= 2048),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.partner_inventory (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id),
  inci_product_id uuid not null references public.inci_products(id),
  sku text not null check (length(trim(sku)) between 1 and 100),
  quantity integer check (quantity between 0 and 2147483647),
  price_minor integer check (price_minor between 0 and 2147483647),
  currency text not null check (currency in ('GBP', 'USD', 'EUR', 'CAD', 'AUD')),
  retailer_url text not null default '' check (retailer_url = '' or retailer_url ~ '^https://[^/@[:space:]]+([/?#][^[:space:]]*)?$' and length(retailer_url) <= 2048),
  listed boolean not null default false check (not listed or retailer_url <> ''),
  updated_at timestamptz not null default now(),
  unique (partner_id, sku)
);
create index partner_inventory_product_idx on public.partner_inventory (inci_product_id);
create table public.partner_import_runs (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id),
  kind text not null check (kind in ('inventory', 'orders')),
  row_count integer not null check (row_count between 1 and 200),
  created_at timestamptz not null default now()
);
create table public.customer_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  partner_id uuid not null references public.partners(id),
  inventory_id uuid not null references public.partner_inventory(id),
  product_name text not null,
  product_brand text not null,
  external_order_id text not null check (length(trim(external_order_id)) between 1 and 120),
  external_line_id text not null check (length(trim(external_line_id)) between 1 and 120),
  purchased_at timestamptz not null,
  quantity integer not null check (quantity between 1 and 2147483647),
  amount_minor integer not null check (amount_minor between 0 and 2147483647),
  currency text not null check (currency in ('GBP', 'USD', 'EUR', 'CAD', 'AUD')),
  status text not null check (status in ('paid', 'fulfilled', 'refunded', 'cancelled')),
  unique (partner_id, external_order_id, external_line_id)
);
create index customer_purchases_history_idx on public.customer_purchases (user_id, purchased_at desc, id);

alter table public.partners enable row level security;
alter table public.partner_inventory enable row level security;
alter table public.partner_import_runs enable row level security;
alter table public.customer_purchases enable row level security;
revoke all on public.partners, public.partner_inventory, public.partner_import_runs, public.customer_purchases from public, anon, authenticated;
grant select, insert, update on public.partners, public.partner_inventory to authenticated;
grant select, insert on public.partner_import_runs to authenticated;
grant select on public.customer_purchases to authenticated;
create policy "Admins manage partners" on public.partners for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins manage partner inventory" on public.partner_inventory for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins read import history" on public.partner_import_runs for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins record inventory import history" on public.partner_import_runs for insert to authenticated
  with check (kind = 'inventory' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Read own purchases or authorised customer records" on public.customer_purchases for select to authenticated
  using (user_id = (select auth.uid()) or (select public.cms_can_read_customers()));

-- Only listed, in-stock offers are exposed. SKUs, stock counts and order data stay private.
create view public.partner_offers with (security_barrier = true) as
  select i.id, i.inci_product_id, p.name as partner_name, i.price_minor, i.currency, i.retailer_url
  from public.partner_inventory i
  join public.partners p on p.id = i.partner_id
  join public.inci_products c on c.id = i.inci_product_id
  where p.active and i.listed and i.quantity > 0 and i.retailer_url <> '' and c.status = 'published';
revoke all on public.partner_offers from public, anon, authenticated;
grant select on public.partner_offers to anon, authenticated;

create function public.cms_import_partner_inventory(partner uuid, rows jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare imported integer;
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'SkinGrad administrator required.' using errcode = '42501';
  end if;
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) not between 1 and 200 then
    raise exception 'Import between 1 and 200 inventory rows.';
  end if;
  insert into public.partner_inventory (partner_id, inci_product_id, sku, quantity, price_minor, currency, retailer_url, listed)
    select partner, x.inci_product_id, x.sku, x.quantity, x.price_minor, x.currency, x.retailer_url, x.listed
    from jsonb_to_recordset(rows) as x(
      inci_product_id uuid, sku text, quantity integer, price_minor integer, currency text, retailer_url text, listed boolean
    )
    on conflict (partner_id, sku) do update set
      inci_product_id = excluded.inci_product_id, quantity = excluded.quantity, price_minor = excluded.price_minor,
      currency = excluded.currency, retailer_url = excluded.retailer_url, listed = excluded.listed, updated_at = now();
  get diagnostics imported = row_count;
  insert into public.partner_import_runs (partner_id, kind, row_count) values (partner, 'inventory', imported);
  return imported;
end;
$$;

create function public.cms_import_partner_purchases(partner uuid, rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare imported integer;
begin
  if not public.cms_can_read_customers() then
    raise exception 'Customer data access is required to import purchases.' using errcode = '42501';
  end if;
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) not between 1 and 200 then
    raise exception 'Import between 1 and 200 purchase lines.';
  end if;
  insert into public.customer_purchases as current_line
    (user_id, partner_id, inventory_id, product_name, product_brand, external_order_id, external_line_id,
      purchased_at, quantity, amount_minor, currency, status)
    select x.user_id, partner, i.id, c.name, c.brand, x.external_order_id, x.external_line_id,
      x.purchased_at, x.quantity, x.amount_minor, x.currency, x.status
    from jsonb_to_recordset(rows) as x(
      user_id uuid, sku text, external_order_id text, external_line_id text, purchased_at timestamptz,
      quantity integer, amount_minor integer, currency text, status text
    )
    left join public.partner_inventory i on i.partner_id = partner and i.sku = x.sku
    left join public.inci_products c on c.id = i.inci_product_id
    on conflict (partner_id, external_order_id, external_line_id) do update set
      purchased_at = excluded.purchased_at, quantity = excluded.quantity,
      amount_minor = excluded.amount_minor, currency = excluded.currency, status = excluded.status
    where current_line.user_id = excluded.user_id and current_line.inventory_id = excluded.inventory_id;
  get diagnostics imported = row_count;
  if imported <> jsonb_array_length(rows) then
    raise exception 'An order line is already linked to a different account or SKU. No rows were imported.';
  end if;
  insert into public.partner_import_runs (partner_id, kind, row_count) values (partner, 'orders', imported);
  return imported;
end;
$$;
revoke all on function public.cms_import_partner_inventory(uuid, jsonb), public.cms_import_partner_purchases(uuid, jsonb) from public, anon;
grant execute on function public.cms_import_partner_inventory(uuid, jsonb), public.cms_import_partner_purchases(uuid, jsonb) to authenticated;
