"use client";

import { useEffect, useState } from "react";
import type {
  CitizenIssue,
  EmergencyContact,
  FactCheckItem,
  PowerAlert,
  UtilityStatus,
} from "@/lib/kathua-data";
import type { LiveFeedArticle } from "@/lib/live-feeds";

interface DbPostRow {
  id: string;
  slug?: string | null;
  title: string;
  excerpt: string;
  summary_bullets?: string[];
  body: string[];
  source: string;
  url: string;
  tehsil: string;
  category: string;
  image_url: string | null;
  lang: "en" | "hi";
  is_official: boolean;
  is_kathua_priority?: boolean;
  status?: "draft" | "published" | "scheduled";
  scheduled_at?: string | null;
  published_at: string;
  updated_at?: string;
}

export interface DbUtilityRow {
  id: string;
  label: string;
  label_hi?: string;
  area: string;
  area_hi?: string;
  status: UtilityStatus["status"];
  detail?: string;
  detail_hi?: string;
  sort_order?: number;
  updated_at?: string;
}

interface DbIssueRow {
  id: string;
  title: string;
  tehsil: CitizenIssue["tehsil"];
  location: string;
  category?: string;
  summary?: string;
  image_url?: string | null;
  status: CitizenIssue["status"];
  created_at?: string;
}

export interface DbFactCheckRow {
  id: string;
  claim: string;
  claim_hi?: string;
  verdict: FactCheckItem["verdict"];
  explanation: string;
  explanation_hi?: string;
  verified_by: string;
  verified_by_hi?: string;
  is_active: boolean;
  sort_order?: number;
  updated_at?: string;
}

export interface DbPowerAlertRow {
  id: string;
  feeder: string;
  feeder_hi?: string;
  areas: string;
  areas_hi?: string;
  timing: string;
  timing_hi?: string;
  reason: string;
  reason_hi?: string;
  is_active: boolean;
  sort_order?: number;
  updated_at?: string;
}

export interface DbEmergencyContactRow {
  id: string;
  name: string;
  name_hi?: string;
  department: string;
  department_hi?: string;
  phone: string;
  note: string;
  note_hi?: string;
  sort_order?: number;
  updated_at?: string;
}

interface SiteDataPayload {
  configured: boolean;
  factChecks: DbFactCheckRow[];
  powerAlerts: DbPowerAlertRow[];
  emergencyContacts: DbEmergencyContactRow[];
}

// Module-level deduplication & 60s client cache so multiple components
// (e.g. AppShell ticker + HomeFeedClient / UtilityPage) never fire duplicate API calls.
const CACHE_TTL_MS = 60_000;

let cachedPosts: { data: LiveFeedArticle[]; ts: number } | null = null;
let inflightPosts: Promise<LiveFeedArticle[]> | null = null;

let cachedUtilities: {
  configured: boolean;
  data: DbUtilityRow[];
  ts: number;
} | null = null;
let inflightUtilities: Promise<{
  configured: boolean;
  data: DbUtilityRow[];
}> | null = null;

let cachedIssues: {
  configured: boolean;
  data: DbIssueRow[];
  ts: number;
} | null = null;
let inflightIssues: Promise<{
  configured: boolean;
  data: DbIssueRow[];
}> | null = null;

let cachedSiteData: { data: SiteDataPayload; ts: number } | null = null;
let inflightSiteData: Promise<SiteDataPayload> | null = null;

const EMPTY_SITE_DATA: SiteDataPayload = {
  configured: false,
  factChecks: [],
  powerAlerts: [],
  emergencyContacts: [],
};

export function mapDbPostToArticle(row: DbPostRow): LiveFeedArticle {
  const safeSlug = row.slug || undefined;
  return {
    id: row.id,
    slug: safeSlug,
    title: row.title,
    excerpt: row.excerpt || row.body?.[0] || row.title,
    summaryBullets: Array.isArray(row.summary_bullets)
      ? row.summary_bullets
      : row.body?.slice(0, 3) ?? [],
    body: Array.isArray(row.body) ? row.body : [row.title],
    source: row.source || "DIPR J&K (Official)",
    url: safeSlug ? `/news/${safeSlug}` : row.url || "/",
    publishedAt: new Date(row.published_at).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    }),
    publishedIso: row.published_at,
    updatedAt: row.updated_at,
    status: row.status,
    scheduledAt: row.scheduled_at ?? null,
    tehsil: (row.tehsil || "Kathua City") as LiveFeedArticle["tehsil"],
    category: (row.category || "Administration") as LiveFeedArticle["category"],
    image: row.image_url,
    imageAlt: row.title,
    lang: row.lang === "hi" ? "hi" : "en",
    isKathuaPriority: row.is_kathua_priority ?? true,
    isOfficialPress: row.is_official ?? true,
  };
}

