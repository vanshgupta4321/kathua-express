import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Allow Node's native ESM runner to resolve Next.js extensionless subpath imports
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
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
  sanitizeNextPath,
  validateImageUpload,
} = await import("../src/lib/security.ts");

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

test("validateImageUpload checks magic bytes, MIME, and max size", async () => {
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

  const big = new File([new Uint8Array(100)], "big.png", { type: "image/png" });
  const tooBig = await validateImageUpload(big, 50);
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) assert.equal(tooBig.status, 413);
});

test("rate limiter enforces limits and falls back to memory when Upstash is unset", async () => {
  const key = `test-rl-${Date.now()}`;
  const r1 = checkRateLimit(key, 2, 10_000);
  const r2 = checkRateLimit(key, 2, 10_000);
  const r3 = checkRateLimit(key, 2, 10_000);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.equal(r3.backend, "memory");
  assert.ok(r3.retryAfterSec >= 1);

  const dKey = `test-dist-${Date.now()}`;
  const d1 = await checkDistributedRateLimit(dKey, 1, 10_000);
  const d2 = await checkDistributedRateLimit(dKey, 1, 10_000);
  assert.equal(d1.allowed, true);
  assert.equal(d1.backend, "memory");
  assert.equal(d2.allowed, false);
});
