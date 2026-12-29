# The Kathua Express — Production Readiness Audit & Fix Report

> **Date:** December 29, 2026  
> **Branch:** `fix/kathua-express-production-readiness` (`main` untouched)  
> **PR Link:** https://github.com/vanshgupta4321/kathua-express/pull/new/fix/kathua-express-production-readiness

---

## Commits Pushed

| Commit | Scope |
| :--- | :--- |
| `52510eb` | `fix(security): lock down Awaaz uploads, add Upstash rate limiter & harden APIs` |
| `904362e` | `fix(db): revoke anon Awaaz Storage uploads, tighten RLS & add read indexes` |
| `41bc597` | `feat(reliability): add error/loading boundaries, JSON-LD SEO, a11y & unit tests` |

---

## 1. Issues Discovered

1. Direct anonymous `INSERT` policy remained active on Supabase Storage bucket `awaaz-images`.
2. `POST /api/awaaz/upload` silently fell back to the anon client when `SUPABASE_SERVICE_ROLE_KEY` was unset.
3. Rate limiting was in-memory only (not shared across Vercel instances); `/api/admin/social-publish`, `/api/live-feed?refresh`, and `/api/live-jobs` had no rate limiting.
4. `public.citizen_issues` had overlapping permissive `INSERT` policies (`TO anon, authenticated` alongside admin insert policy).
5. Unbounded `GET` queries on `/api/admin/issues` (missing `.limit()`).
6. Missing `reports/` prefix and `..` path traversal guard in `DELETE /api/admin/issues` before Storage removal.
7. Weak randomness (`Math.random()`) used for Awaaz report IDs.
8. Missing Next.js error and loading boundaries (`error.tsx`, `global-error.tsx`, `loading.tsx`, `news/[slug]/loading.tsx`).
9. Missing `metadataBase`/root canonical in `layout.tsx`, missing `noindex` layout for `/admin`, missing `NewsArticle` JSON-LD on `/news/[slug]`, and hardcoded site URLs across 4 files (`admin/page.tsx` shared `/` on Facebook instead of `/news/[slug]`).
10. Missing dialog ARIA attributes (`role="dialog"`, `aria-modal="true"`, `aria-label`) on `LiveStoryReaderModal`.
11. Zero automated tests in the repository.
12. Deprecated `preferredRegion` route export in `/api/live-feed/route.ts` (already configured in `vercel.json`).
13. `.env.example` was ignored by `.gitignore` (`!.env.example` missing) and migration order was undocumented.

---

## 2. Issues Fixed

- **`POST /api/awaaz/upload`:** Now strictly requires `SUPABASE_SERVICE_ROLE_KEY` and fails closed with HTTP `503` if unset. Keeps MIME, extension, magic-byte sniffing, 2 MB limit, origin check, and rate limits.
- **Database & RLS:** Created idempotent migration `supabase/migrations/20261229_awaaz_upload_lockdown.sql` removing `"Public can upload awaaz images"`, preserving public read + admin delete, scoping `"Public can submit citizen issues"` to `TO anon`, and adding read/sort indexes (`citizen_issues`, `utilities`, `fact_checks`, `power_alerts`, `emergency_contacts`). Synced `supabase/schema.sql` and added `supabase/README.md`.
- **Rate Limiting:** Added zero-dependency Upstash Redis REST pipeline rate limiter (`checkDistributedRateLimit()` in `src/lib/security.ts`) with documented in-memory fallback reporting `backend: "upstash" | "memory"`. Applied across `/api/awaaz/upload`, `/api/awaaz`, `/api/admin/social-publish`, `/api/live-feed?refresh`, and `/api/live-jobs`.
- **API Hardening:** Added `.limit(200)` / `.limit(100)` to `/api/admin/issues` `GET`, guarded Storage delete path (`reports/` prefix + no `..`), replaced `Math.random()` with `crypto.randomBytes(4)`.
- **Boundaries, SEO & A11y:** Added `error.tsx`, `global-error.tsx`, `loading.tsx`, `news/[slug]/loading.tsx`, `admin/layout.tsx` (`noindex`), `metadataBase` + canonical, centralized `SITE_URL`, fixed FB share URL to `/news/[slug]`, added XSS-safe `NewsArticle` JSON-LD (`<` escaped to `\u003c`), and added ARIA dialog attributes to `LiveStoryReaderModal.tsx`.
- **Build Hygiene & Tests:** Removed deprecated `preferredRegion` export; added `node:test` unit suite (`tests/production-readiness.test.mjs`) and `"test"` script in `package.json`; updated `.env.example` (names only) and added `!.env.example` in `.gitignore`.

