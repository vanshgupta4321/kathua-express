# Phase 2 Report — News CMS, Draft/Published/Scheduled & Dynamic News Pages

> **Project:** The Kathua Express (Next.js 16 + TypeScript + Supabase Free Plan)  
> **Date:** 2026-12-27  
> **Status:** Complete & Verified (`ALL_PHASE2_TESTS_PASSED`)

---

## Summary
- **Edit Existing Posts:** Added `PATCH /api/admin/posts`, `Edit` button in `/admin`, pre-filled form (title, slug, area, category, source, lang, body, image, status, scheduled date/time), unique slug check (`409`), and cache revalidation.
- **Draft / Published / Scheduled Workflow:** Added `draft`, `published`, `scheduled` statuses, UTC timestamp storage from local `datetime-local`, filter pills in Admin, and **Supabase Free Plan compatible** query/RLS scheduling (no paid cron needed).
- **Dynamic `/news/[slug]` Pages:** Server-rendered from Supabase (with fallback to existing static `NEWS_ARTICLES`), returning `404` for drafts, future-scheduled, and invalid slugs, with Related News, Open Graph/Twitter metadata, and canonical URLs.
- **Dynamic `/sitemap.xml`:** Lists published (and past-due scheduled) DB articles only — never drafts or future scheduled posts.
- **Article-Specific Sharing:** Created `ArticleShareBar` (WhatsApp, Facebook, Copy Link, Native Share) using the real canonical `/news/[slug]` URL across article pages, reader modal, and homepage lead story.

---

## Files Created & Modified

### Created
- `supabase/migrations/20261227_phase2_posts_cms.sql`
- `src/lib/posts.ts`
- `src/lib/server-posts.ts`
- `src/components/ArticleShareBar.tsx`
- `src/components/DbArticleReaderClient.tsx`

### Modified
- `src/app/api/admin/posts/route.ts`
- `src/app/admin/page.tsx`
- `src/app/news/[slug]/page.tsx`
- `src/app/sitemap.ts`
- `src/components/ArticleReaderClient.tsx`
- `src/components/LiveStoryReaderModal.tsx`
- `src/components/HomeFeedClient.tsx`
- `src/lib/live-feeds.ts`
- `src/lib/use-public-db.ts`
- `supabase/schema.sql`

---

## Database Migration Status
- **File:** `supabase/migrations/20261227_phase2_posts_cms.sql` — **Applied live** (backward-compatible, zero records deleted).
- **Changes:** Added `slug`, `status` (`draft | published | scheduled`), `scheduled_at`, `updated_at`, unique slug index, feed/scheduled/`created_by` indexes, updated `anon` column grants (still hides `created_by` & `fb_*`), and split `SELECT` RLS policies (`TO anon` vs `TO authenticated`).

---

## Test Results (Executed Live)
- `npx tsc --noEmit` → **`0` errors**
- `eslint` (Phase 2 files) → **`0` errors** (1 pre-existing warning: unused `fetchCleanRegionalRss` in `src/lib/live-feeds.ts:485`)
- **Live 13-Scenario E2E Suite (`http://localhost:3000` + live Supabase):**
  - Unauth `PATCH /api/admin/posts` → `401`
  - Cross-origin `PATCH` (`Origin: https://evil.example`) → `403`
  - Base64 `data:image` in `POST /api/admin/posts` → `400`
  - Create Draft → `201` (hidden from public API, `/news/[slug]` `404`, `/sitemap.xml`)
  - Publish Post → `201` (visible on `/news/[slug]` `200` + `/sitemap.xml`)
  - Duplicate Slug → `409`
  - Edit Published Post (`PATCH`) → `200` (updated title & body live on `/news/[slug]`)
  - Schedule Future Post (+1h) → `201` (hidden from public API, `/news/[slug]` `404`, `/sitemap.xml`)
  - Scheduled Time Reached (`scheduled_at <= now()`) → automatically live (`200`)
  - Homepage → `200`, Invalid slug → `404`
- **Supabase `get_advisors (security)`:** `0` new warnings (only pre-existing external Auth warning `auth_leaked_password_protection`).
- **Cleanup Verified:** `public.posts` row count = `0`; temp test script removed.

---

## Remaining Notes & Free Plan Limitations
- **Scheduled Social Posting:** Posts go live automatically on the site when `scheduled_at <= now()`, with zero paid cron. Auto-posting to **Facebook** at the exact scheduled minute still requires manual click (`Post to FB`) or a free external cron trigger.
- **Static `NEWS_ARTICLES`:** Kept as fallback on `/news/[slug]` until retired/migrated.
- **Manual Items (from Phase 1):** Enable Supabase **Leaked Password Protection**, rotate the admin password shared in chat earlier, and delete `reports/1798385833647-ee596478f0f3.png` from `awaaz-images`.
- **Not yet run:** `npm run build` (scheduled for Phase 4 after stopping `next dev`).
