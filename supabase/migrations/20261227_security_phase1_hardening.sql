-- Phase 1 Security Hardening Migration (Idempotent & Safe — deletes NO records)
-- Project: The Kathua Express

-- 1. Enforce strict MIME allowlist and 2 MB / 5 MB caps on storage buckets
update storage.buckets
set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'awaaz-images';

update storage.buckets
set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'post-images';

-- 2. Restrict anon uploads in awaaz-images to the reports/ prefix & valid image extensions only
drop policy if exists "Public can upload awaaz images" on storage.objects;
create policy "Public can upload awaaz images"
  on storage.objects for insert
  to anon, authenticated
  with check (
    bucket_id = 'awaaz-images'
    and name like 'reports/%'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

-- 3. OPTIONAL FINAL LOCKDOWN (Run ONLY after adding SUPABASE_SERVICE_ROLE_KEY
--    to .env.local and Vercel Environment Variables so /api/awaaz/upload writes
--    server-side using the service role instead of anon):
--
-- drop policy if exists "Public can upload awaaz images" on storage.objects;
--
-- (Admins remain able to delete moderated photos via "Admin can delete awaaz images".)

-- 4. Refresh PostgREST schema cache
notify pgrst, 'reload schema';
