create table public.cms_media_trash (
  object_name text primary key check (object_name ~ '^[a-z0-9-]+\.(jpg|png|webp|avif|gif)$'),
  restoring boolean not null default false
);

alter table public.cms_media_trash enable row level security;
grant select on public.cms_media_trash to authenticated;
create policy "Admins can read CMS media trash reservations" on public.cms_media_trash
  for select to authenticated using (public.has_role((select auth.uid()), 'admin'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cms-media-trash', 'cms-media-trash', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);

create policy "Admins can list CMS media trash" on storage.objects
  for select to authenticated using (
    bucket_id = 'cms-media-trash' and public.has_role((select auth.uid()), 'admin')
  );

create policy "Admins can move reserved CMS media" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('cms-media', 'cms-media-trash')
    and public.has_role((select auth.uid()), 'admin')
    and exists (
      select 1 from public.cms_media_trash as t where t.object_name = objects.name
        and ((bucket_id = 'cms-media' and not t.restoring) or (bucket_id = 'cms-media-trash' and t.restoring))
    )
  )
  with check (
    bucket_id in ('cms-media', 'cms-media-trash')
    and public.has_role((select auth.uid()), 'admin')
    and exists (
      select 1 from public.cms_media_trash as t where t.object_name = objects.name
        and ((bucket_id = 'cms-media-trash' and not t.restoring) or (bucket_id = 'cms-media' and t.restoring))
    )
  );

create function public.cms_used_media(names text[])
returns setof text language sql stable security invoker set search_path = '' as $$
  select distinct candidate.name
  from unnest(names) as candidate(name)
  where public.has_role((select auth.uid()), 'admin')
    and exists (
      select 1 from public.cms_documents as document
      where strpos(document.data::text, '/cms-media/' || candidate.name) > 0
    );
$$;

create function public.cms_reserve_media_trash(name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'SkinGrad administrator required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(84713522045);
  if exists (select 1 from public.cms_used_media(array[name])) then
    raise exception 'This image is used in a draft, published page or site setting. Remove its references before deleting it.';
  end if;
  if not exists (
    select 1 from storage.objects as o where o.bucket_id = 'cms-media' and o.name = $1
  ) then
    raise exception 'This image is no longer in the active media library.';
  end if;
  if exists (
    select 1 from public.cms_media_trash as t where t.object_name = $1 and t.restoring
  ) then
    raise exception 'This image is being restored. Finish restoring it before deleting it again.';
  end if;
  insert into public.cms_media_trash (object_name) values (name) on conflict do nothing;
end;
$$;

create function public.cms_restore_media_state(name text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'SkinGrad administrator required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(84713522045);
  if exists (
    select 1 from storage.objects as o where o.bucket_id = 'cms-media-trash' and o.name = $1
  ) then
    update public.cms_media_trash as t set restoring = true where t.object_name = $1;
    if not found then raise exception 'No matching image was found in Trash.'; end if;
    return false;
  end if;
  if exists (
    select 1 from storage.objects as o where o.bucket_id = 'cms-media' and o.name = $1
  ) and not exists (
    select 1 from public.cms_media_trash as t where t.object_name = $1 and not t.restoring
  ) then
    delete from public.cms_media_trash as t where t.object_name = $1 and t.restoring;
    return true;
  end if;
  raise exception 'No restored image was found in the active library.';
end;
$$;

create function public.cms_protect_media_references()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(84713522045);
  if exists (
    select 1 from public.cms_media_trash as t
    where strpos(new.data::text, '/cms-media/' || t.object_name) > 0
  ) then
    raise exception 'This content references an image in Media library Trash. Restore the image or choose another.';
  end if;
  return new;
end;
$$;

create trigger cms_protect_media_references
  before insert or update on public.cms_documents
  for each row execute function public.cms_protect_media_references();

revoke all on function public.cms_used_media(text[]) from public, anon;
revoke all on function public.cms_reserve_media_trash(text) from public, anon;
revoke all on function public.cms_restore_media_state(text) from public, anon;
revoke all on function public.cms_protect_media_references() from public, anon, authenticated;
grant execute on function public.cms_used_media(text[]) to authenticated;
grant execute on function public.cms_reserve_media_trash(text) to authenticated;
grant execute on function public.cms_restore_media_state(text) to authenticated;