function fetchPostsOnce(): Promise<LiveFeedArticle[]> {
  if (cachedPosts && Date.now() - cachedPosts.ts < CACHE_TTL_MS) {
    return Promise.resolve(cachedPosts.data);
  }
  if (!inflightPosts) {
    inflightPosts = fetch("/api/admin/posts")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const list =
          data?.configured && Array.isArray(data.posts)
            ? data.posts.map((row: DbPostRow) => mapDbPostToArticle(row))
            : [];
        cachedPosts = { data: list, ts: Date.now() };
        return list;
      })
      .catch(() => cachedPosts?.data ?? [])
      .finally(() => {
        inflightPosts = null;
      });
  }
  return inflightPosts;
}

function fetchUtilitiesOnce(): Promise<{
  configured: boolean;
  data: DbUtilityRow[];
}> {
  if (cachedUtilities && Date.now() - cachedUtilities.ts < CACHE_TTL_MS) {
    return Promise.resolve({
      configured: cachedUtilities.configured,
      data: cachedUtilities.data,
    });
  }
  if (!inflightUtilities) {
    inflightUtilities = fetch("/api/admin/utilities")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const configured = Boolean(data?.configured);
        const list =
          configured && Array.isArray(data.utilities)
            ? (data.utilities as DbUtilityRow[])
            : [];
        cachedUtilities = { configured, data: list, ts: Date.now() };
        return { configured, data: list };
      })
      .catch(() => ({
        configured: cachedUtilities?.configured ?? false,
        data: cachedUtilities?.data ?? [],
      }))
      .finally(() => {
        inflightUtilities = null;
      });
  }
  return inflightUtilities;
}

function fetchIssuesOnce(): Promise<{
  configured: boolean;
  data: DbIssueRow[];
}> {
  if (cachedIssues && Date.now() - cachedIssues.ts < CACHE_TTL_MS) {
    return Promise.resolve({
      configured: cachedIssues.configured,
      data: cachedIssues.data,
    });
  }
  if (!inflightIssues) {
    inflightIssues = fetch("/api/admin/issues")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const configured = Boolean(data?.configured);
        const list =
          configured && Array.isArray(data.issues)
            ? (data.issues as DbIssueRow[])
            : [];
        cachedIssues = { configured, data: list, ts: Date.now() };
        return { configured, data: list };
      })
      .catch(() => ({
        configured: cachedIssues?.configured ?? false,
        data: cachedIssues?.data ?? [],
      }))
      .finally(() => {
        inflightIssues = null;
      });
  }
  return inflightIssues;
}

function fetchSiteDataOnce(): Promise<SiteDataPayload> {
  if (cachedSiteData && Date.now() - cachedSiteData.ts < CACHE_TTL_MS) {
    return Promise.resolve(cachedSiteData.data);
  }
  if (!inflightSiteData) {
    inflightSiteData = fetch("/api/admin/site-data")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const payload: SiteDataPayload = data?.configured
          ? {
              configured: true,
              factChecks: Array.isArray(data.factChecks) ? data.factChecks : [],
              powerAlerts: Array.isArray(data.powerAlerts)
                ? data.powerAlerts
                : [],
              emergencyContacts: Array.isArray(data.emergencyContacts)
                ? data.emergencyContacts
                : [],
            }
          : EMPTY_SITE_DATA;
        cachedSiteData = { data: payload, ts: Date.now() };
        return payload;
      })
      .catch(() => cachedSiteData?.data ?? EMPTY_SITE_DATA)
      .finally(() => {
        inflightSiteData = null;
      });
  }
  return inflightSiteData;
}

export function usePublicPosts() {
  const [posts, setPosts] = useState<LiveFeedArticle[]>(
    () => cachedPosts?.data ?? []
  );

  useEffect(() => {
    let active = true;
    void fetchPostsOnce().then((list) => {
      if (active) setPosts(list);
    });
    return () => {
      active = false;
    };
  }, []);

  return posts;
}

