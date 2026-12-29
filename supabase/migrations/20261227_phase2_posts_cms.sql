-- Phase 2 News CMS Migration (Backward-compatible & Idempotent — deletes NO records)
-- Adds slug, status (draft|published|scheduled), scheduled_at, updated_at to public.posts
-- Safe on Supabase Free Plan: zero external cron required — RLS enforces publish time automatically!

-- 1. Add new columns safely
alter table public.posts add column if not exists slug text;
alter table public.posts add column if not exists status text not null default 'published';
alter table public.posts add column if not exists scheduled_at timestamptz;
alter table public.posts add column if not exists updated_at timestamptz not null default now();

-- 2. Enforce valid status values
alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts add constraint posts_status_check
  check (status in ('draft', 'published', 'scheduled'));

-- 3. Backfill slugs for any existing rows that lack one
update public.posts
set slug = lower(regexp_replace(coalesce(nullif(id, ''), 'post'), '[^a-zA-Z0-9]+', '-', 'g'))
where slug is null or btrim(slug) = '';

-- 4. Indexes for fast slug lookup, uniqueness, public feeds, and scheduled publishing
create unique index if not exists posts_slug_unique_idx
  on public.posts (slug) where slug is not null;
create index if not exists posts_public_feed_idx
  on public.posts (status, published_at desc);
create index if not exists posts_scheduled_idx
  on public.posts (status, scheduled_at) where status = 'scheduled';
create index if not exists posts_created_by_idx
  on public.posts (created_by);

-- 5. Least-privilege anon column grant (keeps created_by & fb_* hidden from anon)
grant select (
  id, slug, title, excerpt, summary_bullets, body, source, url, tehsil, category,
  image_url, lang, is_official, is_kathua_priority, status, scheduled_at,
  published_at, updated_at
) on public.posts to anon;

-- 6. Split SELECT RLS policies by role:
--    - Public (anon) ONLY reads published posts, or scheduled posts whose scheduled_at <= now()
--    - Drafts and future scheduled posts are NEVER publicly accessible
--    - Authorized admins in public.admin_users can read all statuses
drop policy if exists "Public can read posts" on public.posts;
drop policy if exists "Anon can read published posts" on public.posts;
drop policy if exists "Authenticated can read published or admin posts" on public.posts;

create policy "Anon can read published posts"
  on public.posts for select
  to anon
  using (
    status = 'published'
    or (status = 'scheduled' and scheduled_at is not null and scheduled_at <= now())
  );

create policy "Authenticated can read published or admin posts"
  on public.posts for select
  to authenticated
  using (
    status = 'published'
    or (status = 'scheduled' and scheduled_at is not null and scheduled_at <= now())
    or exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';