---

## 3. Files Modified & Created

- **Security & APIs:** `src/lib/security.ts`, `src/app/api/awaaz/upload/route.ts`, `src/app/api/awaaz/route.ts`, `src/app/api/admin/issues/route.ts`, `src/app/api/admin/social-publish/route.ts`, `src/app/api/live-feed/route.ts`, `src/app/api/live-jobs/route.ts`
- **Database & Docs:** `supabase/migrations/20261229_awaaz_upload_lockdown.sql` *(new)*, `supabase/schema.sql`, `supabase/README.md` *(new)*, `.env.example`, `.gitignore`
- **Frontend, Boundaries, SEO & A11y:** `src/app/error.tsx` *(new)*, `src/app/global-error.tsx` *(new)*, `src/app/loading.tsx` *(new)*, `src/app/news/[slug]/loading.tsx` *(new)*, `src/app/admin/layout.tsx` *(new)*, `src/app/layout.tsx`, `src/app/news/[slug]/page.tsx`, `src/app/robots.ts`, `src/app/podcast/page.tsx`, `src/app/admin/page.tsx`, `src/components/LiveStoryReaderModal.tsx`
- **Tests:** `tests/production-readiness.test.mjs` *(new)*, `package.json`

---

## 4. Verification Results

| Check | Result |
| :--- | :--- |
| `npm test` (`node --test tests/production-readiness.test.mjs`) | **5/5 PASS** |
| `npx tsc --noEmit` | **0 errors** |
| `npx eslint` (modified/created files) | **0 errors** |
| `npm run build` | **PASS — 28/28 routes** (`527ms`, 0 deprecation warnings) |

### Not Verified Live (Disclosed Honestly)
- Live Supabase execution of `20261229_awaaz_upload_lockdown.sql` and live `/api/awaaz/upload` round-trip (`SUPABASE_SERVICE_ROLE_KEY` not yet configured in `.env.local` / Vercel).
- Live Upstash Redis rate limiting (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` not yet configured — currently using memory fallback).
- Authenticated Admin CMS browser click-through and multi-viewport screenshots.

---

## 5. Environment Variables to Configure

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `SUPABASE_SERVICE_ROLE_KEY` | **REQUIRED before deploy/migration** | Server-only key for `POST /api/awaaz/upload` (never use `NEXT_PUBLIC_`) |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical URL (`https://kathua-express.vercel.app`) |
| `UPSTASH_REDIS_REST_URL` | Recommended | Enables distributed rate limiting across Vercel instances |
| `UPSTASH_REDIS_REST_TOKEN` | Recommended | Auth token for Upstash Redis REST API |
| `META_PAGE_ID` / `META_PAGE_ACCESS_TOKEN` / `META_GRAPH_VERSION` | Optional | Direct Facebook Page auto-publish |

*(Unused `SOCIAL_WEBHOOK_URL` in `.env.local` can be removed.)*

---

## 6. Manual Actions Before Merging to `main`

1. Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` and Vercel Production Environment Variables.
2. Deploy/merge `fix/kathua-express-production-readiness` and test a valid `<2 MB` upload and an invalid/spoofed upload against `POST /api/awaaz/upload`.
3. Run `supabase/migrations/20261229_awaaz_upload_lockdown.sql` in the Supabase SQL Editor.
4. Enable **Leaked Password Protection** in Supabase Dashboard → Authentication → Security.
5. Configure **Upstash Redis** env vars if you want true multi-instance rate limiting.
6. Rotate/revoke the temporary Gemini API key shared earlier in chat.

---

## 7. Production Readiness Verdict

**Ready for PR & deployment once `SUPABASE_SERVICE_ROLE_KEY` is added in Vercel.** Do not deploy this branch before setting that key, as `POST /api/awaaz/upload` intentionally fails closed with HTTP `503` without it.
