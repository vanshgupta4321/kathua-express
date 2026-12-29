# The Kathua Express — Complete End-to-End Audit Report

> **Audit Date:** 2026-12-27  
> **Scope:** Read-only QA, Full-Stack, Security, Performance, SEO & Code Quality Audit  
> **Status:** No code or database records were modified during the audit. No secret values are included.

---

## Quick Scoreboard

| Category | Status | Key Note |
|---|---|---|
| TypeScript (`npx tsc --noEmit`) | PASS | `0` errors |
| ESLint (`npm run lint`) | PASS | `0` errors, `1` warning |
| Routes (15 tested) | PASS | All valid routes `200`, `/admin` → `307`, invalid → `404` |
| Unauth API Guards | PASS | All 10 tested protected endpoints returned `401` |
| Public Input Validation | PASS | `/api/awaaz` rejects empty/bad JSON/oversized title (`400`) & catches honeypot (`201`) |
| Security (Overall) | NEEDS FIX | Open redirect (`CRIT-01`), unthrottled anonymous upload (`CRIT-02`), missing CSP (`HIGH-04`) |
| News CMS & Google News SEO | NEEDS FIX | No edit post, no draft/scheduled status, no dynamic `/news/[slug]`, no JSON-LD/canonical |
| Performance & DB | NEEDS FIX | Cold `/api/live-feed` `5,175 ms`, 22 RLS `initplan` warnings, 15 raw `<img>`, 1.3 MB unused images |
| Automated Tests | MISSING | `0` test files, no `test` script in `package.json` |

---

## Tested vs Not Tested (Honest Disclosure)

### Executed Live
- 15 route HTTP status checks (`/`, `/utility`, `/awaaz`, `/jobs`, `/podcast`, `/saved`, `/about`, `/privacy`, `/admin/login`, `/admin`, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, unknown `/news/[slug]`, `/nonexistent-page-404`).
- 16 API calls (validation, honeypot, unauth `401` checks, latency).
- HTTP security headers inspection (`HEAD /`).
- `/robots.txt` and `/sitemap.xml` content inspection.
- `npx tsc --noEmit` & `npm run lint`.
- Static scans (unused images, unused files/exports, XSS sinks, console logs, raw `<img>`, error boundaries, rate limiting, JSON-LD/canonical).
- Supabase schema, Storage buckets, Storage/table RLS policies, `get_advisors` (`security` + `performance`).

### Could NOT Be Tested Live
- **Multi-viewport browser screenshots (`320`, `375`, `425`, `768`, `1024`, `1366`, `1920px`):** `webview_browser` was unavailable post-restart (`conversation is not open in any Hub window`).
- **Authenticated Admin CRUD flows (login, create/edit/delete post, upload image, social publish, logout, session expiry):** No admin credentials provided.
- **`npm run build`:** Skipped to avoid `.next` lock collision while `next dev` was running.
- **Automated unit/E2E tests:** None exist in the repository.

---

## Complete Issue Tracker

### Critical Issues (Fix Immediately)

- [ ] **`CRIT-01` — Open Redirect in Auth Callback**
  - **File:** `src/app/auth/callback/route.ts:33-34`
  - **Repro:** Open `/auth/callback?code=<valid_code>&next=//evil.example` after auth.
  - **Expected:** Block protocol-relative URLs and redirect to `/admin`.
  - **Actual:** `next.startsWith("/")` returns `true` for `//evil.example` (unlike `src/app/admin/login/page.tsx:40` which checks `!nextParam.startsWith("//")`).
  - **Fix:** Validate `next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")`.

- [ ] **`CRIT-02` — Unrestricted Anonymous Storage Uploads & Missing Rate Limiting**
  - **Files:** `supabase/schema.sql:327-331`, `src/app/api/awaaz/route.ts:8-94`
  - **Repro:** Send repeated uploads to `awaaz-images` bucket using the public anon key, or flood `POST /api/awaaz`.
  - **Expected:** Rate limiting, bot protection (Turnstile / Vercel BotID / Firewall), and server-controlled signed uploads.
  - **Actual:** Zero rate limiting exists anywhere in the repo (`0` hits for `rateLimit` / `429`); anyone with the anon key can upload unlimited 2 MB files directly to `awaaz-images`.
  - **Fix:** Proxy uploads via rate-limited API route + signed URLs, add Turnstile/BotID, and clean up orphaned images.

