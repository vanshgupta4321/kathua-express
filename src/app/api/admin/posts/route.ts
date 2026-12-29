import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  ALLOWED_POST_STATUSES,
  isValidSlug,
  slugifyTitle,
  type PostStatus,
} from "@/lib/posts";
import { validateSameOrigin } from "@/lib/security";
import { requireAdminUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { translatePostFields } from "@/lib/translate";

const PUBLIC_POST_COLUMNS =
  "id, slug, title, excerpt, summary_bullets, body, source, url, tehsil, category, image_url, lang, is_official, is_kathua_priority, status, scheduled_at, published_at, updated_at";

const ADMIN_POST_COLUMNS = `${PUBLIC_POST_COLUMNS}, fb_post_id, fb_status, fb_error, fb_posted_at`;

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
};

function isSafePostUrl(raw?: string): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (trimmed.startsWith("//")) return false;
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  );
}

function isSafeImageUrl(raw?: string | null): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  // Reject oversized URLs and inline base64 data URIs to avoid bloating Postgres rows
  if (trimmed.length > 2048) return false;
  if (trimmed.startsWith("//") || trimmed.startsWith("data:")) return false;
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  );
}

function parseStatus(raw: unknown, fallback: PostStatus = "published"): PostStatus | null {
  if (raw === undefined || raw === null || raw === "") return fallback;
  if (typeof raw === "string" && ALLOWED_POST_STATUSES.includes(raw as PostStatus)) {
    return raw as PostStatus;
  }
  return null;
}

