create table public.inci_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  brand text not null check (length(trim(brand)) between 1 and 80),
  kind text not null check (kind in ('Cleanser', 'Toner', 'Serum', 'Moisturiser', 'Sunscreen', 'Eye care', 'Oil or balm')),
  format text not null check (format in ('leave-on', 'rinse-off')),
  market text not null check (length(trim(market)) between 2 and 60),
  inci text not null check (length(trim(inci)) between 1 and 8000),
  source_url text not null check (length(source_url) <= 2048 and source_url ~ '^https://[^/[:space:]]+'),
  reviewed_on date not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  updated_at timestamptz not null default now(),
  unique (brand, name, market)
);

alter table public.inci_products enable row level security;
grant select on public.inci_products to anon, authenticated;
grant insert, update on public.inci_products to authenticated;
grant all on public.inci_products to service_role;

create policy "Published INCI products are public" on public.inci_products
  for select to anon, authenticated using (status = 'published');
create policy "Admins see all INCI products" on public.inci_products
  for select to authenticated using (public.has_role((select auth.uid()), 'admin'));
create policy "Admins add INCI products" on public.inci_products
  for insert to authenticated with check (public.has_role((select auth.uid()), 'admin'));
create policy "Admins edit INCI products" on public.inci_products
  for update to authenticated using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

create function public.set_inci_product_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create trigger inci_product_updated_at before update on public.inci_products
  for each row execute function public.set_inci_product_updated_at();

insert into public.inci_products (name, brand, kind, format, market, inci, source_url, reviewed_on, status)
values
  ('100% Plant-Derived Squalane', 'The Ordinary', 'Oil or balm', 'leave-on', 'United Kingdom',
    'Squalane',
    'https://theordinary.com/en-gb/100-plant-derived-squalane-face-oil-100398.html', '2026-12-03', 'published'),
  ('Niacinamide 10% + Zinc 1%', 'The Ordinary', 'Serum', 'leave-on', 'United Kingdom',
    'Aqua (Water), Niacinamide, Pentylene Glycol, Zinc PCA, Dimethyl Isosorbide, Tamarindus Indica Seed Gum, Xanthan Gum, Isoceteth-20, Ethoxydiglycol, Phenoxyethanol, Chlorphenesin',
    'https://theordinary.com/en-gb/niacinamide-10-zinc-1-serum-100436.html', '2026-12-03', 'published'),
  ('Protecting Jelly Original', 'Vaseline', 'Oil or balm', 'leave-on', 'United Kingdom',
    'Petrolatum',
    'https://www.vaseline.com/uk/p/vaseline-protecting-jelly-original.html/00000042182627', '2026-12-03', 'published');
