import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";

// Resolve Next.js extensionless imports and "@/..." aliases under native Node ESM
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }
    if (specifier.startsWith("@/")) {
      const target = path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`);
      return nextResolve(new URL(`file:///${target.replace(/\\/g, "/")}`).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const {
  getEffectivePostStatus,
  isPubliclyVisiblePost,
  isValidSlug,
  slugifyTitle,
} = await import("../src/lib/posts.ts");

const {
  checkDistributedRateLimit,
  checkRateLimit,
  getClientIp,
  readRequestBodyWithLimit,
  sanitizeNextPath,
  validateImageUpload,
} = await import("../src/lib/security.ts");

const awaazRoute = await import("../src/app/api/awaaz/route.ts");
const awaazUploadRoute = await import("../src/app/api/awaaz/upload/route.ts");

function withEnv(vars, fn) {
  const saved = {};
  for (const [k, v] of Object.entries(vars)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const restore = () => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  try {
    const out = fn();
    if (out && typeof out.finally === "function") return out.finally(restore);
    restore();
    return out;
  } catch (err) {
    restore();
    throw err;
  }
}

test("sanitizeNextPath blocks open redirects and preserves safe internal paths", () => {
  assert.equal(sanitizeNextPath("//evil.com"), "/admin");
  assert.equal(sanitizeNextPath("/\\evil.com"), "/admin");
  assert.equal(sanitizeNextPath("https://evil.com/admin"), "/admin");
  assert.equal(sanitizeNextPath("javascript:alert(1)"), "/admin");
  assert.equal(sanitizeNextPath("/admin\nLocation: evil"), "/admin");
  assert.equal(sanitizeNextPath("/admin?tab=posts#top"), "/admin?tab=posts#top");
  assert.equal(sanitizeNextPath(""), "/admin");
});

test("slug helpers enforce safe URL slugs", () => {
  assert.equal(isValidSlug("kathua-highway-update-2026"), true);
  assert.equal(isValidSlug("Bad_Slug!"), false);
  assert.equal(isValidSlug("a"), false);
  assert.equal(isValidSlug("foo--bar"), false);
  assert.equal(slugifyTitle("Kathua NH-44: Clear Today!"), "kathua-nh-44-clear-today");
});

test("post visibility strictly hides drafts and future scheduled posts", () => {
  const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const past = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  assert.equal(isPubliclyVisiblePost({ status: "published" }), true);
  assert.equal(isPubliclyVisiblePost({ status: "draft" }), false);
  assert.equal(isPubliclyVisiblePost({ status: "scheduled", scheduled_at: null }), false);
  assert.equal(isPubliclyVisiblePost({ status: "scheduled", scheduled_at: future }), false);
  assert.equal(isPubliclyVisiblePost({ status: "scheduled", scheduled_at: past }), true);

  assert.equal(getEffectivePostStatus({ status: "scheduled", scheduled_at: future }), "scheduled");
  assert.equal(getEffectivePostStatus({ status: "scheduled", scheduled_at: past }), "published");
});

test("getClientIp resists X-Forwarded-For spoofing and prefers trusted Vercel headers", () => {
  const reqSpoofedXff = new Request("https://kathua-express.vercel.app/api/awaaz", {
    headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8, 203.0.113.9" },
  });
  assert.equal(getClientIp(reqSpoofedXff), "203.0.113.9");

  const reqVercelWins = new Request("https://kathua-express.vercel.app/api/awaaz", {
    headers: {
      "x-forwarded-for": "9.9.9.9",
      "x-real-ip": "198.51.100.7",
      "x-vercel-forwarded-for": "192.0.2.42",
    },
  });
  assert.equal(getClientIp(reqVercelWins), "192.0.2.42");

  const reqGarbage = new Request("https://kathua-express.vercel.app/api/awaaz", {
    headers: { "x-forwarded-for": "not-an-ip, attacker-injected-string" },
  });
  assert.equal(getClientIp(reqGarbage), "unknown");
});

test("checkRateLimit enforces local fallback and reports degraded=true", () => {
  const key = `test-rl-${Date.now()}`;
  const r1 = checkRateLimit(key, 2, 10_000);
  const r2 = checkRateLimit(key, 2, 10_000);
  const r3 = checkRateLimit(key, 2, 10_000);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.equal(r3.degraded, true);
  assert.equal(r3.backend, "memory");
  assert.ok(r3.retryAfterSec >= 1);
});

test("checkDistributedRateLimit handles Upstash success, over-limit, and unconfigured fallback", async () => {
  await withEnv(
    { UPSTASH_REDIS_REST_URL: undefined, UPSTASH_REDIS_REST_TOKEN: undefined },
    async () => {
      const r1 = await checkDistributedRateLimit(`unconf-${Date.now()}`, 2, 10_000);
      assert.equal(r1.allowed, true);
      assert.equal(r1.backend, "memory-unconfigured");
      assert.equal(r1.degraded, true);
      assert.equal(r1.reason, "not_configured");
    }
  );

  await withEnv(
    {
      UPSTASH_REDIS_REST_URL: "https://fake-upstash.example",
      UPSTASH_REDIS_REST_TOKEN: "super-secret-token-should-never-log",
    },
    async () => {
      const okFetch = async () =>
        new Response(
          JSON.stringify([{ result: 2 }, { result: 1 }, { result: 45_000 }]),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      const allowed = await checkDistributedRateLimit("awaaz-submit:ok", 5, 60_000, {
        fetchImpl: okFetch,
      });
      assert.equal(allowed.allowed, true);
      assert.equal(allowed.remaining, 3);
      assert.equal(allowed.backend, "upstash");
      assert.equal(allowed.degraded, false);

      const overFetch = async () =>
        new Response(
          JSON.stringify([{ result: 6 }, { result: 0 }, { result: 12_300 }]),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      const blocked = await checkDistributedRateLimit("awaaz-submit:over", 5, 60_000, {
        fetchImpl: overFetch,
      });
      assert.equal(blocked.allowed, false);
      assert.equal(blocked.remaining, 0);
      assert.equal(blocked.retryAfterSec, 13);
      assert.equal(blocked.backend, "upstash");
      assert.equal(blocked.degraded, false);
    }
  );
});

test("checkDistributedRateLimit validates Upstash errors, missing TTL, timeouts, and logs zero secrets", async () => {
  const logs = [];
  const origError = console.error;
  const origWarn = console.warn;
  console.error = (msg) => logs.push(String(msg));
  console.warn = (msg) => logs.push(String(msg));

  try {
    await withEnv(
      {
        UPSTASH_REDIS_REST_URL: "https://fake-upstash.example",
        UPSTASH_REDIS_REST_TOKEN: "SUPER_SECRET_REDIS_TOKEN_12345",
      },
      async () => {
        // HTTP 500 -> memory-degraded
        const httpErr = await checkDistributedRateLimit("awaaz-upload:http500", 8, 60_000, {
          fetchImpl: async () => new Response("err", { status: 500 }),
        });
        assert.equal(httpErr.backend, "memory-degraded");
        assert.equal(httpErr.degraded, true);
        assert.equal(httpErr.reason, "upstash_http_error");

        // Pipeline command error on PEXPIRE
        const pipeErr = await checkDistributedRateLimit("awaaz-upload:pexp", 8, 60_000, {
          fetchImpl: async () =>
            new Response(
              JSON.stringify([{ result: 1 }, { error: "ERR syntax" }, { result: 50_000 }]),
              { status: 200 }
            ),
        });
        assert.equal(pipeErr.backend, "memory-degraded");
        assert.equal(pipeErr.reason, "upstash_pipeline_error");

        // Missing TTL (-1) triggers best-effort PEXPIRE repair
        let calls = 0;
        const missingTtl = await checkDistributedRateLimit("awaaz-upload:ttl", 8, 60_000, {
          fetchImpl: async () => {
            calls += 1;
            return new Response(
              JSON.stringify([{ result: 1 }, { result: 0 }, { result: -1 }]),
              { status: 200 }
            );
          },
        });
        assert.equal(missingTtl.allowed, true);
        assert.equal(missingTtl.backend, "upstash");
        assert.equal(calls, 2);

        // Timeout with failClosedOnError=true -> fail-closed
        const abortErr = new Error("aborted");
        abortErr.name = "AbortError";
        const timedOut = await checkDistributedRateLimit("awaaz-upload:to", 8, 60_000, {
          failClosedOnError: true,
          fetchImpl: async () => {
            throw abortErr;
          },
        });
        assert.equal(timedOut.allowed, false);
        assert.equal(timedOut.backend, "fail-closed");
        assert.equal(timedOut.reason, "upstash_timeout");
      }
    );
  } finally {
    console.error = origError;
    console.warn = origWarn;
  }

  for (const line of logs) {
    assert.ok(!line.includes("SUPER_SECRET_REDIS_TOKEN_12345"), "Token leaked into logs");
    assert.ok(!line.includes("fake-upstash.example"), "Redis URL leaked into logs");
  }
});

test("readRequestBodyWithLimit and validateImageUpload reject oversized and spoofed payloads", async () => {
  // Oversized Content-Length rejected immediately
  const bigHeaderReq = new Request("https://kathua-express.vercel.app/api/awaaz/upload", {
    method: "POST",
    headers: { "content-length": String(5 * 1024 * 1024) },
    body: "small",
  });
  const headerRes = await readRequestBodyWithLimit(bigHeaderReq, 1024);
  assert.equal(headerRes.ok, false);
  if (!headerRes.ok) assert.equal(headerRes.status, 413);

  // Missing Content-Length chunked stream aborted when exceeding cap
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(600));
      controller.enqueue(new Uint8Array(600));
      controller.close();
    },
  });
  const streamReq = new Request("https://kathua-express.vercel.app/api/awaaz/upload", {
    method: "POST",
    body: stream,
    duplex: "half",
  });
  const streamRes = await readRequestBodyWithLimit(streamReq, 1024);
  assert.equal(streamRes.ok, false);
  if (!streamRes.ok) assert.equal(streamRes.status, 413);

  // Valid PNG header passes; spoofed HTML as JPEG rejected
  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
  const validPng = new File([pngBytes], "report.png", { type: "image/png" });
  const ok = await validateImageUpload(validPng, 2 * 1024 * 1024);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.ext, "png");

  const fakeJpg = new File(["<html><script>alert(1)</script></html>"], "fake.jpg", {
    type: "image/jpeg",
  });
  const bad = await validateImageUpload(fakeJpg, 2 * 1024 * 1024);
  assert.equal(bad.ok, false);
});

