# The Kathua Express — Production Readiness Audit & Security Review Report

> **Date:** December 29, 2026  
> **Branch:** `fix/kathua-express-production-readiness` (`main` untouched)  
> **PR:** https://github.com/vanshgupta4321/kathua-express/pull/1 *(OPEN — not merged)*

---

## Commits on Branch

| Commit | Scope |
| :--- | :--- |
| `52510eb` | `fix(security): lock down Awaaz uploads, add Upstash rate limiter & harden APIs` |
| `904362e` | `fix(db): revoke anon Awaaz Storage uploads, tighten RLS & add read indexes` |
| `41bc597` | `feat(reliability): add error/loading boundaries, JSON-LD SEO, a11y & unit tests` |
| `97548f0` | `docs: add production readiness audit report` |
| *(this update)* | `fix(security): address PR #1 review (db insert lockdown, strict RL, IP & upload cap)` |

---

## 1. Security Review Corrections Fixed (Pass 2)

1. **Direct Anonymous `public.citizen_issues` Inserts Removed**
   - Revoked `INSERT` on `public.citizen_issues` from `anon` and dropped `"Public can submit citizen issues"` in both `supabase/schema.sql` and new idempotent migration `supabase/migrations/20261229_pr1_security_review_fixes.sql`.
   - `POST /api/awaaz` is now the **only** public submission path: requires server-only `SUPABASE_SERVICE_ROLE_KEY` (fails closed with HTTP `503` if unset), enforces same-origin check, distributed rate limiting, honeypot, strict field caps, allowed tehsil, and `awaaz-images/reports/` URL prefix + no-`..` guard, and always forces `status = 'Reported'`, `is_approved = false`.
   - Admin moderation (`"Admin can insert/update/delete citizen issues"`, `"Anon can read approved citizen issues"`) remains intact.

2. **Rate Limiter Failure Handling & Pipeline Validation (`src/lib/security.ts`)**
   - Validates **all 3** Upstash Redis pipeline responses (`INCR`, `PEXPIRE`, `PTTL`): verifies array length `>= 3`, zero command `.error` entries, integer `count >= 1`, and finite `pttl`.
   - If `pttl === -1` (missing expiry), emits a structured warning and fires a best-effort `PEXPIRE` repair call so keys never leak permanently.
   - Never disguises memory fallback as distributed protection: returns `backend: "upstash" | "memory-unconfigured" | "memory-degraded" | "fail-closed"`, `degraded: boolean`, and `reason`.
   - Production-safe fallback: emits one structured warning when unconfigured; logs structured JSON error (no tokens, URLs, or raw IPs) on Upstash HTTP/pipeline/timeout/network failures and applies a **50% tighter per-instance emergency limit** by default — or fails closed (`503` with `Retry-After: 30`) when `RATE_LIMIT_FAIL_CLOSED=true` or `failClosedOnError: true`.
   - All rate-limited routes (`/api/awaaz`, `/api/awaaz/upload`, `/api/admin/social-publish`, `/api/live-feed?refresh`, `/api/live-jobs`) return HTTP `503` on `fail-closed` and `429` on normal limit exceeded.

3. **Client IP Spoofing Protection (`getClientIp()`)**
   - Strictly validates IPv4/IPv6 syntax (including `::ffff:` IPv4-mapped normalization).
   - Priority order: `x-vercel-forwarded-for` (rightmost valid hop) → `x-real-ip` → `x-forwarded-for` (**rightmost** valid hop, never attacker-spoofed index `0`) → `"unknown"` shared bucket.
   - Pure regex validation so `src/lib/security.ts` remains browser-compatible (zero Node-only imports).

4. **Upload Request Body Size Cap (`POST /api/awaaz/upload`)**
   - Rejects non-`multipart/form-data` requests with HTTP `415`.
   - Enforces `MAX_MULTIPART_BYTES = 2 MB + 64 KB` **before** buffering or calling `formData()` via `readRequestBodyWithLimit()` — rejects both oversized `Content-Length` headers and chunked/spoofed streams mid-read (`reader.cancel()`) with HTTP `413`.
   - Preserves `MAX_AWAAZ_IMAGE_BYTES = 2 MB`, JPEG/PNG/WEBP MIME, extension, and magic-byte sniffing.

5. **Comprehensive `storage.objects` Policy Audit**
   - `20261229_pr1_security_review_fixes.sql` runs an idempotent `DO $$` block scanning `pg_policies` on `storage.objects` and dropping **any** `INSERT`, `UPDATE`, or `ALL` policy referencing `awaaz-images`, regardless of policy name.
   - Re-asserts bucket caps (`2 MB`), allowed MIME types (`image/jpeg`, `image/png`, `image/webp`), `"Public can view awaaz images"` (`FOR SELECT`), and `"Admin can delete awaaz images"` (`FOR DELETE`, checked against `public.admin_users`).
   - Zero destructive SQL against existing data or objects.

---

## 2. Previous Audit Fixes Retained (Pass 1)

- Error/loading boundaries (`error.tsx`, `global-error.tsx`, `loading.tsx`, `news/[slug]/loading.tsx`).
- `/admin/layout.tsx` (`noindex, nofollow, nocache`), `metadataBase` + root canonical, centralized `SITE_URL`, fixed Facebook share URL to `/news/[slug]`, and XSS-safe `NewsArticle` JSON-LD.
- `LiveStoryReaderModal` ARIA dialog attributes.
- Bounded `GET /api/admin/issues` queries (`.limit(200)` / `.limit(100)`), `reports/` + no-`..` guard on Storage deletion, `crypto.randomBytes(4)` IDs.
- Removed deprecated `preferredRegion` export from `/api/live-feed/route.ts`.
- `.env.example` tracked (`!.env.example` in `.gitignore`) with variable names only.

