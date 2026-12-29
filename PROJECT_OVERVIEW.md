# The Kathua Express — Technical Overview & Project Handover

> Hyperlocal digital news, civic utility, and citizen-reporting platform for District Kathua, Jammu & Kashmir.  
> **Prepared:** December 29, 2026  
> **Production URL:** https://kathua-express.vercel.app

---

## 1. Executive Summary

**The Kathua Express** is a full-stack, bilingual (English & Hindi) Next.js web application built to deliver fast, verified hyperlocal news across Kathua's tehsils (Kathua City, Hiranagar, Billawar, Basohli, Bani). The platform combines live aggregated feeds, an authenticated Admin CMS, moderated citizen reporting (*Awaaz Kathua*), civic utility tracking (weather, NH-44, power, water), a podcast guest funnel (*RJ Rajesh Podcast*), and a cinema-grade broadcast intro studio with direct video export.

| Item | Details |
| :--- | :--- |
| **Live Production URL** | https://kathua-express.vercel.app |
| **Intro Studio URL** | https://kathua-express.vercel.app/intro |
| **Podcast Funnel URL** | https://kathua-express.vercel.app/podcast |
| **Latest Verified Deploy** | `dpl_HpfEXsF19uZxwwL8aTHWR2RVCSPU` (`READY`, aliased) |
| **Hosting & Region** | Vercel — Mumbai (`bom1`) via `vercel.json` |
| **Build Status** | `npm run build` passing (`28/28` routes) |

---

## 2. Tech Stack & Key Framework Configuration

- **Framework:** Next.js `16.5.0` (App Router, Turbopack)
- **UI Library:** React `19.3.1`
- **Styling:** Tailwind CSS `v4` (`@tailwindcss/turbopack`), `Plus Jakarta Sans` + `Noto Sans Devanagari` + `Source Serif 4`
- **Motion & Icons:** `motion` `^15.0.2`, `lucide-react` `^1.87.0`
- **Backend / Database / Auth / Storage:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **Media / Audio:** HTML5 Canvas 2D (60fps renderer + `MediaRecorder` export), Web Audio API mastering chain, `gemini-3.8-flash-tts` pre-generated 24 kHz studio WAV voiceovers

### Important Next.js 16 Flags (`next.config.ts`)
- `cacheComponents: true`
- `partialPrefetching: true`
- `reactCompiler: true`
- `poweredByHeader: false`
- Auth guard uses **`src/proxy.ts`** (Next.js 16 convention, replacing `middleware.ts`) protecting `/admin/:path*`.

---

## 3. High-Level Architecture

```mermaid
flowchart TD
    U["Public Users (Web / Mobile)"] --> P["Next.js 16 App Router (Vercel bom1)"]
    A["Admins (/admin)"] --> PX["src/proxy.ts (Auth Guard)"]
    PX --> P
    P --> SSR["Pages: /, /news/[slug], /utility, /awaaz, /jobs, /podcast, /intro"]
    P --> API["API Routes: /api/live-feed, /api/live-jobs, /api/awaaz/*, /api/admin/*"]
    API --> SB["Supabase Postgres (RLS + admin_users)"]
    API --> ST["Supabase Storage (post-images, awaaz-images)"]
    API --> META["Meta Graph API (Facebook Auto-Publish)"]
```

---

## 4. Routes & Core Modules

### Public Pages
| Route | Purpose | Key Files |
| :--- | :--- | :--- |
| `/` | Main hyperlocal feed, live utility strip, tehsil/category filters, fact-checks, power alerts, TTS read-aloud, splash intro gate | `src/app/page.tsx`, `src/components/HomeFeedClient.tsx`, `src/components/IntroSplashGate.tsx` |
| `/news/[slug]` | SEO-friendly dynamic article reader for Supabase DB posts + static articles, OpenGraph/Twitter meta, share bar | `src/app/news/[slug]/page.tsx`, `src/components/DbArticleReaderClient.tsx` |
| `/intro` | Broadcast Intro Studio with `16:9 TV` / `9:16 Reel` toggle, Hindi/English/Music-Only audio modes, scene scrubber, fullscreen, and 60fps video export | `src/app/intro/page.tsx`, `src/components/BroadcastIntro.tsx`, `src/lib/intro-audio.ts` |
| `/podcast` | **RJ Rajesh Podcast** guest promo & direct WhatsApp redirect with rich OG/Twitter card previews | `src/app/podcast/page.tsx`, `src/components/PodcastDirectRedirect.tsx`, `src/components/PodcastPromoCard.tsx` |
| `/utility`, `/awaaz`, `/jobs`, `/saved`, `/about`, `/privacy` | Civic status, citizen issue submission, job listings, bookmarks, policies | `src/app/*/page.tsx` |