function revalidateNewsPaths(slugs: Array<string | null | undefined> = []) {
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  for (const s of slugs) {
    if (s) revalidatePath(`/news/${s}`);
  }
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { configured: false, posts: [] },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const scope = new URL(request.url).searchParams.get("scope");

  if (scope === "admin") {
    const auth = await requireAdminUser();
    if (!auth.ok) return auth.response;

    const { data, error } = await auth.supabase
      .from("posts")
      .select(ADMIN_POST_COLUMNS)
      .order("updated_at", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(100);

    // Graceful fallback if optional tracking columns are missing
    if (error && (error.code === "42703" || error.message.includes("fb_"))) {
      const fallback = await auth.supabase
        .from("posts")
        .select(PUBLIC_POST_COLUMNS)
        .order("published_at", { ascending: false })
        .limit(100);
      if (fallback.error) {
        return NextResponse.json(
          { error: "Failed to load posts." },
          { status: 500 }
        );
      }
      return NextResponse.json(
        { configured: true, posts: fallback.data ?? [], fbTrackingReady: false },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (error) {
      return NextResponse.json(
        { error: "Failed to load posts." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { configured: true, posts: data ?? [], fbTrackingReady: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { configured: false, posts: [] },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("posts")
    .select(PUBLIC_POST_COLUMNS)
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${nowIso})`)
    .order("published_at", { ascending: false })
    .limit(60);

  if (error) {
    return NextResponse.json(
      { error: "Failed to load posts." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { configured: true, posts: data ?? [] },
    { headers: PUBLIC_CACHE_HEADERS }
  );
}

export async function POST(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    id?: string;
    slug?: string;
    title?: string;
    excerpt?: string;
    summaryBullets?: unknown;
    body?: unknown;
    source?: string;
    url?: string;
    tehsil?: string;
    category?: string;
    image?: string | null;
    lang?: "en" | "hi";
    status?: string;
    scheduledAt?: string | null;
    isOfficialPress?: boolean;
    autoTranslate?: boolean;
  } | null;

  if (
    !body?.title?.trim() ||
    !Array.isArray(body.body) ||
    body.body.length === 0
  ) {
    return NextResponse.json(
      { error: "Title and body are required" },
      { status: 400 }
    );
  }

  const title = body.title.trim();
  if (title.length > 240) {
    return NextResponse.json(
      { error: "Title must be 240 characters or fewer" },
      { status: 400 }
    );
  }

  const status = parseStatus(body.status, "published");
  if (!status) {
    return NextResponse.json(
      { error: "Status must be draft, published, or scheduled" },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  let scheduledAtIso: string | null = null;
  if (status === "scheduled") {
    const rawSched = body.scheduledAt?.trim();
    const parsed = rawSched ? Date.parse(rawSched) : NaN;
    if (!Number.isFinite(parsed)) {
      return NextResponse.json(
        { error: "A valid scheduled date and time is required" },
        { status: 400 }
      );
    }
    scheduledAtIso = new Date(parsed).toISOString();
  }

  if (!isSafePostUrl(body.url)) {
    return NextResponse.json(
      { error: "Post URL must start with /, https://, or http://" },
      { status: 400 }
    );
  }

  if (!isSafeImageUrl(body.image)) {
    return NextResponse.json(
      { error: "Invalid image URL or image exceeds size limit" },
      { status: 400 }
    );
  }

  const cleanBody = body.body
    .filter((p): p is string => typeof p === "string")
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 50);

  if (cleanBody.length === 0) {
    return NextResponse.json(
      { error: "Post body cannot be empty" },
      { status: 400 }
    );
  }

  const safeSummaryBullets = Array.isArray(body.summaryBullets)
    ? body.summaryBullets
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10)
    : cleanBody.slice(0, 3);

  const sourceLang: "en" | "hi" = body.lang === "hi" ? "hi" : "en";
  const excerpt = (body.excerpt?.trim() || cleanBody[0] || title).slice(0, 400);
  const source = (body.source?.trim() || "DIPR J&K (Official)").slice(0, 120);
  const tehsil = (body.tehsil?.trim() || "Kathua City").slice(0, 60);
  const category = (body.category?.trim() || "Administration").slice(0, 60);
  const id = (body.id?.trim() || `dipr-${Date.now()}`).slice(0, 110);

  const rawSlugInput = body.slug?.trim();
  const slug = rawSlugInput
    ? rawSlugInput.toLowerCase()
    : slugifyTitle(title, id);

  if (!isValidSlug(slug)) {
    return NextResponse.json(
      { error: "Slug must contain only lowercase letters, numbers, and hyphens (2-120 chars)" },
      { status: 400 }
    );
  }

  const { data: slugConflict } = await auth.supabase
    .from("posts")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (slugConflict) {
    return NextResponse.json(
      { error: "A post with this slug already exists. Choose a unique slug." },
      { status: 409 }
    );
  }

  const effectiveUrl =
    body.url && body.url.trim() !== "/" ? body.url.trim() : `/news/${slug}`;

  const { data, error } = await auth.supabase
    .from("posts")
    .insert({
      id,
      slug,
      title,
      excerpt,
      summary_bullets: safeSummaryBullets,
      body: cleanBody,
      source,
      url: effectiveUrl,
      tehsil,
      category,
      image_url: body.image?.trim() || null,
      lang: sourceLang,
      is_official: body.isOfficialPress ?? true,
      is_kathua_priority: true,
      status,
      scheduled_at: scheduledAtIso,
      published_at: scheduledAtIso ?? nowIso,
      updated_at: nowIso,
      created_by: auth.user.id,
    })
    .select(PUBLIC_POST_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "Duplicate post ID or slug. Please use a unique slug." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to save post." },
      { status: 500 }
    );
  }

  // Automatically create a translated sibling (EN <-> HI) with matching status & unique slug
  let translatedPost = null;
  if (body.autoTranslate !== false) {
    const translated = await translatePostFields({
      title,
      excerpt,
      body: cleanBody,
      summaryBullets: safeSummaryBullets,
      sourceLang,
    });

    if (translated) {
      const siblingId = `${id}-${translated.targetLang}`.slice(0, 120);
      const siblingSlug = `${slug}-${translated.targetLang}`.slice(0, 120);
      const { data: siblingRow } = await auth.supabase
        .from("posts")
        .upsert({
          id: siblingId,
          slug: siblingSlug,
          title: translated.title,
          excerpt: translated.excerpt,
          summary_bullets: translated.summaryBullets,
          body: translated.body,
          source,
          url: `/news/${siblingSlug}`,
          tehsil,
          category,
          image_url: body.image?.trim() || null,
          lang: translated.targetLang,
          is_official: body.isOfficialPress ?? true,
          is_kathua_priority: true,
          status,
          scheduled_at: scheduledAtIso,
          published_at: scheduledAtIso ?? nowIso,
          updated_at: nowIso,
          created_by: auth.user.id,
        })
        .select(PUBLIC_POST_COLUMNS)
        .single();
      translatedPost = siblingRow ?? null;
    }
  }

  revalidateNewsPaths([slug, translatedPost?.slug]);

  return NextResponse.json(
    { post: data, translatedPost },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    id?: string;
    slug?: string;
    title?: string;
    excerpt?: string;
    summaryBullets?: unknown;
    body?: unknown;
    source?: string;
    url?: string;
    tehsil?: string;
    category?: string;
    image?: string | null;
    lang?: "en" | "hi";
    status?: string;
    scheduledAt?: string | null;
    isOfficialPress?: boolean;
  } | null;

  const id = body?.id?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "Post id is required" },
      { status: 400 }
    );
  }

  const { data: existing, error: lookupErr } = await auth.supabase
    .from("posts")
    .select(PUBLIC_POST_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (lookupErr) {
    return NextResponse.json(
      { error: "Failed to fetch existing post." },
      { status: 500 }
    );
  }

  if (!existing) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body?.title !== undefined) {
    const title = body.title.trim();
    if (!title || title.length > 240) {
      return NextResponse.json(
        { error: "Title must be between 1 and 240 characters" },
        { status: 400 }
      );
    }
    patch.title = title;
  }

  let nextSlug = existing.slug as string;
  if (body?.slug !== undefined) {
    const candidate = body.slug.trim().toLowerCase();
    if (!isValidSlug(candidate)) {
      return NextResponse.json(
        { error: "Slug must contain only lowercase letters, numbers, and hyphens (2-120 chars)" },
        { status: 400 }
      );
    }
    if (candidate !== existing.slug) {
      const { data: conflict } = await auth.supabase
        .from("posts")
        .select("id")
        .eq("slug", candidate)
        .neq("id", id)
        .maybeSingle();
      if (conflict) {
        return NextResponse.json(
          { error: "Another post already uses this slug. Choose a unique slug." },
          { status: 409 }
        );
      }
    }
    nextSlug = candidate;
    patch.slug = candidate;
    if (
      body.url === undefined &&
      (!existing.url || existing.url === "/" || existing.url === `/news/${existing.slug}`)
    ) {
      patch.url = `/news/${candidate}`;
    }
  }

  if (body?.body !== undefined) {
    if (!Array.isArray(body.body)) {
      return NextResponse.json(
        { error: "Body must be an array of paragraphs" },
        { status: 400 }
      );
    }
    const cleanBody = body.body
      .filter((p): p is string => typeof p === "string")
      .map((p) => p.trim())
      .filter(Boolean)
      .slice(0, 50);
    if (cleanBody.length === 0) {
      return NextResponse.json(
        { error: "Post body cannot be empty" },
        { status: 400 }
      );
    }
    patch.body = cleanBody;
    if (body.summaryBullets === undefined) {
      patch.summary_bullets = cleanBody.slice(0, 3);
    }
    if (body.excerpt === undefined) {
      patch.excerpt = cleanBody[0].slice(0, 400);
    }
  }

  if (body?.excerpt !== undefined) {
    patch.excerpt = body.excerpt.trim().slice(0, 400);
  }

  if (Array.isArray(body?.summaryBullets)) {
    patch.summary_bullets = body.summaryBullets
      .filter((s): s is string => typeof s === "string")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
  }

  if (body?.source !== undefined) {
    patch.source = (body.source.trim() || "DIPR J&K (Official)").slice(0, 120);
  }
  if (body?.tehsil !== undefined) {
    patch.tehsil = (body.tehsil.trim() || "Kathua City").slice(0, 60);
  }
  if (body?.category !== undefined) {
    patch.category = (body.category.trim() || "Administration").slice(0, 60);
  }
  if (body?.lang === "en" || body?.lang === "hi") {
    patch.lang = body.lang;
  }
  if (typeof body?.isOfficialPress === "boolean") {
    patch.is_official = body.isOfficialPress;
  }

  if (body?.url !== undefined) {
    if (!isSafePostUrl(body.url)) {
      return NextResponse.json(
        { error: "Post URL must start with /, https://, or http://" },
        { status: 400 }
      );
    }
    patch.url = body.url.trim() || `/news/${nextSlug}`;
  }

  if (body?.image !== undefined) {
    if (!isSafeImageUrl(body.image)) {
      return NextResponse.json(
        { error: "Invalid image URL or image exceeds size limit" },
        { status: 400 }
      );
    }
    patch.image_url = body.image?.trim() || null;
  }

  if (body?.status !== undefined || body?.scheduledAt !== undefined) {
    const nextStatus = parseStatus(
      body.status ?? existing.status,
      existing.status as PostStatus
    );
    if (!nextStatus) {
      return NextResponse.json(
        { error: "Status must be draft, published, or scheduled" },
        { status: 400 }
      );
    }
    patch.status = nextStatus;

    if (nextStatus === "scheduled") {
      const rawSched =
        body.scheduledAt !== undefined
          ? body.scheduledAt?.trim()
          : existing.scheduled_at;
      const parsed = rawSched ? Date.parse(rawSched) : NaN;
      if (!Number.isFinite(parsed)) {
        return NextResponse.json(
          { error: "A valid scheduled date and time is required" },
          { status: 400 }
        );
      }
      const iso = new Date(parsed).toISOString();
      patch.scheduled_at = iso;
      patch.published_at = iso;
    } else if (nextStatus === "published") {
      patch.scheduled_at = null;
      if (existing.status !== "published") {
        patch.published_at = new Date().toISOString();
      }
    } else {
      patch.scheduled_at = null;
    }
  }

  const { data: updated, error: updateErr } = await auth.supabase
    .from("posts")
    .update(patch)
    .eq("id", id)
    .select(ADMIN_POST_COLUMNS)
    .single();

  if (updateErr) {
    if (updateErr.code === "23505") {
      return NextResponse.json(
        { error: "Another post already uses this slug. Choose a unique slug." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to update post." },
      { status: 500 }
    );
  }

  revalidateNewsPaths([existing.slug, nextSlug]);

  return NextResponse.json({ post: updated });
}

export async function DELETE(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Post id is required" }, { status: 400 });
  }

  // Delete the target post and any auto-translated sibling (-en / -hi)
  const baseId = id.replace(/-(en|hi)$/, "");
  const idsToDelete = Array.from(
    new Set([id, baseId, `${baseId}-en`, `${baseId}-hi`])
  );

  const { data: toRemove } = await auth.supabase
    .from("posts")
    .select("slug")
    .in("id", idsToDelete);

  const { error } = await auth.supabase
    .from("posts")
    .delete()
    .in("id", idsToDelete);

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete post." },
      { status: 500 }
    );
  }

  revalidateNewsPaths((toRemove ?? []).map((r) => r.slug));

  return NextResponse.json({ deleted: true, id, deletedIds: idsToDelete });
}