test("POST /api/awaaz and /api/awaaz/upload enforce origin, size, honeypot, and fail closed without service key", async () => {
  await withEnv(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-demo",
      SUPABASE_SERVICE_ROLE_KEY: undefined,
    },
    async () => {
      // Cross-origin rejected
      const cross = await awaazRoute.POST(
        new Request("https://kathua-express.vercel.app/api/awaaz", {
          method: "POST",
          headers: {
            host: "kathua-express.vercel.app",
            origin: "https://evil.example",
            "content-type": "application/json",
          },
          body: JSON.stringify({ title: "Test", location: "Kathua", summary: "Issue" }),
        })
      );
      assert.equal(cross.status, 403);

      // Missing SUPABASE_SERVICE_ROLE_KEY fails closed with 503
      const noKeySubmit = await awaazRoute.POST(
        new Request("https://kathua-express.vercel.app/api/awaaz", {
          method: "POST",
          headers: {
            host: "kathua-express.vercel.app",
            origin: "https://kathua-express.vercel.app",
            "x-vercel-forwarded-for": "192.0.2.10",
            "content-type": "application/json",
          },
          body: JSON.stringify({ title: "Road pothole", location: "Ward 4", summary: "Details" }),
        })
      );
      assert.equal(noKeySubmit.status, 503);

      const noKeyUpload = await awaazUploadRoute.POST(
        new Request("https://kathua-express.vercel.app/api/awaaz/upload", {
          method: "POST",
          headers: {
            host: "kathua-express.vercel.app",
            origin: "https://kathua-express.vercel.app",
            "x-vercel-forwarded-for": "192.0.2.11",
            "content-type": "multipart/form-data; boundary=---abc",
          },
          body: "---abc--",
        })
      );
      assert.equal(noKeyUpload.status, 503);
    }
  );

  // With service key present: honeypot returns 201, bad input returns 400, non-multipart upload returns 415
  await withEnv(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-demo",
      SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
    },
    async () => {
      const botRes = await awaazRoute.POST(
        new Request("https://kathua-express.vercel.app/api/awaaz", {
          method: "POST",
          headers: {
            host: "kathua-express.vercel.app",
            origin: "https://kathua-express.vercel.app",
            "x-vercel-forwarded-for": "192.0.2.12",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            title: "Spam",
            location: "Kathua",
            summary: "Buy now",
            website: "https://spam.example",
          }),
        })
      );
      assert.equal(botRes.status, 201);

      const badRes = await awaazRoute.POST(
        new Request("https://kathua-express.vercel.app/api/awaaz", {
          method: "POST",
          headers: {
            host: "kathua-express.vercel.app",
            origin: "https://kathua-express.vercel.app",
            "x-vercel-forwarded-for": "192.0.2.13",
            "content-type": "application/json",
          },
          body: JSON.stringify({ title: "", location: "Kathua", summary: "" }),
        })
      );
      assert.equal(badRes.status, 400);

      const nonMultipart = await awaazUploadRoute.POST(
        new Request("https://kathua-express.vercel.app/api/awaaz/upload", {
          method: "POST",
          headers: {
            host: "kathua-express.vercel.app",
            origin: "https://kathua-express.vercel.app",
            "x-vercel-forwarded-for": "192.0.2.14",
            "content-type": "application/json",
          },
          body: JSON.stringify({ fake: true }),
        })
      );
      assert.equal(nonMultipart.status, 415);

      const oversizedUpload = await awaazUploadRoute.POST(
        new Request("https://kathua-express.vercel.app/api/awaaz/upload", {
          method: "POST",
          headers: {
            host: "kathua-express.vercel.app",
            origin: "https://kathua-express.vercel.app",
            "x-vercel-forwarded-for": "192.0.2.15",
            "content-type": "multipart/form-data; boundary=---abc",
            "content-length": String(3 * 1024 * 1024),
          },
          body: "---abc--",
        })
      );
      assert.equal(oversizedUpload.status, 413);
    }
  );
});