export function usePublicUtilities(
  baseUtilities: UtilityStatus[],
  lang: "en" | "hi" = "en"
) {
  const [state, setState] = useState<{
    configured: boolean;
    data: DbUtilityRow[];
  }>(() => ({
    configured: cachedUtilities?.configured ?? false,
    data: cachedUtilities?.data ?? [],
  }));

  useEffect(() => {
    let active = true;
    void fetchUtilitiesOnce().then((res) => {
      if (active) setState(res);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!state.configured || state.data.length === 0) return baseUtilities;

  return state.data.map((db) => {
    const fallback = baseUtilities.find((item) => item.id === db.id);
    const label =
      lang === "hi"
        ? db.label_hi || fallback?.label || db.label
        : db.label || fallback?.label || db.id;
    const area =
      lang === "hi"
        ? db.area_hi || fallback?.area || db.area
        : db.area || fallback?.area || "Kathua";
    const detail =
      lang === "hi"
        ? db.detail_hi || fallback?.detail || db.detail || ""
        : db.detail || fallback?.detail || "";

    return {
      id: db.id,
      label,
      area,
      status: db.status,
      detail,
      updatedAt: db.updated_at
        ? new Date(db.updated_at).toLocaleString(
            lang === "hi" ? "hi-IN" : "en-IN",
            {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
              day: "numeric",
              month: "short",
            }
          )
        : fallback?.updatedAt ?? "Live",
    };
  });
}

export function usePublicIssues(lang: "en" | "hi" = "en") {
  const [state, setState] = useState<{
    configured: boolean;
    data: DbIssueRow[];
  }>(() => ({
    configured: cachedIssues?.configured ?? false,
    data: cachedIssues?.data ?? [],
  }));

  useEffect(() => {
    let active = true;
    void fetchIssuesOnce().then((res) => {
      if (active) setState(res);
    });
    return () => {
      active = false;
    };
  }, []);

  const dbIssues: CitizenIssue[] = state.data.map((row) => ({
    id: row.id,
    title: row.title,
    tehsil: row.tehsil,
    category: row.category || (lang === "hi" ? "नागरिक मुद्दा" : "Civic"),
    location: row.location,
    summary: row.summary || "",
    imageUrl: row.image_url ?? null,
    status: row.status,
    reportedBy: lang === "hi" ? "कठुआ नागरिक" : "Kathua Citizen",
    reportedAt: row.created_at
      ? new Date(row.created_at).toLocaleDateString(
          lang === "hi" ? "hi-IN" : "en-IN",
          { day: "numeric", month: "short" }
        )
      : lang === "hi"
      ? "हाल ही में"
      : "Recent",
  }));

  const prependIssue = (issue: {
    id: string;
    title: string;
    tehsil: CitizenIssue["tehsil"];
    location: string;
    category?: string;
    summary?: string;
  }) => {
    const row: DbIssueRow = {
      ...issue,
      status: "Reported",
      created_at: new Date().toISOString(),
    };
    setState((prev) => {
      const next = [row, ...prev.data];
      cachedIssues = {
        configured: prev.configured,
        data: next,
        ts: Date.now(),
      };
      return { configured: prev.configured, data: next };
    });
  };

  return { dbConfigured: state.configured, dbIssues, prependIssue };
}

export function usePublicSiteData(
  lang: "en" | "hi",
  fallbacks: {
    factChecks: FactCheckItem[];
    powerAlerts: PowerAlert[];
    contacts: EmergencyContact[];
  }
) {
  const [payload, setPayload] = useState<SiteDataPayload>(
    () => cachedSiteData?.data ?? EMPTY_SITE_DATA
  );

  useEffect(() => {
    let active = true;
    void fetchSiteDataOnce().then((res) => {
      if (active) setPayload(res);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!payload.configured) {
    return { configured: false, ...fallbacks };
  }

  const factChecks: FactCheckItem[] = payload.factChecks.map((f) => ({
    id: f.id,
    claim: lang === "hi" ? f.claim_hi || f.claim : f.claim,
    verdict: f.verdict,
    explanation:
      lang === "hi" ? f.explanation_hi || f.explanation : f.explanation,
    verifiedBy:
      lang === "hi" ? f.verified_by_hi || f.verified_by : f.verified_by,
  }));

  const powerAlerts: PowerAlert[] = payload.powerAlerts.map((p) => ({
    feeder: lang === "hi" ? p.feeder_hi || p.feeder : p.feeder,
    areas: lang === "hi" ? p.areas_hi || p.areas : p.areas,
    timing: lang === "hi" ? p.timing_hi || p.timing : p.timing,
    reason: lang === "hi" ? p.reason_hi || p.reason : p.reason,
  }));

  const contacts: EmergencyContact[] =
    payload.emergencyContacts.length > 0
      ? payload.emergencyContacts.map((c) => ({
          name: lang === "hi" ? c.name_hi || c.name : c.name,
          department:
            lang === "hi" ? c.department_hi || c.department : c.department,
          phone: c.phone,
          note: lang === "hi" ? c.note_hi || c.note : c.note,
        }))
      : fallbacks.contacts;

  return {
    configured: true,
    factChecks,
    powerAlerts,
    contacts,
  };
}
