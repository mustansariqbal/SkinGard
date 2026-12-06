alter table public.inci_products
  add column routine_slot text not null default 'both'
    check (routine_slot in ('am', 'pm', 'both'));

create table cms_private.cosmetic_research_counts (
  signal text not null,
  score_band integer not null check (score_band between 0 and 9),
  contributions bigint not null check (contributions > 0),
  primary key (signal, score_band)
);

revoke all on cms_private.cosmetic_research_counts from public, anon, authenticated;

create function cms_private.count_cosmetic_scan_for_research()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.provider <> 'on-device' or new.user_id is distinct from (select auth.uid())
    or coalesce((select auth.jwt()) ->> 'is_anonymous', 'true') <> 'false' then
    return new;
  end if;

  perform 1 from public.profiles p where p.id = new.user_id and p.insights_consent for share;
  if not found then
    return new;
  end if;

  insert into cms_private.cosmetic_research_counts as counts (signal, score_band, contributions)
  select reviewed.signal, least(9, floor(reviewed.value::numeric / 10)::integer), 1
  from jsonb_each_text(
    case when jsonb_typeof(new.signals) = 'object' then new.signals else '{}'::jsonb end
  ) as reviewed(signal, value)
  where reviewed.signal in ('texture', 'tone') and reviewed.value ~ '^([0-9]{1,2}|100)$'
  order by reviewed.signal
  on conflict (signal, score_band) do update set contributions = counts.contributions + 1;

  return new;
end;
$$;

revoke all on function cms_private.count_cosmetic_scan_for_research() from public, anon, authenticated;

create trigger count_cosmetic_scan_for_research
  after insert on public.scans for each row
  execute function cms_private.count_cosmetic_scan_for_research();