test("Supabase schema and PR #1 migration deny direct anon inserts & uploads while preserving admin policies", () => {
  const schema = fs.readFileSync(
    path.resolve(process.cwd(), "supabase/schema.sql"),
    "utf8"
  );
  const migration = fs.readFileSync(
    path.resolve(process.cwd(), "supabase/migrations/20261229_pr1_security_review_fixes.sql"),
    "utf8"
  );

  // Direct anon citizen_issues INSERT revoked in schema & migration
  assert.ok(!/grant\s+insert\s+on\s+public\.citizen_issues\s+to\s+anon/i.test(schema));
  assert.ok(!/create\s+policy\s+"Public can submit citizen issues"/i.test(schema));
  assert.match(migration, /revoke\s+insert\s+on\s+public\.citizen_issues\s+from\s+anon/i);
  assert.match(migration, /drop\s+policy\s+if\s+exists\s+"Public can submit citizen issues"/i);

  // Admin INSERT policy remains intact
  assert.match(schema, /create\s+policy\s+"Admin can insert citizen issues"[\s\S]*?public\.admin_users/i);
  assert.match(migration, /create\s+policy\s+"Admin can insert citizen issues"[\s\S]*?public\.admin_users/i);

  // Storage: no anon upload policy; public SELECT & admin DELETE preserved
  assert.ok(!/create\s+policy\s+"Public can upload awaaz images"/i.test(schema));
  assert.match(migration, /pg_policies[\s\S]*?awaaz-images/i);
  assert.match(schema, /create\s+policy\s+"Public can view awaaz images"/i);
  assert.match(schema, /create\s+policy\s+"Admin can delete awaaz images"/i);
  assert.match(migration, /create\s+policy\s+"Public can view awaaz images"/i);
  assert.match(migration, /create\s+policy\s+"Admin can delete awaaz images"/i);
});