---

### High Priority Issues

- [ ] **`HIGH-01` — Cannot Edit Published Posts in Admin Panel**
  - **Files:** `src/app/api/admin/posts/route.ts:41,120,273` (`GET`/`POST`/`DELETE` only), `src/app/admin/page.tsx`
  - **Expected:** Edit button opening composer with existing post data + `PATCH /api/admin/posts`.
  - **Actual:** No `PATCH` handler or Edit UI exists — only delete and re-create.

- [ ] **`HIGH-02` — Published Supabase Posts Have No Indexable URLs (Modal-Only)**
  - **Files:** `src/app/news/[slug]/page.tsx:7-38`, `src/components/HomeFeedClient.tsx:491,569-571,671`, `src/app/sitemap.ts:5-13`
  - **Expected:** Real SSR/ISR `/news/[slug]` pages for DB posts, included in `/sitemap.xml`, and shared with exact URL on WhatsApp.
  - **Actual:** `/news/[slug]` only renders hardcoded `NEWS_ARTICLES`; DB posts open only in `LiveStoryReaderModal`, and the lead story's WhatsApp share button sends only text with **no article URL**.

- [ ] **`HIGH-03` — Split-Brain Admin Authorization (`ADMIN_EMAILS` vs `public.admin_users`)**
  - **Files:** `src/lib/supabase/config.ts:8-21`, `src/proxy.ts:56`, `src/lib/supabase/auth.ts:36`, `supabase/schema.sql:5-12`
  - **Expected:** Single source of truth for admin access.
  - **Actual:** App middleware/APIs check env var `ADMIN_EMAILS`, while Postgres RLS checks `public.admin_users`. If they drift, access breaks inconsistently.
  - **Fix:** Query `public.admin_users` as the single source of truth.

- [ ] **`HIGH-04` — Missing Content-Security-Policy (CSP) & Exposed `X-Powered-By`**
  - **File:** `next.config.ts:18-37` (verified on `HEAD /`)
  - **Actual:** `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` are present, but **no CSP header** and `X-Powered-By: Next.js` is exposed.
  - **Fix:** Add scoped CSP header and set `poweredByHeader: false`.

- [ ] **`HIGH-05` — No Draft / Scheduled Article Status**
  - **File:** `supabase/schema.sql:15-35`
  - **Actual:** `public.posts` lacks `status` (`draft | published | scheduled`) and `scheduled_at`. `"Live Wire Drafts"` only lists RSS items.
  - **Fix:** Add `status` + `scheduled_at` columns and filter public queries accordingly.

- [ ] **`HIGH-06` — Supabase Auth Leaked Password Protection Disabled**
  - **Source:** Supabase `get_advisors` (`security`)
  - **Fix:** Enable in Supabase Dashboard → Authentication → Security ([docs](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)).

- [ ] **`HIGH-07` — Missing React Error Boundaries & Loading UI**
  - **Directory:** `src/app/` (`0` `error.tsx`, `global-error.tsx`, or `loading.tsx` files)
  - **Actual:** Uncaught render errors show generic Next.js fallback.
  - **Fix:** Add branded `src/app/error.tsx`, `src/app/global-error.tsx`, and route `loading.tsx` files.

---

### Medium Priority Issues

- [ ] **`MED-01` — Mismatched Social Env Var (`SOCIAL_WEBHOOK_URL` unused)**
  - **File:** `src/app/api/admin/social-publish/route.ts:132-135`
  - **Actual:** `.env.local` has `SOCIAL_WEBHOOK_URL` (`0` usages in `src/`), while API requires `META_PAGE_ID` & `META_PAGE_ACCESS_TOKEN` (returns `503`).

