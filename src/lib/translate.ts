/**
 * Lightweight server-side EN <-> HI translator for admin-published posts.
 * Uses Google Translate's public endpoint with a strict timeout and graceful fallback.
 */
async function translateSegment(
  text: string,
  sourceLang: "en" | "hi",
  targetLang: "en" | "hi"
): Promise<string | null> {
  const clean = text.trim();
  if (!clean) return "";
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(
      clean
    )}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const translated = (data[0] as unknown[])
      .map((chunk) => (Array.isArray(chunk) && typeof chunk[0] === "string" ? chunk[0] : ""))
      .join("")
      .trim();
    return translated || null;
  } catch {
    return null;
  }
}

export async function translatePostFields(params: {
  title: string;
  excerpt: string;
  body: string[];
  summaryBullets: string[];
  sourceLang: "en" | "hi";
}): Promise<{
  targetLang: "en" | "hi";
  title: string;
  excerpt: string;
  body: string[];
  summaryBullets: string[];
} | null> {
  const targetLang: "en" | "hi" = params.sourceLang === "en" ? "hi" : "en";

  const [tTitle, tExcerpt, ...tBodyParts] = await Promise.all([
    translateSegment(params.title, params.sourceLang, targetLang),
    translateSegment(params.excerpt, params.sourceLang, targetLang),
    ...params.body.slice(0, 12).map((p) => translateSegment(p, params.sourceLang, targetLang)),
  ]);

  if (!tTitle) return null;

  const translatedBody = tBodyParts
    .map((p, idx) => p || params.body[idx])
    .filter((p): p is string => Boolean(p));

  return {
    targetLang,
    title: tTitle.slice(0, 240),
    excerpt: (tExcerpt || translatedBody[0] || tTitle).slice(0, 400),
    body: translatedBody.length > 0 ? translatedBody : [tTitle],
    summaryBullets: translatedBody.slice(0, 3),
  };
}
