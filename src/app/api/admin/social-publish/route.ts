import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/posts";
import {
  checkDistributedRateLimit,
  getClientIp,
  validateSameOrigin,
} from "@/lib/security";
import { requireAdminUser } from "@/lib/supabase/auth";

const DEFAULT_GRAPH_VERSION = "v25.0";

function getGraphVersion(): string {
  const raw = process.env.META_GRAPH_VERSION?.trim() || DEFAULT_GRAPH_VERSION;
  return /^v\d+\.\d+$/.test(raw) ? raw : DEFAULT_GRAPH_VERSION;
}

function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return trimmed.startsWith("https://") || trimmed.startsWith("http://");
}

function isPublicImageUrl(raw?: string | null): boolean {
  if (!isSafeHttpUrl(raw)) return false;
  try {
    const parsed = new URL(raw!.trim());
    return (
      parsed.hostname !== "localhost" &&
      parsed.hostname !== "127.0.0.1" &&
      !parsed.hostname.endsWith(".local")
    );
  } catch {
    return false;
  }
}

function buildSocialCaption(params: {
  title: string;
  excerpt: string;
  tehsil: string;
  category: string;
  articleUrl: string;
}): string {
  const tehsilTag = params.tehsil.replace(/[^a-zA-Z0-9]/g, "");
  const catTag = params.category.replace(/[^a-zA-Z0-9]/g, "");
  const tags = [
    "#TheKathuaExpress",
    "#Kathua",
    tehsilTag ? `#${tehsilTag}` : "",
    catTag ? `#${catTag}` : "",
    "#JammuAndKashmir",
  ]
    .filter(Boolean)
    .join(" ");

  const parts = [params.title.trim()];
  if (params.excerpt.trim()) parts.push(params.excerpt.trim());
  if (isSafeHttpUrl(params.articleUrl)) {
    parts.push(`Read more: ${params.articleUrl}`);
  }
  parts.push(tags);

  return parts.join("\n\n").slice(0, 2100);
}

interface MetaErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

function isMissingFbColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42703" ||
    (err.message?.includes("fb_") ?? false) ||
    (err.message?.includes("schema cache") ?? false)
  );
}

async function resolvePageAccessToken(params: {
  graphVersion: string;
  pageId: string;
  token: string;
}): Promise<string> {
  try {
    const res = await fetch(
      `https://graph.facebook.com/${params.graphVersion}/${encodeURIComponent(
        params.pageId
      )}?fields=access_token`,
      {
        headers: { Authorization: `Bearer ${params.token}` },
        cache: "no-store",
      }
    );
    if (!res.ok) return params.token;
    const data = (await res.json().catch(() => null)) as {
      access_token?: string;
    } | null;
    return data?.access_token?.trim() || params.token;
  } catch {
    return params.token;
  }
}

async function updatePostFbStatus(
  supabase: Extract<
    Awaited<ReturnType<typeof requireAdminUser>>,
    { ok: true }
  >["supabase"],
  postId: string | undefined,
  patch: {
    fb_status: "posted" | "failed";
    fb_post_id?: string | null;
    fb_error?: string | null;
    fb_posted_at?: string | null;
  }
): Promise<boolean> {
  if (!postId) return false;
  const { error } = await supabase
    .from("posts")
    .update(patch)
    .eq("id", postId);
  if (error) {
    if (isMissingFbColumnError(error)) return false;
    return false;
  }
  return true;
}