- [ ] **`MED-02` — No Explicit `Origin` Check on Mutating Admin APIs**
  - **Files:** `src/app/api/admin/*.ts`
  - **Fix:** Validate `Origin` header matches site origin on `POST`/`PATCH`/`DELETE` for defense-in-depth beyond SameSite cookies.

- [ ] **`MED-03` — Base64 Data-URI Images Allowed in `posts.image_url` (up to 2 MB)**
  - **File:** `src/app/api/admin/posts/route.ts:31,37`
  - **Impact:** Can bloat Postgres rows and API responses massively (60 posts × 2 MB = 120 MB).
  - **Fix:** Reject `data:image/...` and allowlist only Supabase `post-images` URLs / safe HTTP URLs.

- [ ] **`MED-04` — Supabase Performance Advisor Warnings (24 total)**
  - **Details:**
    - `22` × `auth_rls_initplan` warnings across `posts`, `admin_users`, `utilities`, `citizen_issues`, `fact_checks`, `power_alerts`, `emergency_contacts`.
    - `1` × `multiple_permissive_policies` on `citizen_issues` (`authenticated` `INSERT` matches both `"Admin can insert citizen issues"` and `"Public can submit citizen issues"` — scope public insert `TO anon` or refine check).
    - `1` × `unindexed_foreign_keys` on `public.posts(created_by)` (`posts_created_by_fkey`).
  - **Fix:** Add index on `posts(created_by)`, remove duplicate permissive role overlap, and optimize RLS `initplan` expressions.

- [ ] **`MED-05` — Duplicate Post ID Returns `500` Instead of `409 Conflict`**
  - **File:** `src/app/api/admin/posts/route.ts:202-228`
  - **Fix:** Handle Postgres `23505` unique violation with HTTP `409`.

- [ ] **`MED-06` — Slow Cold `GET /api/live-feed` (`5,175 ms`)**
  - **Files:** `src/app/api/live-feed/route.ts:26`, `src/lib/live-feeds.ts`
  - **Fix:** Tighter per-feed timeouts, background cache warming, or Vercel Schedules.

- [ ] **`MED-07` — Hardcoded Site URL Across 4 Files**
  - **Files:** `src/app/robots.ts:10`, `src/app/sitemap.ts:3`, `src/app/podcast/page.tsx:6`, `src/app/api/admin/social-publish/route.ts:204`
  - **Fix:** Centralize in a single `SITE_URL` helper reading `NEXT_PUBLIC_SITE_URL`.

- [ ] **`MED-08` — Zero Automated Tests**
  - **File:** `package.json` (no `test` script; `0` `*.test.*` / `*.spec.*` files)
  - **Fix:** Add Vitest (API validation/auth) + Playwright smoke suite across viewports (`320`–`1920px`).

- [ ] **`MED-09` — Monolithic `src/app/admin/page.tsx` (~2,150 lines) & Missing `noindex`**
  - **File:** `src/app/admin/page.tsx`
  - **Fix:** Split sections into modular components (like `AdminSiteDataTabs.tsx`) and add `robots: { index: false, follow: false }`.

- [ ] **`MED-10` — 15 Raw `<img>` Tags Bypassing `next/image`**
  - **Files:** `src/app/admin/page.tsx` (6), `src/app/awaaz/page.tsx` (3), `src/components/HomeFeedClient.tsx` (3), `src/app/saved/page.tsx` (1), `src/components/LiveStoryReaderModal.tsx` (1), plus HTML regex in `src/lib/live-feeds.ts:168`.
  - **Fix:** Use `next/image` with `remotePatterns` or explicit dimensions + `decoding="async"` for third-party hosts.

- [ ] **`MED-11` — Missing Route-Level SEO Metadata on Client Subpages**
  - **Files:** `src/app/utility/page.tsx`, `src/app/awaaz/page.tsx`, `src/app/jobs/page.tsx`, `src/app/saved/page.tsx`, `src/app/about/page.tsx`, `src/app/privacy/page.tsx`
  - **Actual:** `"use client"` pages inherit root title/description only.
  - **Fix:** Wrap each in a small Server `page.tsx` exporting unique `metadata`.

