export type PostStatus = "draft" | "published" | "scheduled";

export const ALLOWED_POST_STATUSES: readonly PostStatus[] = [
  "draft",
  "published",
  "scheduled",
];

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://kathua-express.vercel.app"
).replace(/\/$/, "");

export function slugifyTitle(raw: string, fallback = "news-update"): string {
  const cleaned = raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);

  if (cleaned.length >= 2) return cleaned;

  const fb = fallback
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
  return fb.length >= 2 ? fb : `news-${Date.now()}`;
}

export function isValidSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function isPubliclyVisiblePost(post: {
  status?: string | null;
  scheduled_at?: string | null;
}): boolean {
  if (!post.status || post.status === "published") return true;
  if (post.status === "scheduled" && post.scheduled_at) {
    const ts = Date.parse(post.scheduled_at);
    return Number.isFinite(ts) && ts <= Date.now();
  }
  return false;
}

export function getEffectivePostStatus(post: {
  status?: string | null;
  scheduled_at?: string | null;
}): PostStatus {
  if (post.status === "draft") return "draft";
  if (post.status === "scheduled") {
    if (post.scheduled_at) {
      const ts = Date.parse(post.scheduled_at);
      if (Number.isFinite(ts) && ts <= Date.now()) return "published";
    }
    return "scheduled";
  }
  return "published";
}

export function getCanonicalArticleUrl(slug?: string | null): string {
  if (!slug) return `${SITE_URL}/`;
  return `${SITE_URL}/news/${encodeURIComponent(slug)}`;
}

export function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