export async function POST(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const rl = await checkDistributedRateLimit(
    `social-publish:${auth.user.id}:${getClientIp(request)}`,
    12,
    10 * 60 * 1000
  );
  if (!rl.allowed) {
    const status = rl.backend === "fail-closed" ? 503 : 429;
    return NextResponse.json(
      {
        error:
          status === 503
            ? "Rate-limit service temporarily unavailable. Please retry shortly."
            : "Too many social publish requests. Please wait a few minutes.",
      },
      { status, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const pageId = process.env.META_PAGE_ID?.trim();
  const configuredToken =
    process.env.META_PAGE_ACCESS_TOKEN?.trim() ||
    process.env.META_SYSTEM_USER_TOKEN?.trim();

  if (!pageId || !configuredToken) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "Meta Graph API is not configured yet. Add META_PAGE_ID and META_PAGE_ACCESS_TOKEN in .env.local and Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  if (!/^\d+$/.test(pageId)) {
    return NextResponse.json(
      {
        configured: true,
        error: "META_PAGE_ID must be your numeric Facebook Page ID.",
      },
      { status: 500 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    postId?: string;
    title?: string;
    excerpt?: string;
    imageUrl?: string | null;
    articleUrl?: string;
    tehsil?: string;
    category?: string;
    source?: string;
    force?: boolean;
  } | null;

  const postId = body?.postId?.trim() || undefined;
  const force = Boolean(body?.force);

  // Duplicate post protection when postId is linked to a DB row
  if (postId && !force) {
    const { data: existing, error: lookupErr } = await auth.supabase
      .from("posts")
      .select("fb_post_id, fb_status")
      .eq("id", postId)
      .maybeSingle();

    if (!lookupErr && existing?.fb_post_id) {
      return NextResponse.json(
        {
          sent: false,
          alreadyPosted: true,
          fbPostId: existing.fb_post_id,
          fbStatus: "posted",
          error: "This post is already published on Facebook.",
        },
        { status: 409 }
      );
    }
  }

  const title = body?.title?.trim() ?? "";
  if (!title) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }

  const excerpt = (body?.excerpt ?? "").trim().slice(0, 400);
  const tehsil = (body?.tehsil ?? "Kathua").trim().slice(0, 60);
  const category = (body?.category ?? "News").trim().slice(0, 60);
  const siteBase = SITE_URL;
  const rawArticleUrl = (body?.articleUrl ?? "").trim();
  const articleUrl = isSafeHttpUrl(rawArticleUrl)
    ? rawArticleUrl
    : `${siteBase}${rawArticleUrl.startsWith("/") ? rawArticleUrl : "/"}`;
  const imageUrl = isPublicImageUrl(body?.imageUrl) ? body!.imageUrl!.trim() : "";

  const caption = buildSocialCaption({
    title,
    excerpt,
    tehsil,
    category,
    articleUrl,
  });

  const graphVersion = getGraphVersion();
  const pageToken = await resolvePageAccessToken({
    graphVersion,
    pageId,
    token: configuredToken,
  });

  const endpoint = imageUrl
    ? `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(pageId)}/photos`
    : `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(pageId)}/feed`;

  const form = new URLSearchParams();
  if (imageUrl) {
    form.set("url", imageUrl);
    form.set("caption", caption);
    form.set("published", "true");
  } else {
    form.set("message", caption);
    if (isSafeHttpUrl(articleUrl)) {
      form.set("link", articleUrl);
    }
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pageToken}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      cache: "no-store",
    });

    const data = (await res.json().catch(() => null)) as
      | ({ id?: string; post_id?: string } & MetaErrorPayload)
      | null;

    if (!res.ok || (!data?.post_id && !data?.id)) {
      const errorMsg =
        data?.error?.message?.slice(0, 500) ||
        `Meta Graph API responded with HTTP ${res.status}`;

      const tracked = await updatePostFbStatus(auth.supabase, postId, {
        fb_status: "failed",
        fb_error: errorMsg,
      });

      return NextResponse.json(
        {
          sent: false,
          fbStatus: "failed",
          fbError: errorMsg,
          tracked,
          error: errorMsg,
        },
        { status: 502 }
      );
    }

    const fbPostId = data.post_id || data.id || "";
    const postedAt = new Date().toISOString();

    const tracked = await updatePostFbStatus(auth.supabase, postId, {
      fb_status: "posted",
      fb_post_id: fbPostId,
      fb_error: null,
      fb_posted_at: postedAt,
    });

    return NextResponse.json({
      sent: true,
      mode: imageUrl ? "photo" : "feed",
      fbPostId,
      fbStatus: "posted",
      fbPostedAt: postedAt,
      fbUrl: fbPostId ? `https://www.facebook.com/${fbPostId}` : null,
      tracked,
      graphVersion,
    });
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : "Failed to reach Meta Graph API.";

    const tracked = await updatePostFbStatus(auth.supabase, postId, {
      fb_status: "failed",
      fb_error: errorMsg,
    });

    return NextResponse.json(
      {
        sent: false,
        fbStatus: "failed",
        fbError: errorMsg,
        tracked,
        error: errorMsg,
      },
      { status: 502 }
    );
  }
}