- [ ] **`MED-12` — Missing `metadataBase`, Canonical URLs & `NewsArticle` JSON-LD**
  - **Files:** `src/app/layout.tsx:27-47`, `src/app/news/[slug]/page.tsx`, `src/app/sitemap.ts`
  - **Actual:** Zero `application/ld+json` (`NewsArticle` / `Organization`), zero `alternates.canonical`, no `news-sitemap.xml`, no `article:published_time`.

---

### Low Priority & Code Quality Issues

- [ ] **`LOW-01` — Unused ESLint Warning:** `fetchCleanRegionalRss` (`src/lib/live-feeds.ts:481`).
- [ ] **`LOW-02` — Unused Export:** `getLocalizedJobs` (`src/lib/localized-data.ts:224`, `0` callers).
- [ ] **`LOW-03` — Unused Static Images (~1.3 MB):**
  - `public/images/kathua-express-logo-clean.png` (`520.1 KB`)
  - `public/images/merry-christmas-kathua-express.jpg` (`677 KB`)
  - `public/images/kathua-express-logo.jpg` (`108.6 KB`)
- [ ] **`LOW-04` — Oversized Brand Assets:** `rj-rajesh-podcast-poster.jpg` (`609.1 KB`), `kathua-express-logo-cutout.png` (`568.5 KB`) — convert/compress to WebP/AVIF.
- [ ] **`LOW-05` — Improper `<h1>` on Homepage:** `src/components/HomeFeedClient.tsx:240` puts `<h1>` on the tiny `"KATHUA RIGHT NOW"` label instead of the main page/brand heading.
- [ ] **`LOW-06` — Modal Accessibility Gaps:** `LiveStoryReaderModal.tsx:121` and `AppShell.tsx` sheets lack `role="dialog"`, `aria-modal="true"`, and focus trapping.
- [ ] **`LOW-07` — Missing Duplicate-Click Guard on List Buttons:** `src/components/AdminSiteDataTabs.tsx` Hide/Show and Delete buttons don't disable while a request is in flight.
- [ ] **`LOW-08` — Responsive Spot-Checks Needed Live:**
  - Verify `PodcastPromoCard` at `320px` width (text column `~144px` next to `114px` poster).
  - Check floating `Back to top` button (`src/components/AppShell.tsx:800`) overlapping footer links at bottom scroll.

---

## Live API Latency Snapshot

| Endpoint | Status | Time | Notes |
|---|---|---|---|
| `GET /api/admin/utilities` | `200` | fast | 4 rows (`configured: true`) |
| `GET /api/admin/site-data` | `200` | fast | `fc: 2`, `pa: 2`, `ec: 6` |
| `GET /api/admin/posts` | `200` | fast | `0` rows |
| `GET /api/admin/issues` | `200` | fast | `0` rows (previously fixed RLS split) |
| `GET /api/live-jobs` | `200` | `206 ms` | Healthy |
| `GET /api/live-feed` | `200` | `5,175 ms` | Slow cold fetch (`MED-06`) |
| `POST /api/awaaz` (empty / bad JSON / >200 title) | `400` | `37–714 ms` | Proper validation |
| `POST /api/awaaz` (honeypot) | `201` | `89 ms` | Silently dropped |
| All 10 unauth `/api/admin/*` calls | `401` | `42–786 ms` | Properly blocked |

---

## Prioritized Fix Plan

1. **Phase 1 — Security & Abuse Hardening:** `CRIT-01`, `CRIT-02`, `MED-03`, `HIGH-04`, `HIGH-06`, `HIGH-03`, `MED-02`.
2. **Phase 2 — News CMS & Google News SEO:** `HIGH-01`, `HIGH-05`, `HIGH-02`, `MED-12`, `MED-11`, `LOW-05`, `MED-05`.
3. **Phase 3 — Reliability, DB & Performance:** `HIGH-07`, `MED-04`, `MED-06`, `MED-10`, `MED-01`, `MED-07`, `MED-09`, `LOW-01`..`LOW-04`, `LOW-06`..`LOW-08`.
4. **Phase 4 — Automated QA & Production Build:** `MED-08` (Vitest + Playwright across `320`–`1920px`), then full `npm run build` check.
