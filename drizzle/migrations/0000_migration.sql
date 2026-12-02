-- Roles
create type public.app_role as enum ('admin', 'user');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create policy "Users read own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

-- Profiles with consent
create table public.profiles (
  id uuid primary key,
  display_name text,
  insights_consent boolean not null default false,
  photo_consent_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Own profile read" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "Own profile insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "Own profile update" on public.profiles for update to authenticated using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, insights_consent)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)),
          coalesce((new.raw_user_meta_data->>'insights_consent')::boolean, false));
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Catalogue
create table public.brands (id text primary key, name text not null);
create table public.ingredients (id text primary key, name text not null, family text not null, supports text[] not null default '{}');
create table public.products (
  id text primary key, brand_id text not null references public.brands(id), name text not null,
  category text not null, routine text not null, price numeric(8,2) not null,
  fragrance_free boolean not null default true, vegan boolean not null default false,
  cruelty_free boolean not null default true, sponsored boolean not null default false
);
create table public.product_ingredients (product_id text references public.products(id) on delete cascade, ingredient_id text references public.ingredients(id), primary key (product_id, ingredient_id));
grant select on public.brands, public.ingredients, public.products, public.product_ingredients to anon, authenticated;
grant all on public.brands, public.ingredients, public.products, public.product_ingredients to service_role;
alter table public.brands enable row level security;
alter table public.ingredients enable row level security;
alter table public.products enable row level security;
alter table public.product_ingredients enable row level security;
create policy "Public read" on public.brands for select using (true);
create policy "Public read" on public.ingredients for select using (true);
create policy "Public read" on public.products for select using (true);
create policy "Public read" on public.product_ingredients for select using (true);

-- Scans (per user)
create table public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  overall int not null check (overall between 0 and 100),
  signals jsonb not null,
  confidence text not null,
  provider text not null default 'simulated',
  quality jsonb,
  thumbnail text,
  created_at timestamptz not null default now()
);
grant select, insert, delete on public.scans to authenticated;
grant all on public.scans to service_role;
alter table public.scans enable row level security;
create policy "Own scans read" on public.scans for select to authenticated using (auth.uid() = user_id);
create policy "Own scans insert" on public.scans for insert to authenticated with check (auth.uid() = user_id);
create policy "Own scans delete" on public.scans for delete to authenticated using (auth.uid() = user_id);

-- Anonymised insights (no user id, no image) — only written when user opted in
create table public.scan_insights (
  id uuid primary key default gen_random_uuid(),
  overall int not null,
  signals jsonb not null,
  created_at timestamptz not null default now()
);
grant insert on public.scan_insights to authenticated;
grant all on public.scan_insights to service_role;
alter table public.scan_insights enable row level security;
create policy "Opted-in users insert" on public.scan_insights for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.insights_consent));
create policy "Admins read insights" on public.scan_insights for select to authenticated using (public.has_role(auth.uid(),'admin'));
grant select on public.scan_insights to authenticated;

-- Product engagement events (anonymous)
create table public.product_events (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  event text not null check (event in ('view','save','compare','click')),
  created_at timestamptz not null default now()
);
grant insert on public.product_events to anon, authenticated;
grant select on public.product_events to authenticated;
grant all on public.product_events to service_role;
alter table public.product_events enable row level security;
create policy "Anyone logs events" on public.product_events for insert to anon, authenticated with check (true);
create policy "Admins read events" on public.product_events for select to authenticated using (public.has_role(auth.uid(),'admin'));

-- B2B demo requests
create table public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null, business_name text not null, business_type text not null,
  work_email text not null, phone text, locations int, monthly_consultations text, message text,
  created_at timestamptz not null default now()
);
grant all on public.demo_requests to service_role;
grant select on public.demo_requests to authenticated;
alter table public.demo_requests enable row level security;
create policy "Admins read demo requests" on public.demo_requests for select to authenticated using (public.has_role(auth.uid(),'admin'));

