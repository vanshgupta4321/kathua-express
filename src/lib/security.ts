import { NextResponse } from "next/server";

/**
 * Safely validates post-login redirect targets.
 * Blocks protocol-relative URLs (//evil.com), backslash variants, control chars,
 * and external schemes so redirects always remain inside this app.
 */
export function sanitizeNextPath(
  raw?: string | null,
  fallback = "/admin"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) return fallback;

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * CSRF / Cross-Origin guard for state-changing Route Handlers.
 * Rejects requests whose Origin doesn't match the current host (or NEXT_PUBLIC_SITE_URL)
 * and browser requests marked Sec-Fetch-Site: cross-site.
 */
export function validateSameOrigin(request: Request): NextResponse | null {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return NextResponse.json(
      { error: "Cross-site requests are not allowed." },
      { status: 403 }
    );
  }

  const origin = request.headers.get("origin");
  if (!origin) return null;

  const allowedHosts = new Set<string>();
  const reqHost = request.headers.get("host")?.toLowerCase();
  if (reqHost) allowedHosts.add(reqHost);

  const fwdHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (fwdHost) allowedHosts.add(fwdHost);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      allowedHosts.add(new URL(siteUrl).host.toLowerCase());
    } catch {
      // Ignore malformed env var
    }
  }

  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (!allowedHosts.has(originHost)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  return null;
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

interface RateLimitBucket {
  timestamps: number[];
}

const MAX_BUCKETS = 2000;
const buckets = new Map<string, RateLimitBucket>();

function pruneExpiredBuckets(now: number, maxWindowMs: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [k, v] of buckets.entries()) {
    const fresh = v.timestamps.filter((t) => now - t < maxWindowMs);
    if (fresh.length === 0) buckets.delete(k);
    else v.timestamps = fresh;
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
  backend: "upstash" | "memory";
}

/**
 * In-memory sliding-window rate limiter (defense-in-depth for single-instance
 * & local environments; pair with Upstash Redis / Vercel Firewall for global limits).
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  pruneExpiredBuckets(now, windowMs);

  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSec, backend: "memory" };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSec: 0,
    backend: "memory",
  };
}

export function isDistributedRateLimitConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

/**
 * Distributed fixed-window rate limiter backed by Upstash Redis REST API
 * (zero extra dependencies). Uses an atomic pipeline (INCR + PEXPIRE NX + PTTL).
 * Falls back cleanly to in-memory limiting when Upstash env vars are absent or
 * temporarily unreachable, reporting which backend enforced the decision.
 */
export async function checkDistributedRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    return checkRateLimit(key, limit, windowMs);
  }

  const redisKey = `tke:rl:${key}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PEXPIRE", redisKey, windowMs, "NX"],
        ["PTTL", redisKey],
      ]),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return checkRateLimit(key, limit, windowMs);
    }

    const data = (await res.json().catch(() => null)) as Array<{
      result?: unknown;
      error?: string;
    }> | null;

    const count = Number(data?.[0]?.result);
    const pttl = Number(data?.[2]?.result);
    if (!Number.isFinite(count) || data?.[0]?.error) {
      return checkRateLimit(key, limit, windowMs);
    }

    const retryAfterSec =
      Number.isFinite(pttl) && pttl > 0
        ? Math.max(1, Math.ceil(pttl / 1000))
        : Math.max(1, Math.ceil(windowMs / 1000));

    if (count > limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec,
        backend: "upstash",
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, limit - count),
      retryAfterSec: 0,
      backend: "upstash",
    };
  } catch {
    return checkRateLimit(key, limit, windowMs);
  } finally {
    clearTimeout(timeout);
  }
}

const ALLOWED_IMAGE_MIME: Record<string, { ext: string; mime: string }> = {
  "image/jpeg": { ext: "jpg", mime: "image/jpeg" },
  "image/png": { ext: "png", mime: "image/png" },
  "image/webp": { ext: "webp", mime: "image/webp" },
};

const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

function sniffImageMime(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export async function validateImageUpload(
  file: File,
  maxBytes: number
): Promise<
  | { ok: true; buffer: Buffer; ext: string; mime: string }
  | { ok: false; error: string; status: number }
> {
  if (file.size <= 0) {
    return { ok: false, error: "Image file is empty.", status: 400 };
  }
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `Image must be ${Math.round(maxBytes / (1024 * 1024))} MB or smaller.`,
      status: 413,
    };
  }

  const declared = ALLOWED_IMAGE_MIME[file.type];
  if (!declared) {
    return {
      ok: false,
      error: "Only JPEG, PNG, or WEBP images are allowed.",
      status: 400,
    };
  }

  const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (rawExt && !ALLOWED_EXTENSIONS.has(rawExt)) {
    return {
      ok: false,
      error: "Invalid image file extension.",
      status: 400,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const detectedMime = sniffImageMime(buffer.subarray(0, 16));

  if (!detectedMime || detectedMime !== declared.mime) {
    return {
      ok: false,
      error: "File contents do not match a valid JPEG, PNG, or WEBP image.",
      status: 400,
    };
  }

  return {
    ok: true,
    buffer,
    ext: ALLOWED_IMAGE_MIME[detectedMime].ext,
    mime: detectedMime,
  };
}
