import crypto from "crypto";
import { NextResponse } from "next/server";
import { TEHSILS } from "@/lib/kathua-data";
import {
  checkDistributedRateLimit,
  getClientIp,
  validateSameOrigin,
} from "@/lib/security";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_TEHSILS = TEHSILS.filter((t) => t !== "All");
const SUBMIT_LIMIT = 6;
const SUBMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export async function POST(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);
  const rl = await checkDistributedRateLimit(
    `awaaz-submit:${ip}`,
    SUBMIT_LIMIT,
    SUBMIT_WINDOW_MS
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait a few minutes before reporting again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    tehsil?: string;
    category?: string;
    location?: string;
    summary?: string;
    imageUrl?: string | null;
    website?: string; // honeypot
  } | null;

  // Bot honeypot check
  if (body?.website?.trim()) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const title = body?.title?.trim() ?? "";
  const location = body?.location?.trim() ?? "";
  const summary = body?.summary?.trim() ?? "";
  const category = (body?.category?.trim() || "Civic").slice(0, 60);
  const tehsil = ALLOWED_TEHSILS.includes(
    body?.tehsil as (typeof ALLOWED_TEHSILS)[number]
  )
    ? body!.tehsil!
    : "Kathua City";

  if (!title || title.length > 200 || !location || location.length > 160) {
    return NextResponse.json(
      { error: "Valid headline and location are required." },
      { status: 400 }
    );
  }

  if (!summary || summary.length > 800) {
    return NextResponse.json(
      { error: "Please provide issue details (under 800 characters)." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database client unavailable." },
      { status: 503 }
    );
  }

  const id = `awz-${Date.now().toString(36)}-${crypto
    .randomBytes(4)
    .toString("hex")}`;

  const supabaseBase = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  const allowedPrefix = supabaseBase
    ? `${supabaseBase}/storage/v1/object/public/awaaz-images/`
    : "";
  const rawImageUrl = body?.imageUrl?.trim() || null;
  const imageUrl =
    rawImageUrl && allowedPrefix && rawImageUrl.startsWith(allowedPrefix)
      ? rawImageUrl
      : null;

  const { error } = await supabase.from("citizen_issues").insert({
    id,
    title,
    tehsil,
    location,
    category,
    summary,
    image_url: imageUrl,
    status: "Reported",
    is_approved: false,
  });

  if (error) {
    return NextResponse.json(
      { error: "Failed to submit issue. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      pendingReview: true,
      issue: {
        id,
        title,
        tehsil,
        location,
        category,
        summary,
        image_url: imageUrl,
        status: "Reported",
        is_approved: false,
      },
    },
    { status: 201 }
  );
}
