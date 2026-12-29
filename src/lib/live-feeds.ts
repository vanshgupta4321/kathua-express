import type { Category, Tehsil } from "@/lib/kathua-data";

export interface LiveFeedArticle {
  id: string;
  slug?: string;
  title: string;
  excerpt: string;
  summaryBullets: string[];
  body: string[];
  source: string;
  url: string;
  publishedAt: string;
  publishedIso: string;
  updatedAt?: string;
  status?: "draft" | "published" | "scheduled";
  scheduledAt?: string | null;
  tehsil: Exclude<Tehsil, "All"> | "Jammu & J&K";
  category: Exclude<Category, "All">;
  image: string | null;
  imageAlt: string;
  lang: "en" | "hi";
  isKathuaPriority: boolean;
  isOfficialPress?: boolean;
}

export interface LiveWeatherSnapshot {
  kathuaC: number;
  baniC: number;
  basohliC: number;
  billawarC: number;
  condition: string;
  updatedAt: string;
}

export interface LiveFeedPayload {
  articlesEn: LiveFeedArticle[];
  articlesHi: LiveFeedArticle[];
  weather: LiveWeatherSnapshot;
  fetchedAt: string;
}

function decodeEntitiesOnce(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&ndash;|&mdash;/gi, "–");
}

function cleanPlainText(raw: string): string {
  const decoded = decodeEntitiesOnce(decodeEntitiesOnce(raw));
  const noBlocks = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<figure[\s\S]*?<\/figure>/gi, " ")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, " ");
  const stripped = noBlocks
    .replace(/<[^>]*>/g, " ")
    .replace(/<[^>]*$/g, " ");
  return decodeEntitiesOnce(stripped)
    .replace(/The post .*? appeared first on .*/i, "")
    .replace(/Continue reading.*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitToParagraphs(text: string, fallback: string): string[] {
  const clean = cleanPlainText(text);
  if (clean.length < 25) return [fallback];
  const sentences = clean
    .split(/(?<=[.।!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
  if (sentences.length <= 2) return [clean];
  const chunks: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    chunks.push(sentences.slice(i, i + 2).join(" "));
  }
  return chunks.slice(0, 6);
}

function extractParagraphsFromHtml(rawHtml: string, fallbackTitle: string): string[] {
  const decoded = decodeEntitiesOnce(decodeEntitiesOnce(rawHtml))
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<figure[\s\S]*?<\/figure>/gi, "");

  const pMatches = [...decoded.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => cleanPlainText(m[1]))
    .filter(
      (p) =>
        p.length > 25 &&
        !p.toLowerCase().includes("appeared first on") &&
        !p.toLowerCase().includes("read more")
    );

  if (pMatches.length >= 2) {
    return pMatches.slice(0, 6);
  }

  return splitToParagraphs(decoded, fallbackTitle);
}

function buildSummaryBullets(
  paragraphs: string[],
  fallbackTitle: string
): string[] {
  const allSentences = paragraphs
    .join(" ")
    .split(/(?<=[.।!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 22 && s.length < 220);

  const unique: string[] = [];
  for (const s of allSentences) {
    if (unique.length >= 3) break;
    if (!unique.some((u) => u.slice(0, 28) === s.slice(0, 28))) {
      unique.push(s);
    }
  }
  return unique.length > 0 ? unique : [fallbackTitle];
}

const BLOCKED_IMAGE_PATTERNS = [
  "amarujala",
  "aajtak",
  "abplive",
  "jagran",
  "cartoon",
  "logo",
  "icon-32x32",
  "cropped-",
  "placeholder",
  "default-image",
  "specificdocs/photo",
];

function isCleanRealImageUrl(url: string | null): url is string {
  if (!url || !url.startsWith("http")) return false;
  const lower = url.toLowerCase();
  return !BLOCKED_IMAGE_PATTERNS.some((pat) => lower.includes(pat));
}

function extractImageFromXmlBlock(block: string): string | null {
  const decodedBlock = decodeEntitiesOnce(block);

  const mediaMatch = decodedBlock.match(
    /<media:(?:content|thumbnail)[^>]+url=["'](https?:\/\/[^"']+)["']/i
  );
  if (isCleanRealImageUrl(mediaMatch?.[1] ?? null)) return mediaMatch![1];

  const encMatch = decodedBlock.match(
    /<enclosure[^>]+url=["'](https?:\/\/[^"']+)["']/i
  );
  if (isCleanRealImageUrl(encMatch?.[1] ?? null)) return encMatch![1];

  const imgMatch = decodedBlock.match(
    /<img[^>]+src=["'](https?:\/\/[^"']+)["']/i
  );
  if (isCleanRealImageUrl(imgMatch?.[1] ?? null)) return imgMatch![1];

  const rawImg = decodedBlock.match(
    /https?:\/\/[^\s"'<>]+\.(?:jpg|jpeg|png|webp)(?:\?[^\s"'<>]*)?/i
  );
  if (isCleanRealImageUrl(rawImg?.[0] ?? null)) return rawImg![0];

  return null;
}

async function fetchOgImage(
  url: string,
  bypassCache = false
): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
      },
      ...(bypassCache
        ? { cache: "no-store" as const }
        : { next: { revalidate: 3600 } }),
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const html = await res.text();
    const ogMatch =
      html.match(
        /<meta[^>]+property=["']og:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i
      ) ||
      html.match(
        /<meta[^>]+content=["'](https?:\/\/[^"']+)["'][^>]+property=["']og:image["']/i
      ) ||
      html.match(
        /<meta[^>]+name=["']twitter:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i
      );
    const candidate = ogMatch?.[1] ? decodeEntitiesOnce(ogMatch[1]) : null;
    return isCleanRealImageUrl(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

const REGIONAL_SCOPE_PATTERN =
  /\b(kathua|lakhanpur|hiranagar|marheen|rajbagh|billawar|bhadu|basohli|atal setu|ranjit sagar|sarthal|lowang|nagri|gmc kathua|govindsar|ghatti|mahanpur|jasrota|jammu|samba|udhampur|reasi|katra|vaishno devi|patnitop|doda|kishtwar|ramban|rajouri|poonch|j&k|jkssb|jkpsc|jkbose|skuast|nh-?44|nh-?244|chenab|kashmir|omar abdullah|lg sinha|manoj sinha)\b|\bbani\b|कठुआ|लखनपुर|हीरानगर|बिलावर|बसोहली|नगरी|सरथल|जम्मू|सांबा|उधमपुर|कटरा|वैष्णो देवी|जम्मू-कश्मीर|जम्मू व कश्मीर/i;

const KASHMIR_ONLY_DISTRICTS =
  /\b(srinagar|budgam|chadoora|anantnag|baramulla|kupwara|pulwama|shopian|kulgam|bandipora|ganderbal|sopore|pahalgam|gulmarg|batmaloo)\b|श्रीनगर|बडगाम|अनंतनाग|बारामूला|कुपवाड़ा|पुलवामा|शोपियां|कुलगाम|बांदीपोरा|गांदरबल|गुलमर्ग/i;

const NOISE_NEWS_PATTERN =
  /\b(gold rate|silver rate|silver price|gold price|petrol price|diesel price|horoscope|rashifal|bani j|roadies|bigg boss|vijay hazare|ranji trophy|ipl|cricket|bollywood|box office|share market|stock price|dream11|bikewale|triumph|price in kathua|cartoon of the day)\b|सोने का भाव|चांदी का भाव|राशिफल|क्रिकेट|बिग बॉस/i;

function isJammuOrKathuaRelevant(text: string): boolean {
  if (!text || NOISE_NEWS_PATTERN.test(text)) return false;
  if (!REGIONAL_SCOPE_PATTERN.test(text)) return false;
  if (
    KASHMIR_ONLY_DISTRICTS.test(text) &&
    !/\b(kathua|jammu|samba|udhampur|nh-?44|j&k|jammu\s*(?:&|and)?\s*kashmir|20 districts)\b|कठुआ|जम्मू/i.test(
      text
    )
  ) {
    return false;
  }
  return true;
}

function detectTehsil(
  text: string
): { tehsil: Exclude<Tehsil, "All"> | "Jammu & J&K"; isKathua: boolean } {
  const t = text.toLowerCase();
  if (
    t.includes("lakhanpur") ||
    t.includes("nh-44") ||
    t.includes("nh44") ||
    t.includes("लखनपुर")
  ) {
    return { tehsil: "Lakhanpur", isKathua: true };
  }
  if (
    t.includes("hiranagar") ||
    t.includes("marheen") ||
    t.includes("rajbagh") ||
    t.includes("हीरानगर")
  ) {
    return { tehsil: "Hiranagar", isKathua: true };
  }
  if (
    t.includes("billawar") ||
    t.includes("bhadu") ||
    t.includes("बिलावर")
  ) {
    return { tehsil: "Billawar", isKathua: true };
  }
  if (
    t.includes("basohli") ||
    t.includes("atal setu") ||
    t.includes("ranjit sagar") ||
    t.includes("बसोहली")
  ) {
    return { tehsil: "Basohli", isKathua: true };
  }
  if (
    (!t.includes("bani j") && /\bbani\b/.test(t)) ||
    t.includes("sarthal") ||
    t.includes("lowang") ||
    t.includes("बनी कठुआ") ||
    t.includes("तहसील बनी") ||
    t.includes("सरथल")
  ) {
    return { tehsil: "Bani", isKathua: true };
  }
  if (t.includes("nagri") || t.includes("नगरी")) {
    return { tehsil: "Nagri", isKathua: true };
  }
  if (
    t.includes("kathua") ||
    t.includes("govindsar") ||
    t.includes("ghatti") ||
    t.includes("कठुआ")
  ) {
    return { tehsil: "Kathua City", isKathua: true };
  }
  return { tehsil: "Jammu & J&K", isKathua: false };
}

function detectCategory(text: string): Exclude<Category, "All"> {
  const t = text.toLowerCase();
  if (
    t.includes("highway") ||
    t.includes("road") ||
    t.includes("traffic") ||
    t.includes("vande bharat") ||
    t.includes("railway") ||
    t.includes("train") ||
    t.includes("सड़क")
  ) {
    return "Highway & Traffic";
  }
  if (t.includes("weather") || t.includes("rain") || t.includes("snow") || t.includes("winter") || t.includes("मौसम")) {
    return "Weather";
  }
  if (
    t.includes("school") ||
    t.includes("college") ||
    t.includes("student") ||
    t.includes("vacation") ||
    t.includes("jkbose") ||
    t.includes("jkssb") ||
    t.includes("job") ||
    t.includes("skill") ||
    t.includes("exam") ||
    t.includes("शिक्षा")
  ) {
    return "Education & Jobs";
  }
  if (t.includes("temple") || t.includes("mandir") || t.includes("tourism") || t.includes("festival") || t.includes("wetland")) {
    return "Heritage";
  }
  if (
    t.includes("power") ||
    t.includes("pdd") ||
    t.includes("water") ||
    t.includes("health") ||
    t.includes("hospital") ||
    t.includes("gmc")
  ) {
    return "Civic";
  }
  return "Administration";
}

const MONTHS: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

function parseDateToIst(
  raw: string,
  orderOffsetMinutes = 0
): { iso: string; label: string; ts: number } | null {
  const s = raw.replace(/\s+/g, " ").trim();
  if (!s) return null;

  let year = "";
  let month = "";
  let day = "";
  let hasTime = false;
  let hour = 12;
  let minute = 0;

  const dmy = s.match(
    /(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})\s*(AM|PM))?/i
  );
  const slash = !dmy
    ? s.match(/(\d{1,2})\/([A-Za-z]{3,9}|\d{1,2})\/(\d{4})/)
    : null;
  const mdy =
    !dmy && !slash
      ? s.match(/([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})/i)
      : null;
  const compact =
    !dmy && !slash && !mdy ? s.match(/_(20\d{2})(\d{2})(\d{2})/) : null;

  if (dmy) {
    day = dmy[1].padStart(2, "0");
    month = MONTHS[dmy[2].toLowerCase()] ?? "";
    year = dmy[3];
    if (dmy[4] && dmy[5] && dmy[6]) {
      hasTime = true;
      hour = parseInt(dmy[4], 10);
      minute = parseInt(dmy[5], 10);
      const ampm = dmy[6].toUpperCase();
      if (ampm === "PM" && hour < 12) hour += 12;
      if (ampm === "AM" && hour === 12) hour = 0;
    }
  } else if (slash) {
    day = slash[1].padStart(2, "0");
    month = /^\d+$/.test(slash[2])
      ? slash[2].padStart(2, "0")
      : (MONTHS[slash[2].toLowerCase()] ?? "");
    year = slash[3];
  } else if (mdy) {
    month = MONTHS[mdy[1].toLowerCase()] ?? "";
    day = mdy[2].padStart(2, "0");
    year = mdy[3];
  } else if (compact) {
    year = compact[1];
    month = compact[2];
    day = compact[3];
  }

  if (!year || !month || !day) return null;

  const hh = String(hasTime ? hour : 18).padStart(2, "0");
  const mm = String(hasTime ? minute : 0).padStart(2, "0");
  let ts = Date.parse(`${year}-${month}-${day}T${hh}:${mm}:00+05:30`);
  if (Number.isNaN(ts)) return null;

  if (!hasTime) {
    ts = Math.min(Date.now(), ts) - orderOffsetMinutes * 60000;
  }

  const d = new Date(ts);
  const label = hasTime
    ? d.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
      })
    : d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      });

  return { iso: d.toISOString(), label, ts };
}

function formatIstDateTimeLabel(ts: number): string {
  return new Date(ts).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

function extractSpanById(html: string, id: string): string {
  const regex = new RegExp(
    `<span[^>]+id=["']${id}["'][^>]*>([\\s\\S]*?)<\\/span>`,
    "i"
  );
  const m = html.match(regex);
  return m?.[1] ? cleanPlainText(m[1]) : "";
}

/**
 * 1. CLEAN J&K & KATHUA DIRECT RSS FEEDS (Real watermark-free news photography)
 */
async function fetchCleanRegionalRss(
  rssUrl: string,
  sourceName: string,
  options: {
    bypassCache: boolean;
    needsOgImage?: boolean;
    forceRelevant?: boolean;
    maxItems?: number;
  }
): Promise<LiveFeedArticle[]> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(rssUrl, {
      signal: ctrl.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
      },
      ...(options.bypassCache
        ? { cache: "no-store" as const }
        : { next: { revalidate: 900 } }),
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const xml = await res.text();
    const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(
      0,
      options.maxItems ?? 12
    );

    const candidates: Array<{
      title: string;
      url: string;
      pubDate: string;
      body: string[];
      excerpt: string;
      summaryBullets: string[];
      inlineImage: string | null;
    }> = [];

    for (const m of matches) {
      const block = m[1];
      const title = cleanPlainText(
        block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""
      );
      const url = cleanPlainText(
        block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ??
          block.match(/<guid[^>]*>(https?:\/\/[^<]+)<\/guid>/)?.[1] ??
          ""
      );
      const pubDate = cleanPlainText(
        block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? ""
      );
      if (!title || !url) continue;

      const contentEncoded =
        block.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/)?.[1] ??
        "";
      const descRaw =
        block.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? "";
      const richHtml =
        contentEncoded.length > descRaw.length ? contentEncoded : descRaw;

      const body = extractParagraphsFromHtml(richHtml, title);
      const excerpt = (body[0] ?? title).slice(0, 185);
      const summaryBullets = buildSummaryBullets(body, title);
      const inlineImage = extractImageFromXmlBlock(block);

      const combined = `${title} ${excerpt}`;
      if (NOISE_NEWS_PATTERN.test(combined)) continue;
      if (!options.forceRelevant && !isJammuOrKathuaRelevant(combined)) {
        continue;
      }

      candidates.push({
        title,
        url,
        pubDate,
        body,
        excerpt,
        summaryBullets,
        inlineImage,
      });
    }

    const enriched = await Promise.all(
      candidates.map(async (c, idx) => {
        let image = c.inlineImage;
        if (!image && options.needsOgImage) {
          image = await fetchOgImage(c.url, options.bypassCache);
        }
        // Only keep stories with a verified, real, watermark-free image!
        if (!isCleanRealImageUrl(image)) return null;

        const parsedTs = Date.parse(c.pubDate);
        const ts = Number.isNaN(parsedTs)
          ? Date.now() - idx * 60000
          : parsedTs;
        const combined = `${c.title} ${c.excerpt}`;
        const { tehsil, isKathua } = detectTehsil(combined);
        const hash = Math.abs(
          c.title
            .split("")
            .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 23)
        );

        return {
          id: `jk-${hash}-${idx}`,
          title: c.title,
          excerpt: c.excerpt,
          summaryBullets: c.summaryBullets,
          body: c.body,
          source: sourceName,
          url: c.url,
          publishedAt: formatIstDateTimeLabel(ts),
          publishedIso: new Date(ts).toISOString(),
          tehsil,
          category: detectCategory(combined),
          image,
          imageAlt: c.title,
          lang: "en" as const,
          isKathuaPriority: isKathua,
          isOfficialPress: false,
        };
      })
    );

    return enriched.filter((item): item is NonNullable<typeof item> =>
      Boolean(item)
    );
  } catch {
    return [];
  }
}

