-- PR #1 Security Review Corrections (Idempotent & Safe — deletes NO records)
-- Project: The Kathua Express
--
-- IMPORTANT DEPLOY ORDER:
-- 1. Add SUPABASE_SERVICE_ROLE_KEY to .env.local AND Vercel Production Environment Variables.
-- 2. Deploy the PR #1 branch so POST /api/awaaz and POST /api/awaaz/upload use the
--    server-side service-role client.
-- 3. Run this migration in the Supabase SQL Editor.

-- 1. Remove direct anonymous INSERT access to public.citizen_issues.
--    POST /api/awaaz is now the ONLY public submission path (origin check +
--    distributed rate limit + honeypot + strict input/image URL validation +
--    server-side service-role insert with status='Reported', is_approved=false).
revoke insert on public.citizen_issues from anon;
drop policy if exists "Public can submit citizen issues" on public.citizen_issues;

-- 2. Preserve public read of approved issues and full admin moderation policies.
drop policy if exists "Anon can read approved citizen issues" on public.citizen_issues;
create policy "Anon can read approved citizen issues"
  on public.citizen_issues for select
  to anon
  using (is_approved = true);

drop policy if exists "Admin can insert citizen issues" on public.citizen_issues;
create policy "Admin can insert citizen issues"
  on public.citizen_issues for insert
  to authenticated
  with check (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

-- 3. Audit and remove ANY INSERT or UPDATE policies on storage.objects that
--    grant direct client uploads to the awaaz-images bucket (regardless of name).
--    Public SELECT viewing ("Public can view awaaz images") and admin DELETE
--    ("Admin can delete awaaz images") remain untouched.
do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and cmd in ('INSERT', 'UPDATE', 'ALL')
      and (
        coalesce(qual, '') ilike '%awaaz-images%'
        or coalesce(with_check, '') ilike '%awaaz-images%'
      )
  loop
    execute format('drop policy if exists %I on storage.objects', pol.policyname);
  end loop;
end $$;

drop policy if exists "Public can upload awaaz images" on storage.objects;

-- 4. Re-assert bucket limits, allowed MIME types, public read & admin delete
update storage.buckets
set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'awaaz-images';

drop policy if exists "Public can view awaaz images" on storage.objects;
create policy "Public can view awaaz images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'awaaz-images');

drop policy if exists "Admin can delete awaaz images" on storage.objects;
create policy "Admin can delete awaaz images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'awaaz-images'
    and exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

-- 5. Refresh PostgREST schema cache
notify pgrst, 'reload schema';
