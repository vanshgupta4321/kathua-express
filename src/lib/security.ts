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

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_REGEX =
  /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::(?:[0-9a-fA-F]{1,4}:){0,5}[0-9a-fA-F]{1,4}$|^(?:[0-9a-fA-F]{1,4}:){1,6}:(?:[0-9a-fA-F]{1,4}:){0,4}[0-9a-fA-F]{1,4}$|^(?:[0-9a-fA-F]{1,4}:){1,7}:$/;

function normalizeValidIp(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^\[|\]$/g, "").toLowerCase();
  if (!trimmed || trimmed.length > 45) return null;
  if (IPV4_REGEX.test(trimmed)) return trimmed;
  if (trimmed.startsWith("::ffff:") && IPV4_REGEX.test(trimmed.slice(7))) {
    return trimmed.slice(7);
  }
  if (IPV6_REGEX.test(trimmed)) return trimmed;
  return null;
}

function pickRightmostValidIp(headerValue?: string | null): string | null {
  if (!headerValue) return null;
  const parts = headerValue.split(",");
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const ip = normalizeValidIp(parts[i]);
    if (ip) return ip;
  }
  return null;
}

/**
 * Extracts client IP safely without trusting attacker-prepended X-Forwarded-For entries:
 * 1. x-vercel-forwarded-for (overwritten by Vercel edge proxy; rightmost valid hop)
 * 2. x-real-ip (overwritten by Vercel / standard reverse proxies)
 * 3. x-forwarded-for (rightmost valid hop appended by trusted ingress, never index 0)
 * 4. "unknown" shared bucket so invalid/missing headers cannot rotate rate-limit keys
 */
export function getClientIp(request: Request): string {
  const vercelIp = pickRightmostValidIp(
    request.headers.get("x-vercel-forwarded-for")
  );
  if (vercelIp) return vercelIp;

  const realIp = normalizeValidIp(request.headers.get("x-real-ip"));
  if (realIp) return realIp;

  const xffRightmost = pickRightmostValidIp(
    request.headers.get("x-forwarded-for")
  );
  if (xffRightmost) return xffRightmost;

  return "unknown";
}

interface RateLimitBucket {
  timestamps: number[];
}

const MAX_BUCKETS = 2000;
const buckets = new Map<string, RateLimitBucket>();
let loggedUnconfiguredWarning = false;

function pruneExpiredBuckets(now: number, maxWindowMs: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [k, v] of buckets.entries()) {
    const fresh = v.timestamps.filter((t) => now - t < maxWindowMs);
    if (fresh.length === 0) buckets.delete(k);
    else v.timestamps = fresh;
  }
}

export type RateLimitBackend =
  | "upstash"
  | "memory"
  | "memory-unconfigured"
  | "memory-degraded"
  | "fail-closed";

export type RateLimitDegradedReason =
  | "not_configured"
  | "upstash_http_error"
  | "upstash_pipeline_error"
  | "upstash_missing_ttl"
  | "upstash_timeout"
  | "upstash_network_error";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
  backend: RateLimitBackend;
  degraded: boolean;
  reason?: RateLimitDegradedReason;
}

export interface DistributedRateLimitOptions {
  /** Return 503-signal failure when Redis is configured but unreachable/erroring. */
  failClosedOnError?: boolean;
  /** Override fetch implementation for unit tests. */
  fetchImpl?: typeof fetch;
  /** Request timeout in ms (default 2500). */
  timeoutMs?: number;
}

function logRateLimitEvent(
  level: "warn" | "error",
  payload: {
    event: string;
    scope: string;
    reason: RateLimitDegradedReason;
    backend: RateLimitBackend;
    httpStatus?: number;
  }
) {
  // Never log tokens, full Redis URLs, or raw client IP addresses
  const line = JSON.stringify({
    level,
    ts: new Date().toISOString(),
    ...payload,
  });
  if (level === "error") console.error(line);
  else console.warn(line);
}

/**
 * In-memory sliding-window rate limiter (defense-in-depth for single-instance
 * & local environments; NOT equivalent to distributed Redis protection).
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
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
      backend: "memory",
      degraded: true,
    };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSec: 0,
    backend: "memory",
    degraded: true,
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
 * (zero extra dependencies). Validates INCR, PEXPIRE, and PTTL pipeline results.
 *
 * Production fallback strategy (never silently disguised as distributed):
 * - If Upstash env vars are unset: emits a single structured warning per process
 *   and enforces in-memory limits tagged `backend: "memory-unconfigured"`.
 * - If Upstash is configured but fails (HTTP error, command error, missing TTL,
 *   timeout, network error): logs a structured error (no secrets/PII) and either
 *   fails closed (`backend: "fail-closed"`) when `failClosedOnError` /
 *   `RATE_LIMIT_FAIL_CLOSED=true` is enabled, or enforces a stricter 50%
 *   per-instance emergency limit tagged `backend: "memory-degraded"`.
 */