### Admin & API Endpoints
- **Admin Dashboard:** `/admin`, `/admin/login` (`src/components/AdminSiteDataTabs.tsx`) — manage posts (`draft | published | scheduled`), Awaaz moderation, utilities, fact checks, power alerts, emergency contacts, and Facebook auto-publishing.
- **Public APIs:** `/api/live-feed`, `/api/live-jobs`, `/api/awaaz`, `/api/awaaz/upload`
- **Protected Admin APIs:** `/api/admin/posts`, `/api/admin/issues`, `/api/admin/utilities`, `/api/admin/site-data`, `/api/admin/social-publish`

---

## 5. Broadcast Intro & Studio Audio Upgrade (Recent Release)

Replaced the earlier illustrated intro and low-bitrate MP3 TTS clips with a broadcast-network-grade opening ident:

1. **Act 1 (`0.00–1.85s`) — Satellite Signal Globe:** 3D-projected rotating wireframe meridian globe locking onto Kathua (`32.38° N, 75.52° E`) with radar pings and telemetry audio cues.
2. **Act 2 (`1.72–4.00s`) — Landmark Feature:** Real Atal Setu sunset photograph (`public/images/kathua-basohli-atal-setu.jpg`) with Ken Burns zoom, moody cinema color grading, and masked headline (*"कठुआ की आवाज़"* / *"VOICE OF KATHUA"*).
3. **Act 3 (`3.86–5.92s`) — Real District Montage:** Beat-synced triptych using real Billawar, Bani, and Hiranagar photos — angled slanted columns on `16:9` desktop, stacked horizontal strips on `9:16` mobile.
4. **Act 4 (`5.84–9.20s`) — Flagship Logo Lockup:** Horizontal shutter reveal into a pearl-platinum studio backdrop showcasing the transparent `kathua-express-logo-clean.png` with pixel-masked liquid specular sheen and district strip.

