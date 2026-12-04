alter table public.cms_media_trash
  add column purging boolean not null default false,
  add constraint cms_media_cannot_restore_while_purging check (not (restoring and purging));

create function public.cms_reserve_media_purge(name text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'SkinGrad administrator required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(84713522045);

  if exists (
    select 1 from storage.objects as o where o.bucket_id = 'cms-media' and o.name = $1
  ) or exists (select 1 from public.cms_used_media(array[name])) then
    raise exception 'Only unused images in Trash can be permanently deleted.';
  end if;
  if not exists (
    select 1 from storage.objects as o where o.bucket_id = 'cms-media-trash' and o.name = $1
  ) then
    return false;
  end if;

  update public.cms_media_trash as t set purging = true
  where t.object_name = $1 and not t.restoring;
  if not found then
    raise exception 'This image is being restored or its Trash record could not be found. Reload Trash and try again.';
  end if;
  return true;
end;
$$;

revoke all on function public.cms_reserve_media_purge(text) from public, anon;
grant execute on function public.cms_reserve_media_purge(text) to authenticated;

create policy "Admins can permanently delete reserved CMS Trash files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'cms-media-trash'
    and public.has_role((select auth.uid()), 'admin')
    and exists (
      select 1 from public.cms_media_trash as t
      where t.object_name = objects.name and t.purging and not t.restoring
    )
  );