---

## 3. Files Changed in This Update

- **Modified:** `src/lib/security.ts`, `src/app/api/awaaz/route.ts`, `src/app/api/awaaz/upload/route.ts`, `src/app/api/admin/social-publish/route.ts`, `src/app/api/live-feed/route.ts`, `src/app/api/live-jobs/route.ts`, `supabase/schema.sql`, `supabase/README.md`, `tests/production-readiness.test.mjs`, `PRODUCTION_READINESS_REPORT.md`
- **Created:** `supabase/migrations/20261229_pr1_security_review_fixes.sql`

---

## 4. Verification Results (Actually Executed Locally)

| Check | Result |
| :--- | :--- |
| `npm test` (`node --test tests/production-readiness.test.mjs`) | **10/10 PASS** (`298ms`) |
| `npx tsc --noEmit` | **0 errors** |
| `npm run lint` | **0 errors** (`1` pre-existing warning in untouched `src/lib/live-feeds.ts:485` — `fetchCleanRegionalRss`) |
| `npm run build` | **PASS — 28/28 routes** (`559ms`, 0 deprecation warnings) |

### Test Coverage Executed (`tests/production-readiness.test.mjs`)
- Open redirect blocking (`sanitizeNextPath`).
- Slug validation & generation.
- Draft / future-scheduled post visibility vs published / past-scheduled.
- IP spoofing resistance (`x-vercel-forwarded-for`, `x-real-ip`, rightmost valid `x-forwarded-for`, invalid headers → `"unknown"`).
- Local rate limiter (`degraded: true`).
- Upstash success (allowed + over-limit + `PTTL`-derived `Retry-After`) & unconfigured fallback (`memory-unconfigured`).
- Upstash failures (HTTP `500`, `PEXPIRE` pipeline command error, missing TTL `-1` repair call, `AbortError` timeout with `failClosedOnError: true`) + assertion that zero secrets/URLs leak into logs.
- Oversized `Content-Length` & chunked/spoofed stream rejection (`413` before buffering), valid PNG header, spoofed HTML-as-JPEG rejection (`400`).
- `POST /api/awaaz` & `POST /api/awaaz/upload` route handlers: cross-origin (`403`), missing `SUPABASE_SERVICE_ROLE_KEY` fail-closed (`503`), honeypot (`201`), invalid payload (`400`), non-multipart (`415`), oversized upload (`413`).
- Static policy audit confirming `supabase/schema.sql` and `20261229_pr1_security_review_fixes.sql` revoke direct anon `citizen_issues` `INSERT` and drop any `awaaz-images` upload policy while keeping public `SELECT` and admin policies.

---

## 5. Honest Disclosure: Local vs Live Verification

| Area | Status |
| :--- | :--- |
| Unit tests, route handler guards, static SQL checks, `tsc`, `eslint`, `next build` | **Verified locally** |
| Live Postgres RLS enforcement (`20261229_pr1_security_review_fixes.sql` denying real anon `INSERT` into `citizen_issues` and `awaaz-images`, allowing real admin `INSERT`) | **NOT verified live** — migration not yet applied to production Supabase |
| Live `POST /api/awaaz` & `POST /api/awaaz/upload` round-trip with real `SUPABASE_SERVICE_ROLE_KEY` | **NOT verified live** — key not yet set in `.env.local` / Vercel |
| Live Upstash Redis rate limiting | **NOT verified live** — `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` not yet set |
| Authenticated Admin CMS browser click-through & multi-viewport screenshots | **NOT verified live** |

---

## 6. Remaining Risks & Required Manual Actions (Before Merging to `main`)

1. **REQUIRED before deploy/migration:** Add **`SUPABASE_SERVICE_ROLE_KEY`** to `.env.local` and Vercel Production Environment Variables (server-only — never prefix with `NEXT_PUBLIC_`). Without it, both `POST /api/awaaz` and `POST /api/awaaz/upload` safely return HTTP `503`.
2. Deploy PR #1 branch after adding `SUPABASE_SERVICE_ROLE_KEY` and test a live Awaaz text + image submission and admin approval/deletion.
3. Run migrations in order in Supabase SQL Editor (see `supabase/README.md`): especially **`20261229_pr1_security_review_fixes.sql`**, then verify with the anon key that direct `INSERT` to `public.citizen_issues` and `storage.objects` (`awaaz-images`) both return permission/RLS errors.
4. Configure **`UPSTASH_REDIS_REST_URL`** and **`UPSTASH_REDIS_REST_TOKEN`** in Vercel Production for true multi-instance distributed rate limiting (and optionally `RATE_LIMIT_FAIL_CLOSED=true` if you prefer `503` over emergency per-instance fallback during Redis outages).
5. Enable **Leaked Password Protection** in Supabase Dashboard → Authentication → Security.
6. Set **`NEXT_PUBLIC_SITE_URL`** (`https://kathua-express.vercel.app`) on Vercel, remove unused `SOCIAL_WEBHOOK_URL` from `.env.local`, and rotate the temporary Gemini API key shared earlier in chat.
7. **Remaining minor risk:** Admin login (`/admin/login`) submits directly to Supabase Auth in the browser (protected by Supabase Auth rate limits rather than our custom route limiter), and `src/lib/live-feeds.ts:485` has 1 pre-existing unused-function ESLint warning.
