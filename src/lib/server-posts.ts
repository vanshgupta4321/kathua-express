import { createClient } from "@supabase/supabase-js";
import { isPubliclyVisiblePost } from "@/lib/posts";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export interface PublicDbArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  summary_bullets: string[];
  body: string[];
  source: string;
  url: string;
  tehsil: string;
  category: string;
  image_url: string | null;
  lang: "en" | "hi";
  is_official: boolean;
  status: "draft" | "published" | "scheduled";
  scheduled_at: string | null;
  published_at: string;
  updated_at: string;
}

const PUBLIC_COLS =
  "id, slug, title, excerpt, summary_bullets, body, source, url, tehsil, category, image_url, lang, is_official, status, scheduled_at, published_at, updated_at";

function getPublicAnonClient() {
  if (!isSupabaseConfigured()) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

/**
 * Fetches a single PUBLICLY VISIBLE post by slug (or fallback id).
 * Drafts and future scheduled posts strictly return null (404 publicly).
 */
export async function getPublicPostBySlug(
  slug: string
): Promise<PublicDbArticle | null> {
  const supabase = getPublicAnonClient();
  if (!supabase) return null;

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("posts")
    .select(PUBLIC_COLS)
    .eq("slug", slug)
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${nowIso})`)
    .maybeSingle();

  if (error || !data) return null;
  if (!isPubliclyVisiblePost(data)) return null;
  return data as PublicDbArticle;
}

export async function getRelatedPublicPosts(
  currentSlug: string,
  category: string,
  limit = 4
): Promise<PublicDbArticle[]> {
  const supabase = getPublicAnonClient();
  if (!supabase) return [];

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("posts")
    .select(PUBLIC_COLS)
    .neq("slug", currentSlug)
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${nowIso})`)
    .order("published_at", { ascending: false })
    .limit(12);

  if (error || !data) return [];

  const visible = (data as PublicDbArticle[]).filter(isPubliclyVisiblePost);
  const sameCategory = visible.filter((p) => p.category === category);
  const others = visible.filter((p) => p.category !== category);
  return [...sameCategory, ...others].slice(0, limit);
}

export async function getAllPublicPostSlugs(): Promise<
  Array<{ slug: string; updated_at: string; published_at: string }>
> {
  const supabase = getPublicAnonClient();
  if (!supabase) return [];

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("posts")
    .select("slug, status, scheduled_at, updated_at, published_at")
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${nowIso})`)
    .order("published_at", { ascending: false })
    .limit(500);

  if (error || !data) return [];

  return data
    .filter((row) => row.slug && isPubliclyVisiblePost(row))
    .map((row) => ({
      slug: row.slug as string,
      updated_at: row.updated_at || row.published_at,
      published_at: row.published_at,
    }));
}
