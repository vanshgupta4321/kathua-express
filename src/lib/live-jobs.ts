export type LiveJobType =
  | "Kathua Local"
  | "JKSSB / Govt"
  | "Medical / GMC"
  | "Admit Card / Result"
  | "J&K Recruitment";

export interface LiveJobItem {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  publishedIso: string;
  location: string;
  type: LiveJobType;
  isKathuaPriority: boolean;
  lang: "en" | "hi";
}

export interface LiveJobsPayload {
  jobsEn: LiveJobItem[];
  jobsHi: LiveJobItem[];
  fetchedAt: string;
}

const NOISE_PATTERN =
  /\b(scam|cheating|racket|protest|protests|row|stir|arrested|held|probe|politics|controversy|paper leak|fir|accused|murder|crime|accident|terror|march|candle|demand|demanding|demandig|strike|dharna|rally|memorandum|assurances|deserve|short of hands|battles|fraud|forgery|fake|suspended)\b|घोटाल|विवाद|सियासत|प्रदर्शन|हंगामा|आरोप|गिरफ्तार|हत्या|आंदोलन|हड़ताल|भूख हड़ताल|हेराफेरी|फर्जीवाड़ा|मांग|उम्र कम|धोखाधड़ी/i;

const JOB_SIGNAL_PATTERN =
  /\b(recruit|recruitment|vacancy|vacancies|post|posts|jobs?|apply|application|notification|walk-in|interview|admit card|result|merit list|selection list|jkssb|jkpsc|apprentice|constable|lecturer|teacher|nurse|doctor|faculty|hiring|employment)\b|भर्ती|नौकरी|रिक्ति|पदों|आवेदन|अधिसूचना|एडमिट कार्ड|रिजल्ट|चयन/i;