### Responsiveness & Audio UX Fixes
- **Adaptive Aspect Ratio:** Auto-switches between `16:9` (desktop/laptop/landscape phone) and `9:16` (mobile/portrait tablet) on resize/orientation change.
- **Overflow Protection:** `maxWidth` constraints on display typography, iOS safe-area bottom inset (`env(safe-area-inset-bottom)`) for splash controls, and matching outer background (`#cbd5e1` / `#030407`) for ultrawide and tall phones.
- **Autoplay Compliance:** Attempts unmuted autoplay on mount in both splash and studio modes; if the browser suspends `AudioContext`, displays a pulsing **Tap for Sound** / **Sound On** prompt and unlocks audio on the very first click/tap without pausing or requiring double-clicks.
- **Studio Voiceover Files (`public/audio/`):** 6 peak-normalized (`-1.5 dBFS`), silence-trimmed 24 kHz WAV clips generated via `gemini-3.8-flash-tts`:
  - Hindi (`hi-in-storyteller-1`): `vo-hi-1.wav` (`1.91s`), `vo-hi-2.wav` (`2.28s`), `vo-hi-3.wav` (`1.96s`)
  - English (`en-in-podcaster-1`): `vo-en-1.wav` (`1.66s`), `vo-en-2.wav` (`1.87s`), `vo-en-3.wav` (`2.00s`)
  - Pronunciation and tone were manually auditioned and verified (e.g., regenerating `vo-hi-1.wav` to fix a misread word and match `vo-hi-3.wav`'s broadcast delivery).

---

## 6. Database & Storage Schema (Supabase)

Defined idempotently in `supabase/schema.sql` with Row Level Security (RLS) enabled on every exposed table:

| Table / Bucket | Purpose | Access Policy Summary |
| :--- | :--- | :--- |
| `admin_users` | Single source of truth for authorized admin emails | Authenticated user can read own email only; writes via SQL Editor/service |
| `posts` | News CMS (`slug`, `status`, `scheduled_at`, EN/HI, FB publish status) | Public (`anon`) reads only `published` or due `scheduled` posts; `created_by` hidden via column-level grants |
| `utilities` | NH-44, weather, power, water updates (EN/HI) | Public read; admin write |
| `citizen_issues` | Awaaz Kathua submissions | Public can insert (`status = 'Reported'`, `is_approved = false`) and read only approved items; admin moderates |
| `fact_checks` | Rumour buster / verification cards | Public reads active only; admin write |
| `power_alerts` | Feeder outage notices | Public reads active only; admin write |
| `emergency_contacts` | 24×7 helpline directory | Public read; admin write |
| `post-images` (bucket) | Official post photos (5 MB max, JPG/PNG/WEBP) | Public read; admin upload/update/delete |
| `awaaz-images` (bucket) | Moderated citizen report photos (2 MB max, JPG/PNG/WEBP) | Public read + insert under `reports/*`; admin delete |

---

## 7. Security Controls

- **Fail-Closed Admin Authorization (`src/lib/supabase/config.ts`, `src/proxy.ts`):** Checks `public.admin_users` first; falls back to `ADMIN_EMAILS` only on missing-table error (`42P01`). Any error denies access.
- **CSRF / Same-Origin Guard (`src/lib/security.ts`):** `validateSameOrigin()` blocks cross-site state-changing requests.
- **Safe Redirect Validation:** `sanitizeNextPath()` prevents open redirects on admin login.
- **Upload Hardening:** Validates size, MIME type, extension, **and file magic bytes** (`JPEG`, `PNG`, `WEBP`).
- **HTTP Security Headers (`next.config.ts`):** Strict `Content-Security-Policy`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **Known Limitation:** `checkRateLimit()` is currently in-memory (effective for single-instance/local testing). Pair with **Vercel Firewall** or **Upstash Redis** for global multi-instance limits.

---

## 8. Environment Variables Reference

Configure in `.env.local` (local) and Vercel Project Settings (production). Never prefix server secrets with `NEXT_PUBLIC_`:

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anonymous public key |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical URL for OG metadata and origin validation |
| `ADMIN_EMAILS` | Server | Fallback comma-separated admin email allowlist |
| `META_PAGE_ID` | Server-only | Facebook Page numeric ID for auto-publishing |
| `META_PAGE_ACCESS_TOKEN` | Server-only | Never-expiring System User token |
| `META_GRAPH_VERSION` | Server-only | Optional Graph API version (defaults to `v25.0`) |

---

## 9. Fixes & Verification Performed

- **Fixed Next.js 16 Prerender Build Error:** `src/app/news/[slug]/page.tsx` failed under `cacheComponents: true` due to per-request `connection()` and `params` reads outside `<Suspense>`. Added `export const instant = false;` per Next.js 16 Instant Navigation docs.
- **Typecheck & Lint:** `npx tsc --noEmit` and `npx eslint` passed cleanly on modified files.
- **Production Build:** `npm run build` compiled and generated `28/28` routes cleanly.
- **Live Smoke Checks:** Confirmed HTTP `200 OK` on `/`, `/intro`, `/podcast`, key images, and all 6 `/audio/vo-*.wav` files on `https://kathua-express.vercel.app`.

---

## 10. Recommended Next Steps (Backlog / Housekeeping)

1. **Version Control & Backup:** The workspace currently has **38 uncommitted entries** and **no Git remote configured**. Create a GitHub repository, commit a clean snapshot (verifying `.env*` stays ignored), and connect CI/CD.
2. **Key Hygiene:** Rotate/revoke the temporary Gemini API key used during voiceover generation in Google AI Studio (not committed or stored in the repo).
3. **Distributed Rate Limiting:** Add Vercel Firewall rules or Upstash Redis behind `checkRateLimit()` for `/api/awaaz/*`.
4. **Build Cleanup:** Address Next.js 16 deprecation warning on `preferredRegion` route segment config.
5. **Optional Brand Upgrade:** When available, replace the synthesized voiceover WAVs with live studio recordings from RJ Rajesh while keeping the same `/audio/vo-hi-*.wav` timing pipeline.