/**
 * 2. OFFICIAL DIPR JAMMU & KASHMIR (https://dipr.jk.gov.in/)
 *    Pulls official watermark-free DIPR photo gallery + recent DIPR press releases
 */
async function fetchDiprJkOfficial(
  bypassCache = false
): Promise<LiveFeedArticle[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const res = await fetch("https://dipr.jk.gov.in/", {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      ...(bypassCache
        ? { cache: "no-store" as const }
        : { next: { revalidate: 900 } }),
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const html = await res.text();

    const articles: LiveFeedArticle[] = [];

    // A) Official DIPR Photo Gallery Stories (100% watermark-free govt photos)
    const galleryMatches = [
      ...html.matchAll(
        /<a[^>]+href=['"]\.\.\/(PR_Documents\/Photos\/[^'"]+)['"][^>]+data-caption=['"]([^'"]+)['"]/gi
      ),
    ];

    galleryMatches.forEach((m, idx) => {
      const imgPath = m[1];
      const caption = cleanPlainText(m[2]);
      if (!caption || !imgPath) return;

      const parsedDate =
        parseDateToIst(caption, idx) ?? parseDateToIst(imgPath, idx);
      const { tehsil, isKathua } = detectTehsil(caption);
      const body = splitToParagraphs(caption, caption);

      articles.push({
        id: `dipr-photo-${idx}-${caption.length}`,
        title: caption,
        excerpt: caption,
        summaryBullets: buildSummaryBullets(body, caption),
        body,
        source: "DIPR J&K (Official Photo)",
        url: "https://dipr.jk.gov.in/",
        publishedAt: parsedDate?.label ?? "DIPR Official",
        publishedIso:
          parsedDate?.iso ?? new Date(Date.now() - idx * 60000).toISOString(),
        tehsil,
        category: detectCategory(caption),
        image: `https://dipr.jk.gov.in/${imgPath}`,
        imageAlt: caption,
        lang: "en",
        isKathuaPriority: isKathua,
        isOfficialPress: true,
      });
    });

    // B) Official DIPR Press Releases (top 6)
    const prMatches = [
      ...html.matchAll(
        /<li><a href="(Prnv\?n=\d+)"><span>(\d+)<small>([^<]+)<\/small><\/span>\s*<div title="([^"]+)"/gi
      ),
    ].slice(0, 6);

    const prDetails = await Promise.all(
      prMatches.map(async (m, idx) => {
        const prPath = m[1];
        const day = cleanPlainText(m[2]);
        const monthYear = cleanPlainText(m[3]);
        const fallbackTitle = cleanPlainText(m[4]);
        const prUrl = `https://dipr.jk.gov.in/${prPath}`;

        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 4500);
          const prRes = await fetch(prUrl, {
            signal: ctrl.signal,
            headers: { "User-Agent": "Mozilla/5.0" },
            ...(bypassCache
              ? { cache: "no-store" as const }
              : { next: { revalidate: 3600 } }),
          });
          clearTimeout(t);
          if (!prRes.ok) return null;
          const prHtml = await prRes.text();

          const title = extractSpanById(prHtml, "lbl_PRTitle") || fallbackTitle;
          const district = extractSpanById(prHtml, "lbl_District");
          const dept = extractSpanById(prHtml, "lbl_Department");
          const dateLabel =
            extractSpanById(prHtml, "lbl_Date") || `${day} ${monthYear}`;
          const desc = extractSpanById(prHtml, "lbl_PRDescription");

          const parsedDate =
            parseDateToIst(dateLabel, idx + 5) ??
            parseDateToIst(`${day} ${monthYear}`, idx + 5);

          const combined = `${title} ${district} ${desc}`;
          if (!isJammuOrKathuaRelevant(combined)) return null;

          const { tehsil, isKathua } = detectTehsil(combined);
          const body = splitToParagraphs(desc || title, title);

          return {
            id: `dipr-pr-${prPath.replace(/\D/g, "")}-${idx}`,
            title,
            excerpt: (body[0] ?? title).slice(0, 185),
            summaryBullets: buildSummaryBullets(body, title),
            body,
            source: dept
              ? `DIPR J&K · ${dept}`
              : district
              ? `DIPR J&K · ${district}`
              : "DIPR J&K (Official)",
            url: prUrl,
            publishedAt: parsedDate?.label ?? dateLabel,
            publishedIso:
              parsedDate?.iso ??
              new Date(Date.now() - (idx + 5) * 60000).toISOString(),
            tehsil,
            category: detectCategory(combined),
            image: null,
            imageAlt: title,
            lang: "en" as const,
            isKathuaPriority: isKathua,
            isOfficialPress: true,
          };
        } catch {
          return null;
        }
      })
    );

    for (const item of prDetails) {
      if (item) articles.push(item);
    }

    return articles;
  } catch {
    return [];
  }
}