export async function checkDistributedRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  options?: DistributedRateLimitOptions
): Promise<RateLimitResult> {
  const scope = key.split(":")[0] || "unknown";
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    if (!loggedUnconfiguredWarning) {
      loggedUnconfiguredWarning = true;
      logRateLimitEvent("warn", {
        event: "rate_limit_unconfigured",
        scope,
        reason: "not_configured",
        backend: "memory-unconfigured",
      });
    }
    const local = checkRateLimit(key, limit, windowMs);
    return {
      ...local,
      backend: "memory-unconfigured",
      degraded: true,
      reason: "not_configured",
    };
  }

  const doFetch = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 2500;
  const failClosed =
    options?.failClosedOnError === true ||
    process.env.RATE_LIMIT_FAIL_CLOSED === "true";

  const handleFailure = (
    reason: RateLimitDegradedReason,
    httpStatus?: number
  ): RateLimitResult => {
    const backend: RateLimitBackend = failClosed
      ? "fail-closed"
      : "memory-degraded";
    logRateLimitEvent("error", {
      event: "rate_limit_degraded",
      scope,
      reason,
      backend,
      ...(httpStatus !== undefined ? { httpStatus } : {}),
    });

    if (failClosed) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: 30,
        backend: "fail-closed",
        degraded: true,
        reason,
      };
    }

    // Stricter per-instance emergency limit while Redis is unreachable
    const emergencyLimit = Math.max(1, Math.ceil(limit / 2));
    const fallback = checkRateLimit(`degraded:${key}`, emergencyLimit, windowMs);
    return {
      ...fallback,
      backend: "memory-degraded",
      degraded: true,
      reason,
    };
  };

  const redisKey = `tke:rl:${key}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await doFetch(`${url}/pipeline`, {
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
      return handleFailure("upstash_http_error", res.status);
    }

    const data = (await res.json().catch(() => null)) as Array<{
      result?: unknown;
      error?: string;
    }> | null;

    if (!Array.isArray(data) || data.length < 3) {
      return handleFailure("upstash_pipeline_error");
    }

    const [incrRes, pexpireRes, pttlRes] = data;
    if (incrRes?.error || pexpireRes?.error || pttlRes?.error) {
      return handleFailure("upstash_pipeline_error");
    }

    const count = Number(incrRes?.result);
    const pttl = Number(pttlRes?.result);
    if (!Number.isInteger(count) || count < 1) {
      return handleFailure("upstash_pipeline_error");
    }

    if (!Number.isFinite(pttl) || pttl === -2) {
      return handleFailure("upstash_missing_ttl");
    }

    // Repair keys that somehow lost their expiry so they never persist forever
    let effectivePttl = pttl;
    if (pttl === -1) {
      effectivePttl = windowMs;
      logRateLimitEvent("warn", {
        event: "rate_limit_ttl_repaired",
        scope,
        reason: "upstash_missing_ttl",
        backend: "upstash",
      });
      void doFetch(`${url}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([["PEXPIRE", redisKey, windowMs]]),
        cache: "no-store",
      }).catch(() => {});
    }

    const retryAfterSec = Math.max(1, Math.ceil(effectivePttl / 1000));

    if (count > limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec,
        backend: "upstash",
        degraded: false,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, limit - count),
      retryAfterSec: 0,
      backend: "upstash",
      degraded: false,
    };
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "AbortError" || err.name === "TimeoutError");
    return handleFailure(
      isTimeout ? "upstash_timeout" : "upstash_network_error"
    );
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Reads a request body while strictly enforcing a byte cap BEFORE buffering
 * the entire payload or invoking request.formData(). Protects against both
 * oversized Content-Length and spoofed/chunked bodies.
 */
export async function readRequestBodyWithLimit(
  request: Request,
  maxBytes: number
): Promise<
  | { ok: true; body: Uint8Array }
  | { ok: false; status: number; error: string }
> {
  const rawLength = request.headers.get("content-length");
  if (rawLength !== null) {
    const parsedLength = Number(rawLength.trim());
    if (!Number.isFinite(parsedLength) || parsedLength < 0 || !/^\d+$/.test(rawLength.trim())) {
      return { ok: false, status: 400, error: "Invalid Content-Length header." };
    }
    if (parsedLength > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: "Upload request exceeds maximum allowed size.",
      };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: "Request body is empty." };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return {
          ok: false,
          status: 413,
          error: "Upload request exceeds maximum allowed size.",
        };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: "Failed to read upload request." };
  } finally {
    reader.releaseLock();
  }

  if (totalBytes === 0) {
    return { ok: false, status: 400, error: "Request body is empty." };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { ok: true, body: combined };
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
