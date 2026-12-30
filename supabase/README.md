# Supabase Database Setup & Migration Order

All SQL files in this folder are **idempotent** and preserve existing data.

## Fresh Database Setup

1. Run **`supabase/schema.sql`** in the Supabase SQL Editor (creates all tables, RLS policies, explicit least-privilege grants, storage buckets, and indexes — with **both** direct anonymous `awaaz-images` uploads and direct anonymous `public.citizen_issues` inserts disabled).
2. Add your admin email(s) to `public.admin_users`:
   ```sql
   insert into public.admin_users (email)
   values ('your-admin-email@example.com')
   on conflict (email) do nothing;
   ```
3. Configure **`SUPABASE_SERVICE_ROLE_KEY`** in `.env.local` and Vercel Environment Variables (server-only — never prefix with `NEXT_PUBLIC_`).

## Existing Production Database Migration Sequence

Apply migrations in chronological order in the Supabase SQL Editor:

1. `supabase/migrations/20261227_security_phase1_hardening.sql`
2. `supabase/migrations/20261227_phase2_posts_cms.sql`
3. `supabase/migrations/20261229_awaaz_upload_lockdown.sql`
4. **`supabase/migrations/20261229_pr1_security_review_fixes.sql`**
   > **Deploy Prerequisite:** Set `SUPABASE_SERVICE_ROLE_KEY` in Vercel Production & deploy **before** running migration #4 so `POST /api/awaaz` and `POST /api/awaaz/upload` keep accepting validated citizen submissions and photos after direct anonymous DB/Storage writes are revoked.

## Manual Dashboard Security Check

- Enable **Authentication → Security → Leaked Password Protection** in the Supabase Dashboard.
- Verify **Storage → Buckets → `awaaz-images`** allows public `SELECT` reads and admin `DELETE` only — zero `INSERT`/`UPDATE`/`ALL` policies for `anon` or non-admin `authenticated`.
- Verify **`public.citizen_issues`** has zero `INSERT` grant/policy for `anon`.