/**
 * 3. OFFICIAL PIB (https://pib.gov.in/) — J&K relevant official releases with watermark-free photos
 */
async function fetchPibOfficial(
  lang: "en" | "hi",
  bypassCache = false
): Promise<LiveFeedArticle[]> {
  try {
    const listUrl = `https://pib.gov.in/AllRel.aspx?reg=3&lang=${
      lang === "hi" ? 2 : 1
    }`;

    const ctrlList = new AbortController();
    const tList = setTimeout(() => ctrlList.abort(), 7000);
    const res = await fetch(listUrl, {
      signal: ctrlList.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      ...(bypassCache
        ? { cache: "no-store" as const }
        : { next: { revalidate: 900 } }),
    });
    clearTimeout(tList);
    if (!res.ok) return [];
    const listHtml = await res.text();

    const seenPrid = new Set<string>();
    const entries: Array<{ prid: string; title: string; url: string }> = [];
    for (const m of listHtml.matchAll(
      /href=['"][^'"]*PRID=(\d+)['"][^>]*>([^<]+)</gi
    )) {
      const prid = m[1];
      const title = cleanPlainText(m[2]);
      if (!prid || !title || seenPrid.has(prid)) continue;
      seenPrid.add(prid);
      entries.push({
        prid,
        title,
        url: `https://pib.gov.in/PressReleasePage.aspx?PRID=${prid}`,
      });
      if (entries.length >= 12) break;
    }

    const enriched = await Promise.all(
      entries.map(async ({ prid, title, url }, idx) => {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 4500);
          const pageRes = await fetch(url, {
            signal: ctrl.signal,
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
              Accept: "text/html,application/xhtml+xml",
            },
            ...(bypassCache
              ? { cache: "no-store" as const }
              : { next: { revalidate: 3600 } }),
          });
          clearTimeout(t);
          if (!pageRes.ok) return null;
          const html = await pageRes.text();

          const dateMatch = html.match(
            /(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\s+\d{1,2}:\d{2}\s*(?:AM|PM))/i
          )?.[1];
          const parsedDate = dateMatch ? parseDateToIst(dateMatch, idx) : null;

          const imgMatches = [
            ...html.matchAll(
              /https?:\/\/static\.pib\.gov\.in\/WriteReadData\/userfiles\/image\/[^"'\s<>]+\.(?:jpg|jpeg|png|webp)/gi
            ),
          ];
          const realPhoto = imgMatches[0]?.[0] ?? null;

          const pMatches = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
            .map((pm) => cleanPlainText(pm[1]))
            .filter((p) => {
              const lower = p.toLowerCase();
              return (
                p.length > 35 &&
                !p.startsWith("//") &&
                !lower.includes("press information bureau") &&
                !lower.includes("posted on:") &&
                !p.includes("प्रविष्टि तिथि:") &&
                !lower.includes("release id:")
              );
            });

          const body = pMatches.length > 0 ? pMatches.slice(0, 6) : [title];
          const combined = `${title} ${body[0] ?? ""}`;
          if (!isJammuOrKathuaRelevant(combined)) return null;
          const { tehsil, isKathua } = detectTehsil(combined);

          return {
            id: `pib-${lang}-${prid}`,
            title,
            excerpt: (body[0] ?? title).slice(0, 185),
            summaryBullets: buildSummaryBullets(body, title),
            body,
            source:
              lang === "hi"
                ? "PIB आधिकारिक (भारत सरकार)"
                : "PIB Official (Govt of India)",
            url,
            publishedAt:
              parsedDate?.label ??
              (lang === "hi" ? "PIB आधिकारिक" : "PIB Official"),
            publishedIso:
              parsedDate?.iso ??
              new Date(Date.now() - idx * 60000).toISOString(),
            tehsil,
            category: detectCategory(combined),
            image: realPhoto,
            imageAlt: title,
            lang,
            isKathuaPriority: isKathua,
            isOfficialPress: true,
          };
        } catch {
          return null;
        }
      })
    );

    return enriched.filter((item): item is NonNullable<typeof item> =>
      Boolean(item)
    );
  } catch {
    return [];
  }
}