-- Seed catalogue
insert into public.brands values ('lumen','Lumen Lab'),('oura','Oura Botanica'),('kindred','Kindred Skin'),('nordic','Nordic Dew'),('salt','Salt & Silk');
insert into public.ingredients values
('ha','Hyaluronic acid','Humectants','{hydration,fineLines}'),('glycerin','Glycerin','Humectants','{hydration}'),
('ceramides','Ceramides','Barrier lipids','{hydration,redness}'),('squalane','Squalane','Barrier lipids','{hydration,radiance}'),
('niacinamide','Niacinamide','Niacinamide','{pores,tone,blemish,redness}'),('vitc','Vitamin C','Antioxidants','{radiance,tone}'),
('vite','Vitamin E','Antioxidants','{radiance,hydration}'),('retinal','Retinal','Retinoids','{fineLines,texture}'),
('bakuchiol','Bakuchiol','Retinoids','{fineLines,texture}'),('peptides','Peptides','Peptides','{fineLines}'),
('lactic','Lactic acid','Gentle exfoliants','{texture,radiance,pores}'),('pha','PHA','Gentle exfoliants','{texture,radiance}'),
('bha','Salicylic acid','Clarifying acids','{blemish,pores}'),('azelaic','Azelaic acid','Brightening actives','{tone,blemish,redness}'),
('tranexamic','Tranexamic acid','Brightening actives','{tone}'),('cica','Centella asiatica','Soothing botanicals','{redness,hydration}'),
('zinc','Zinc oxide (mineral SPF)','Sun protection','{tone,redness,fineLines}');
insert into public.products values
('p1','lumen','Deep Dew Hyaluronic Serum','Serum','both',28,true,true,true,false),
('p2','oura','Barrier Cloud Cream','Moisturiser','both',34,true,false,true,false),
('p3','kindred','10% Niacinamide Refining Drops','Serum','both',19,true,true,true,true),
('p4','nordic','Bright C Morning Essence','Serum','am',42,false,true,true,false),
('p5','salt','Soft Focus Lactic Toner','Toner','pm',24,true,true,true,false),
('p6','lumen','Night Renew Retinal 0.05%','Serum','pm',48,true,true,true,false),
('p7','oura','Calm Cica Gel Cleanser','Cleanser','both',16,true,true,true,false),
('p8','kindred','Clear Day BHA Wash','Cleanser','pm',14,true,true,true,false),
('p9','nordic','Daily Mineral Veil SPF 50','Sunscreen','am',30,true,true,true,false),
('p10','salt','Even Tone Azelaic Serum','Serum','pm',36,true,true,true,false),
('p11','lumen','Peptide Lift Eye Cream','Eye care','both',38,true,true,true,false),
('p12','oura','Velvet Squalane Oil-Cream','Moisturiser','pm',44,false,true,true,true),
('p13','kindred','Weightless Gel Moisturiser','Moisturiser','am',22,true,true,true,false),
('p14','nordic','Glow Tonic PHA Mist','Toner','am',21,true,true,true,false);
insert into public.product_ingredients values
('p1','ha'),('p1','glycerin'),('p1','vite'),('p2','ceramides'),('p2','squalane'),('p2','cica'),
('p3','niacinamide'),('p3','glycerin'),('p4','vitc'),('p4','vite'),('p4','ha'),('p5','lactic'),('p5','pha'),('p5','glycerin'),
('p6','retinal'),('p6','peptides'),('p6','squalane'),('p7','cica'),('p7','glycerin'),('p8','bha'),('p8','niacinamide'),
('p9','zinc'),('p9','niacinamide'),('p9','vite'),('p10','azelaic'),('p10','tranexamic'),('p10','niacinamide'),
('p11','peptides'),('p11','ha'),('p11','bakuchiol'),('p12','squalane'),('p12','ceramides'),('p12','bakuchiol'),
('p13','glycerin'),('p13','niacinamide'),('p13','ha'),('p14','pha'),('p14','glycerin'),('p14','cica');