function decodeXml(str: string): string {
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
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatRelativeTime(iso: string, lang: "en" | "hi"): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return lang === "hi" ? "ताज़ा" : "Recent";
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) {
    return lang === "hi" ? `${diffMin} मिनट पहले` : `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === "hi" ? `${diffHr} घंटे पहले` : `${diffHr}h ago`;
  }
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay <= 7) {
    return lang === "hi" ? `${diffDay} दिन पहले` : `${diffDay}d ago`;
  }
  return new Date(ts).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
  });
}

function classifyJob(title: string, lang: "en" | "hi"): {
  type: LiveJobType;
  location: string;
  isKathuaPriority: boolean;
} {
  const lower = title.toLowerCase();
  const isKathua =
    /kathua|hiranagar|billawar|basohli|bani|lakhanpur|कठुआ|हीरानगर|बिलावर|बसोहली|बनी/.test(
      lower
    );

  let location = lang === "hi" ? "जम्मू-कश्मीर" : "Jammu & Kashmir";
  if (isKathua) {
    location = lang === "hi" ? "कठुआ, जम्मू-कश्मीर" : "Kathua, J&K";
  } else if (/jammu|जम्मू/.test(lower)) {
    location = lang === "hi" ? "जम्मू क्षेत्र" : "Jammu Division";
  }

  let type: LiveJobType = "J&K Recruitment";
  if (/admit card|result|merit list|selection list|answer key|एडमिट कार्ड|रिजल्ट/.test(lower)) {
    type = "Admit Card / Result";
  } else if (
    /gmc|aiims|hospital|medical|nurse|doctor|paramedical|health|mbbs|चिकित्सा|अस्पताल|नर्स/.test(
      lower
    )
  ) {
    type = "Medical / GMC";
  } else if (isKathua) {
    type = "Kathua Local";
  } else if (/jkssb|jkpsc|govt|government|police|constable|ssc|railway|bank|सरकारी/.test(lower)) {
    type = "JKSSB / Govt";
  }

  return { type, location, isKathuaPriority: isKathua };
}

async function fetchGoogleJobsRss(
  rssUrl: string,
  lang: "en" | "hi"
): Promise<LiveJobItem[]> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(rssUrl, {
      signal: ctrl.signal,
      headers: { "User-Agent": "Mozilla/5.0" },
      next: { revalidate: 900 },
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const xml = await res.text();
    const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    const items: LiveJobItem[] = [];

    for (let i = 0; i < matches.length; i++) {
      const block = matches[i][1];
      const rawTitle = decodeXml(
        block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""
      );
      const url = decodeXml(
        block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? ""
      );
      const pubDate = decodeXml(
        block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? ""
      );
      const sourceTag = decodeXml(
        block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? ""
      );

      if (!rawTitle || !url) continue;

      // Strip trailing " - Source Name" from Google News titles
      let title = rawTitle;
      let source = sourceTag || (lang === "hi" ? "लाइव जॉब अलर्ट" : "Live Job Alert");
      const dashIdx = rawTitle.lastIndexOf(" - ");
      if (dashIdx > 20) {
        title = rawTitle.slice(0, dashIdx).trim();
        if (!sourceTag) {
          source = rawTitle.slice(dashIdx + 3).trim();
        }
      }

      if (NOISE_PATTERN.test(title)) continue;
      if (!JOB_SIGNAL_PATTERN.test(title)) continue;

      const parsedTs = Date.parse(pubDate);
      const publishedIso = Number.isNaN(parsedTs)
        ? new Date().toISOString()
        : new Date(parsedTs).toISOString();

      const { type, location, isKathuaPriority } = classifyJob(title, lang);

      const hash = Math.abs(
        title.split("").reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
      );

      items.push({
        id: `job-${lang}-${hash}-${i}`,
        title,
        source,
        url,
        publishedAt: formatRelativeTime(publishedIso, lang),
        publishedIso,
        location,
        type,
        isKathuaPriority,
        lang,
      });
    }

    return items;
  } catch {
    return [];
  }
}

function dedupeAndSort(items: LiveJobItem[]): LiveJobItem[] {
  const seen = new Set<string>();
  const unique: LiveJobItem[] = [];

  for (const item of items) {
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
      if (a.isKathuaPriority !== b.isKathuaPriority) {
        return a.isKathuaPriority ? -1 : 1;
      }
      return Date.parse(b.publishedIso) - Date.parse(a.publishedIso);
    })
    .slice(0, 18);
}

export async function getLiveJobsPayload(): Promise<LiveJobsPayload> {
  const enUrls = [
    'https://news.google.com/rss/search?q=("JKSSB"+OR+"JKPSC"+OR+"GMC+Kathua"+OR+"Kathua")+("posts"+OR+"vacancies"+OR+"apply+online"+OR+"walk-in"+OR+"notification"+OR+"recruitment")+when:45d&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=("Jammu+Kashmir"+OR+"J%26K")+("recruitment"+OR+"vacancies"+OR+"admit+card"+OR+"walk-in+interview")+("apply"+OR+"posts"+OR+"notification")+when:30d&hl=en-IN&gl=IN&ceid=IN:en',
  ];

  const hiUrls = [
    'https://news.google.com/rss/search?q=(JKSSB+OR+JKPSC+OR+कठुआ+OR+"जम्मू+कश्मीर")+(भर्ती+OR+नौकरी+OR+रिक्तियां+OR+"पदों+पर")+when:45d&hl=hi&gl=IN&ceid=IN:hi',
  ];

  const [enA, enB, hiA] = await Promise.all([
    fetchGoogleJobsRss(enUrls[0], "en"),
    fetchGoogleJobsRss(enUrls[1], "en"),
    fetchGoogleJobsRss(hiUrls[0], "hi"),
  ]);

  const jobsEn = dedupeAndSort([...enA, ...enB]);
  const jobsHi = hiA.length > 0 ? dedupeAndSort(hiA) : jobsEn.slice(0, 6);

  return {
    jobsEn,
    jobsHi,
    fetchedAt: new Date().toISOString(),
  };
}
