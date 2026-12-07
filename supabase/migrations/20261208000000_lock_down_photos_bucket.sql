-- Photos bucket: stop anonymous listing and cross-farm overwrites.
--
-- The bucket stays "public" so every photo/receipt/logo URL already saved
-- in the database (and the public trace page) keeps working: public
-- object URLs are served without going through these policies. File
-- names are random UUIDs, so a URL can't be guessed — but the old
-- "public read" policy let anyone *list* the bucket and find them all.

drop policy if exists "photos: public read" on storage.objects;
drop policy if exists "photos: authenticated upload" on storage.objects;
drop policy if exists "photos: authenticated update" on storage.objects;

-- Only people who belong to a farm can see the bucket's file list / upload.
create policy "photos: farm members read" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (select public.current_farm_id()) is not null);

create policy "photos: farm members upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (select public.current_farm_id()) is not null);

-- No update policy: uploads always use a new random name, nothing is
-- ever overwritten, so nobody needs to be able to replace a file.

-- Guard rails: 10 MB per file, images and PDFs only.
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf']
 where id = 'photos';
