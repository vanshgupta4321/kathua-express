-- Phase 3 Production Readiness Migration (Idempotent & Safe — deletes NO records)
-- Project: The Kathua Express
--
-- IMPORTANT: Configure SUPABASE_SERVICE_ROLE_KEY in .env.local AND Vercel
-- Environment Variables BEFORE running this migration in production so
-- server-side uploads through POST /api/awaaz/upload keep working seamlessly.

-- 1. Remove direct anonymous uploads to the awaaz-images Storage bucket.
--    All citizen photo uploads now go strictly through server-side
--    POST /api/awaaz/upload (origin check + distributed rate limit + magic-byte
--    validation + 2 MB cap + service-role write).
--    Public viewing ("Public can view awaaz images") and admin deletion
--    ("Admin can delete awaaz images") remain intact.
drop policy if exists "Public can upload awaaz images" on storage.objects;

-- 2. Re-confirm bucket caps & allowed image MIME types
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

-- 3. Resolve multiple_permissive_policies overlap on public.citizen_issues INSERT
--    (Scope public citizen submission policy strictly TO anon; admins already have
--    "Admin can insert citizen issues" TO authenticated.)
drop policy if exists "Public can submit citizen issues" on public.citizen_issues;
create policy "Public can submit citizen issues"
  on public.citizen_issues for insert
  to anon
  with check (status = 'Reported' and is_approved = false);

-- 4. Add missing read/sort indexes for snappy public APIs
create index if not exists citizen_issues_public_idx
  on public.citizen_issues (is_approved, created_at desc);
create index if not exists utilities_sort_idx
  on public.utilities (sort_order asc, id asc);
create index if not exists fact_checks_active_sort_idx
  on public.fact_checks (is_active, sort_order asc, updated_at desc);
create index if not exists power_alerts_active_sort_idx
  on public.power_alerts (is_active, sort_order asc, updated_at desc);
create index if not exists emergency_contacts_sort_idx
  on public.emergency_contacts (sort_order asc, updated_at desc);

-- 5. Refresh PostgREST schema cache
notify pgrst, 'reload schema';
