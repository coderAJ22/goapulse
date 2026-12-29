-- PlacePulse Storage Buckets & RLS Policies
-- Migration: 0003_storage_buckets.sql
-- Purpose: Provision private evidence/report buckets and public place-media bucket.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'incident-photos',
    'incident-photos',
    false,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'task-evidence',
    'task-evidence',
    false,
    10485760, -- 10 MB
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  ),
  (
    'place-media',
    'place-media',
    true,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- place-media: Public read; authority/admin upload & manage
drop policy if exists "Public read place-media" on storage.objects;
create policy "Public read place-media" on storage.objects
  for select
  using (bucket_id = 'place-media');

drop policy if exists "Staff upload place-media" on storage.objects;
create policy "Staff upload place-media" on storage.objects
  for insert
  with check (
    bucket_id = 'place-media'
    and public.current_user_role() in ('authority', 'admin')
  );

drop policy if exists "Staff update place-media" on storage.objects;
create policy "Staff update place-media" on storage.objects
  for update
  using (
    bucket_id = 'place-media'
    and public.current_user_role() in ('authority', 'admin')
  );

drop policy if exists "Admin delete place-media" on storage.objects;
create policy "Admin delete place-media" on storage.objects
  for delete
  using (
    bucket_id = 'place-media'
    and public.current_user_role() = 'admin'
  );

-- incident-photos: Private bucket.
-- Object path convention: <auth.uid()>/<uuid>.<ext>
drop policy if exists "Authenticated upload own incident-photos" on storage.objects;
create policy "Authenticated upload own incident-photos" on storage.objects
  for insert
  with check (
    bucket_id = 'incident-photos'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owner or staff read incident-photos" on storage.objects;
create policy "Owner or staff read incident-photos" on storage.objects
  for select
  using (
    bucket_id = 'incident-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.current_user_role() in ('authority', 'field_worker', 'admin')
    )
  );

drop policy if exists "Owner or admin delete incident-photos" on storage.objects;
create policy "Owner or admin delete incident-photos" on storage.objects
  for delete
  using (
    bucket_id = 'incident-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.current_user_role() = 'admin'
    )
  );

-- task-evidence: Private bucket.
-- Object path convention: <auth.uid()>/<task-id>/<uuid>.<ext>
drop policy if exists "Staff upload own task-evidence" on storage.objects;
create policy "Staff upload own task-evidence" on storage.objects
  for insert
  with check (
    bucket_id = 'task-evidence'
    and public.current_user_role() in ('field_worker', 'authority', 'admin')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owner or authority read task-evidence" on storage.objects;
create policy "Owner or authority read task-evidence" on storage.objects
  for select
  using (
    bucket_id = 'task-evidence'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.current_user_role() in ('authority', 'admin')
    )
  );

drop policy if exists "Admin delete task-evidence" on storage.objects;
create policy "Admin delete task-evidence" on storage.objects
  for delete
  using (
    bucket_id = 'task-evidence'
    and public.current_user_role() = 'admin'
  );

