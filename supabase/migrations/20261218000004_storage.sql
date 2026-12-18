-- Roam Ireland MVP: private bucket for check-in photos.
-- Path convention: <user id>/<challenge id>-<timestamp>.jpg
-- Supabase only (the storage schema doesn't exist in a plain Postgres test DB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkin-photos', 'checkin-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "photos: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'checkin-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: read own" on storage.objects for select to authenticated
  using (bucket_id = 'checkin-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'checkin-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);
