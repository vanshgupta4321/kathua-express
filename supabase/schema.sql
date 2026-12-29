-- The Kathua Express — Hardened Supabase Database & Storage Schema
-- Admin email is managed in public.admin_users so it can be updated anytime in one place.

-- 0. Admin Allowlist Table (no public read; only SQL Editor / dashboard can add or change admins)
create table if not exists public.admin_users (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

insert into public.admin_users (email)
values ('vansh24810@gmail.com')
on conflict (email) do nothing;

-- 1. Official & Admin Posts Table
create table if not exists public.posts (
  id text primary key,
  title text not null check (char_length(title) between 1 and 240),
  excerpt text not null default '' check (char_length(excerpt) <= 400),
  summary_bullets jsonb not null default '[]'::jsonb,
  body jsonb not null default '[]'::jsonb,
  source text not null default 'DIPR J&K (Official)' check (char_length(source) <= 120),
  url text not null default '/',
  tehsil text not null default 'Kathua City' check (char_length(tehsil) <= 60),
  category text not null default 'Administration' check (char_length(category) <= 60),
  image_url text,
  lang text not null default 'en' check (lang in ('en', 'hi')),
  is_official boolean not null default true,
  is_kathua_priority boolean not null default true,
  published_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  fb_post_id text,
  fb_status text not null default 'not_sent' check (fb_status in ('not_sent', 'posted', 'failed')),
  fb_error text,
  fb_posted_at timestamptz
);

-- Idempotent migration for existing databases (keeps public anon column grants unchanged)
alter table public.posts add column if not exists fb_post_id text;
alter table public.posts add column if not exists fb_status text not null default 'not_sent';
alter table public.posts add column if not exists fb_error text;
alter table public.posts add column if not exists fb_posted_at timestamptz;
alter table public.posts drop constraint if exists posts_fb_status_check;
alter table public.posts add constraint posts_fb_status_check check (fb_status in ('not_sent', 'posted', 'failed'));

-- 2. Civic Utility Status Table (NH-44, Weather, Power, Water, etc.)
create table if not exists public.utilities (
  id text primary key,
  label text not null check (char_length(label) between 1 and 120),
  area text not null check (char_length(area) between 1 and 120),
  status text not null check (status in ('Clear', 'Caution', 'Alert')),
  updated_at timestamptz not null default now()
);

-- 3. Awaaz Citizen Issues Table
create table if not exists public.citizen_issues (
  id text primary key,
  title text not null check (char_length(title) between 1 and 200),
  tehsil text not null check (char_length(tehsil) between 1 and 60),
  location text not null check (char_length(location) between 1 and 160),
  category text not null default 'Civic' check (char_length(category) <= 60),
  summary text not null default '' check (char_length(summary) <= 800),
  image_url text,
  status text not null check (status in ('Reported', 'Highlighted', 'Action Taken', 'Resolved')),
  is_approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Enable Row Level Security (RLS) on every exposed table
alter table public.admin_users enable row level security;
alter table public.posts enable row level security;
alter table public.utilities enable row level security;
alter table public.citizen_issues enable row level security;

-- 5. Least-privilege Grants (revoke defaults first; hide posts.created_by from anon)
revoke all on public.admin_users, public.posts, public.utilities, public.citizen_issues from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select (id, title, excerpt, summary_bullets, body, source, url, tehsil, category, image_url, lang, is_official, is_kathua_priority, published_at) on public.posts to anon;
grant select on public.utilities, public.citizen_issues to anon;
grant insert on public.citizen_issues to anon;
grant select on public.admin_users, public.posts, public.utilities, public.citizen_issues to authenticated;
grant insert, update, delete on public.posts, public.utilities, public.citizen_issues to authenticated;

-- 6. Admin Users RLS (authenticated user can only verify their own email; writes locked to SQL Editor/service)
drop policy if exists "Authenticated user can check own admin status" on public.admin_users;
create policy "Authenticated user can check own admin status"
  on public.admin_users for select
  to authenticated
  using (email = lower(coalesce((select auth.jwt() ->> 'email'), '')));

-- 7. Posts RLS
drop policy if exists "Public can read posts" on public.posts;
create policy "Public can read posts"
  on public.posts for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin can insert posts" on public.posts;
create policy "Admin can insert posts"
  on public.posts for insert
  to authenticated
  with check (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

drop policy if exists "Admin can update posts" on public.posts;
create policy "Admin can update posts"
  on public.posts for update
  to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  )
  with check (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

drop policy if exists "Admin can delete posts" on public.posts;
create policy "Admin can delete posts"
  on public.posts for delete
  to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

-- 8. Utilities RLS
drop policy if exists "Public can read utilities" on public.utilities;
create policy "Public can read utilities"
  on public.utilities for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin can insert utilities" on public.utilities;
create policy "Admin can insert utilities"
  on public.utilities for insert
  to authenticated
  with check (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

drop policy if exists "Admin can update utilities" on public.utilities;
create policy "Admin can update utilities"
  on public.utilities for update
  to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  )
  with check (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

drop policy if exists "Admin can delete utilities" on public.utilities;
create policy "Admin can delete utilities"
  on public.utilities for delete
  to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

-- 9. Citizen Issues RLS
drop policy if exists "Public can read citizen issues" on public.citizen_issues;
drop policy if exists "Public can read approved citizen issues" on public.citizen_issues;
drop policy if exists "Anon can read approved citizen issues" on public.citizen_issues;
drop policy if exists "Authenticated can read approved or admin citizen issues" on public.citizen_issues;
create policy "Anon can read approved citizen issues"
  on public.citizen_issues for select
  to anon
  using (is_approved = true);
create policy "Authenticated can read approved or admin citizen issues"
  on public.citizen_issues for select
  to authenticated
  using (
    is_approved = true
    or exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

drop policy if exists "Public can submit citizen issues" on public.citizen_issues;
create policy "Public can submit citizen issues"
  on public.citizen_issues for insert
  to anon
  with check (status = 'Reported' and is_approved = false);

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

drop policy if exists "Admin can update citizen issues" on public.citizen_issues;
create policy "Admin can update citizen issues"
  on public.citizen_issues for update
  to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  )
  with check (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

drop policy if exists "Admin can delete citizen issues" on public.citizen_issues;
create policy "Admin can delete citizen issues"
  on public.citizen_issues for delete
  to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

-- 10. Storage Bucket for Official Post Images (5MB limit, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-images',
  'post-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view post images" on storage.objects;
create policy "Public can view post images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'post-images');

drop policy if exists "Admin can upload post images" on storage.objects;
create policy "Admin can upload post images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'post-images'
    and exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

drop policy if exists "Admin can update post images" on storage.objects;
create policy "Admin can update post images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'post-images'
    and exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  )
  with check (
    bucket_id = 'post-images'
    and exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

drop policy if exists "Admin can delete post images" on storage.objects;
create policy "Admin can delete post images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'post-images'
    and exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );

-- 11. Storage Bucket for Moderated Awaaz Citizen Report Photos (2MB limit, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'awaaz-images',
  'awaaz-images',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view awaaz images" on storage.objects;
create policy "Public can view awaaz images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'awaaz-images');

-- Direct anonymous uploads are intentionally disabled; all citizen photo uploads
-- route through server-side POST /api/awaaz/upload using SUPABASE_SERVICE_ROLE_KEY.
drop policy if exists "Public can upload awaaz images" on storage.objects;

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


-- 12. Dynamic Site Content: Extended Utilities, Fact Checks, Power Alerts & Emergency Contacts
alter table public.utilities add column if not exists label_hi text not null default '';
alter table public.utilities add column if not exists area_hi text not null default '';
alter table public.utilities add column if not exists detail text not null default '';
alter table public.utilities add column if not exists detail_hi text not null default '';
alter table public.utilities add column if not exists sort_order int not null default 0;

create table if not exists public.fact_checks (
  id text primary key,
  claim text not null check (char_length(claim) between 1 and 300),
  claim_hi text not null default '' check (char_length(claim_hi) <= 300),
  verdict text not null check (verdict in ('SACH', 'AFWAAH', 'MISLEADING')),
  explanation text not null default '' check (char_length(explanation) <= 600),
  explanation_hi text not null default '' check (char_length(explanation_hi) <= 600),
  verified_by text not null default 'The Kathua Express' check (char_length(verified_by) <= 120),
  verified_by_hi text not null default '' check (char_length(verified_by_hi) <= 120),
  is_active boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.power_alerts (
  id text primary key,
  feeder text not null check (char_length(feeder) between 1 and 160),
  feeder_hi text not null default '' check (char_length(feeder_hi) <= 160),
  areas text not null check (char_length(areas) between 1 and 300),
  areas_hi text not null default '' check (char_length(areas_hi) <= 300),
  timing text not null check (char_length(timing) between 1 and 160),
  timing_hi text not null default '' check (char_length(timing_hi) <= 160),
  reason text not null default '' check (char_length(reason) <= 300),
  reason_hi text not null default '' check (char_length(reason_hi) <= 300),
  is_active boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.emergency_contacts (
  id text primary key,
  name text not null check (char_length(name) between 1 and 160),
  name_hi text not null default '' check (char_length(name_hi) <= 160),
  department text not null default '' check (char_length(department) <= 160),
  department_hi text not null default '' check (char_length(department_hi) <= 160),
  phone text not null check (char_length(phone) between 2 and 32),
  note text not null default '' check (char_length(note) <= 240),
  note_hi text not null default '' check (char_length(note_hi) <= 240),
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.fact_checks enable row level security;
alter table public.power_alerts enable row level security;
alter table public.emergency_contacts enable row level security;

revoke all on public.fact_checks, public.power_alerts, public.emergency_contacts from anon, authenticated;
grant select on public.fact_checks, public.power_alerts, public.emergency_contacts to anon;
grant select, insert, update, delete on public.fact_checks, public.power_alerts, public.emergency_contacts to authenticated;

drop policy if exists "Public can read active fact checks" on public.fact_checks;
drop policy if exists "Anon can read active fact checks" on public.fact_checks;
drop policy if exists "Authenticated can read active or admin fact checks" on public.fact_checks;
create policy "Anon can read active fact checks"
  on public.fact_checks for select to anon
  using (is_active = true);
create policy "Authenticated can read active or admin fact checks"
  on public.fact_checks for select to authenticated
  using (is_active = true or exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Admin can insert fact checks" on public.fact_checks;
create policy "Admin can insert fact checks"
  on public.fact_checks for insert to authenticated
  with check (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Admin can update fact checks" on public.fact_checks;
create policy "Admin can update fact checks"
  on public.fact_checks for update to authenticated
  using (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))))
  with check (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Admin can delete fact checks" on public.fact_checks;
create policy "Admin can delete fact checks"
  on public.fact_checks for delete to authenticated
  using (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Public can read active power alerts" on public.power_alerts;
drop policy if exists "Anon can read active power alerts" on public.power_alerts;
drop policy if exists "Authenticated can read active or admin power alerts" on public.power_alerts;
create policy "Anon can read active power alerts"
  on public.power_alerts for select to anon
  using (is_active = true);
create policy "Authenticated can read active or admin power alerts"
  on public.power_alerts for select to authenticated
  using (is_active = true or exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Admin can insert power alerts" on public.power_alerts;
create policy "Admin can insert power alerts"
  on public.power_alerts for insert to authenticated
  with check (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Admin can update power alerts" on public.power_alerts;
create policy "Admin can update power alerts"
  on public.power_alerts for update to authenticated
  using (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))))
  with check (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Admin can delete power alerts" on public.power_alerts;
create policy "Admin can delete power alerts"
  on public.power_alerts for delete to authenticated
  using (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Public can read emergency contacts" on public.emergency_contacts;
create policy "Public can read emergency contacts"
  on public.emergency_contacts for select to anon, authenticated
  using (true);

drop policy if exists "Admin can insert emergency contacts" on public.emergency_contacts;
create policy "Admin can insert emergency contacts"
  on public.emergency_contacts for insert to authenticated
  with check (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Admin can update emergency contacts" on public.emergency_contacts;
create policy "Admin can update emergency contacts"
  on public.emergency_contacts for update to authenticated
  using (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))))
  with check (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));

drop policy if exists "Admin can delete emergency contacts" on public.emergency_contacts;
create policy "Admin can delete emergency contacts"
  on public.emergency_contacts for delete to authenticated
  using (exists (select 1 from public.admin_users a where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))));


-- 13. Phase 2 News CMS: slug, status (draft|published|scheduled), scheduled_at, updated_at
alter table public.posts add column if not exists slug text;
alter table public.posts add column if not exists status text not null default 'published';
alter table public.posts add column if not exists scheduled_at timestamptz;
alter table public.posts add column if not exists updated_at timestamptz not null default now();

alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts add constraint posts_status_check
  check (status in ('draft', 'published', 'scheduled'));

create unique index if not exists posts_slug_unique_idx
  on public.posts (slug) where slug is not null;
create index if not exists posts_public_feed_idx
  on public.posts (status, published_at desc);
create index if not exists posts_scheduled_idx
  on public.posts (status, scheduled_at) where status = 'scheduled';
create index if not exists posts_created_by_idx
  on public.posts (created_by);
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

grant select (
  id, slug, title, excerpt, summary_bullets, body, source, url, tehsil, category,
  image_url, lang, is_official, is_kathua_priority, status, scheduled_at,
  published_at, updated_at
) on public.posts to anon;

drop policy if exists "Public can read posts" on public.posts;
drop policy if exists "Anon can read published posts" on public.posts;
drop policy if exists "Authenticated can read published or admin posts" on public.posts;

create policy "Anon can read published posts"
  on public.posts for select to anon
  using (
    status = 'published'
    or (status = 'scheduled' and scheduled_at is not null and scheduled_at <= now())
  );

create policy "Authenticated can read published or admin posts"
  on public.posts for select to authenticated
  using (
    status = 'published'
    or (status = 'scheduled' and scheduled_at is not null and scheduled_at <= now())
    or exists (
      select 1 from public.admin_users a
      where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
    )
  );
