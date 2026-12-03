create table public.cms_documents (
  key text not null check (key in (
    'settings', '/', '/about', '/contact', '/faq', '/privacy', '/terms',
    '/professionals', '/products', '/recommendations', '/scan', '/progress', '/auth', '/results/$id'
  )),
  stage text not null check (stage in ('draft', 'published')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 100000),
  revision uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  primary key (key, stage)
);

alter table public.cms_documents enable row level security;
grant select on public.cms_documents to anon, authenticated;
grant insert, update on public.cms_documents to authenticated;
grant all on public.cms_documents to service_role;

create policy "Published CMS documents are public" on public.cms_documents
  for select to anon, authenticated using (stage = 'published');
create policy "Admins read CMS drafts" on public.cms_documents
  for select to authenticated using (public.has_role((select auth.uid()), 'admin'));
create policy "Admins create CMS documents" on public.cms_documents
  for insert to authenticated with check (public.has_role((select auth.uid()), 'admin'));
create policy "Admins update CMS documents" on public.cms_documents
  for update to authenticated using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

create function public.cms_save_document(
  document_key text, document_data jsonb, expected_revision uuid, publish boolean
)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  saved_revision uuid;
  now_at timestamptz := clock_timestamp();
begin
  if not public.has_role((select auth.uid()), 'admin') then
    raise exception 'SkinGrad administrator required' using errcode = '42501';
  end if;

  if expected_revision is null then
    insert into public.cms_documents as document (key, stage, data, updated_at)
    values (document_key, 'draft', document_data, now_at)
    on conflict (key, stage) do nothing
    returning document.revision into saved_revision;
  else
    update public.cms_documents as document
    set data = document_data, revision = gen_random_uuid(), updated_at = now_at
    where document.key = document_key and document.stage = 'draft'
      and document.revision = expected_revision
    returning document.revision into saved_revision;
  end if;

  if saved_revision is null then
    raise exception 'This document changed in another session. Reload it before saving.' using errcode = '40001';
  end if;

  if publish then
    insert into public.cms_documents (key, stage, data, revision, updated_at)
    values (document_key, 'published', document_data, saved_revision, now_at)
    on conflict (key, stage) do update
    set data = excluded.data, revision = excluded.revision, updated_at = excluded.updated_at;
  end if;

  return saved_revision;
end;
$$;
revoke all on function public.cms_save_document(text, jsonb, uuid, boolean) from public, anon;
grant execute on function public.cms_save_document(text, jsonb, uuid, boolean) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cms-media', 'cms-media', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);

create policy "Admins list CMS media" on storage.objects
  for select to authenticated using (bucket_id = 'cms-media' and public.has_role((select auth.uid()), 'admin'));
create policy "Admins upload CMS media" on storage.objects
  for insert to authenticated with check (bucket_id = 'cms-media' and public.has_role((select auth.uid()), 'admin'));