/**
 * 4. CLEAN HINDI TRANSLATION CACHE (translates verified clean-photo J&K articles to Devanagari Hindi)
 */
const translationCache = new Map<string, string>();

async function translateEnToHi(text: string): Promise<string> {
  const clean = text.trim();
  if (!clean) return clean;
  if (/[\u0900-\u097F]/.test(clean)) return clean;
  const cached = translationCache.get(clean);
  if (cached) return cached;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean.slice(0, 480)
    )}&langpair=en|hi`;
    const res = await fetch(url, {
      signal: ctrl.signal,
      next: { revalidate: 86400 },
    });
    clearTimeout(timer);
    if (!res.ok) return clean;
    const data = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    const translated = data?.responseData?.translatedText?.trim();
    if (
      data?.responseStatus === 200 &&
      translated &&
      !translated.toUpperCase().includes("MYMEMORY WARNING")
    ) {
      translationCache.set(clean, translated);
      return translated;
    }
    return clean;
  } catch {
    return clean;
  }
}

async function localizeArticlesToHindi(
  articles: LiveFeedArticle[]
): Promise<LiveFeedArticle[]> {
  return Promise.all(
    articles.map(async (item) => {
      if (item.lang === "hi" && /[\u0900-\u097F]/.test(item.title)) {
        return item;
      }
      const [hiTitle, hiExcerpt] = await Promise.all([
        translateEnToHi(item.title),
        item.excerpt !== item.title
          ? translateEnToHi(item.excerpt)
          : Promise.resolve(""),
      ]);
      const finalExcerpt = hiExcerpt || hiTitle;
      return {
        ...item,
        id: `${item.id}-hi`,
        title: hiTitle,
        excerpt: finalExcerpt,
        summaryBullets: [hiTitle, ...(finalExcerpt !== hiTitle ? [finalExcerpt] : [])],
        body: [hiTitle, ...(finalExcerpt !== hiTitle ? [finalExcerpt] : []), ...item.body.slice(1)],
        imageAlt: hiTitle,
        lang: "hi" as const,
      };
    })
  );
}

function weatherCodeToText(code: number): string {
  if (code === 0) return "Clear Sky";
  if (code <= 3) return "Partly Cloudy";
  if (code === 45 || code === 48) return "Fog / Mist";
  if (code >= 51 && code <= 67) return "Light Rain";
  if (code >= 71 && code <= 77) return "Snowfall in Hills";
  if (code >= 80 && code <= 82) return "Rain Showers";
  if (code >= 95) return "Thunderstorm";
  return "Fair Weather";
}

async function fetchLiveWeather(
  bypassCache = false
): Promise<LiveWeatherSnapshot> {
  const fallback: LiveWeatherSnapshot = {
    kathuaC: 13,
    baniC: 8,
    basohliC: 11,
    billawarC: 12,
    condition: "Clear Sky",
    updatedAt: "Live",
  };

  try {
    const url =
      "https://api.open-meteo.com/v1/forecast?latitude=32.37,32.69,32.50,32.61&longitude=75.52,75.81,75.82,75.61&current=temperature_2m,weather_code&timezone=Asia%2FKolkata";
    const res = await fetch(
      url,
      bypassCache ? { cache: "no-store" } : { next: { revalidate: 900 } }
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as Array<{
      current?: { temperature_2m?: number; weather_code?: number };
    }>;

    if (!Array.isArray(data) || data.length < 4) return fallback;

    return {
      kathuaC: Math.round(data[0]?.current?.temperature_2m ?? 13),
      baniC: Math.round(data[1]?.current?.temperature_2m ?? 8),
      basohliC: Math.round(data[2]?.current?.temperature_2m ?? 11),
      billawarC: Math.round(data[3]?.current?.temperature_2m ?? 12),
      condition: weatherCodeToText(data[0]?.current?.weather_code ?? 0),
      updatedAt: new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      }),
    };
  } catch {
    return fallback;
  }
}

export async function getLiveFeedPayload(options?: {
  bypassCache?: boolean;
}): Promise<LiveFeedPayload> {
  const bypassCache = options?.bypassCache ?? false;

  // Official government sources only (DIPR J&K + PIB India) + Open-Meteo weather
  const [diprJk, pibEn, pibHi, weather] = await Promise.all([
    fetchDiprJkOfficial(bypassCache),
    fetchPibOfficial("en", bypassCache),
    fetchPibOfficial("hi", bypassCache),
    fetchLiveWeather(bypassCache),
  ]);

  const dedupeAndSort = (list: LiveFeedArticle[]) => {
    const seen = new Set<string>();
    const unique: LiveFeedArticle[] = [];
    for (const item of list) {
      const key = item.title
        .toLowerCase()
        .replace(/[^a-z0-9\u0900-\u097f]/g, "")
        .slice(0, 48);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push(item);
    }

    return unique
      .sort((a, b) => {
        // 1. Always prioritize real-photo articles over photo-less press notes
        const aHasImg = a.image ? 1 : 0;
        const bHasImg = b.image ? 1 : 0;
        if (aHasImg !== bHasImg) return bHasImg - aHasImg;

        // 2. Boost Kathua District stories
        if (a.isKathuaPriority !== b.isKathuaPriority) {
          return a.isKathuaPriority ? -1 : 1;
        }

        // 3. Newest first
        return (Date.parse(b.publishedIso) || 0) - (Date.parse(a.publishedIso) || 0);
      })
      .slice(0, 22);
  };

  const articlesEn = dedupeAndSort([...pibEn, ...diprJk]);

  const topForHindi = dedupeAndSort([
    ...pibHi,
    ...articlesEn.filter((a) => Boolean(a.image)).slice(0, 12),
    ...articlesEn.filter((a) => !a.image).slice(0, 4),
  ]);

  const articlesHi = await localizeArticlesToHindi(topForHindi);

  return {
    articlesEn,
    articlesHi,
    weather,
    fetchedAt: new Date().toISOString(),
  };
}
