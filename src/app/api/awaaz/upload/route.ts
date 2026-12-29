import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  validateImageUpload,
  validateSameOrigin,
} from "@/lib/security";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const MAX_AWAAZ_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const UPLOAD_LIMIT = 8;
const UPLOAD_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export async function POST(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);
  const rl = checkRateLimit(`awaaz-upload:${ip}`, UPLOAD_LIMIT, UPLOAD_WINDOW_MS);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many uploads. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Storage is not configured." },
      { status: 503 }
    );
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Image file is required." },
      { status: 400 }
    );
  }

  const validated = await validateImageUpload(file, MAX_AWAAZ_IMAGE_BYTES);
  if (!validated.ok) {
    return NextResponse.json(
      { error: validated.error },
      { status: validated.status }
    );
  }

  // Prefer server-side service role key when configured so direct anon Storage writes
  // can be fully revoked via migration. Falls back to server anon client otherwise.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const storageClient = serviceKey
    ? createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : await createSupabaseServerClient();

  if (!storageClient) {
    return NextResponse.json(
      { error: "Storage client unavailable." },
      { status: 503 }
    );
  }

  const path = `reports/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${validated.ext}`;

  const { error: uploadErr } = await storageClient.storage
    .from("awaaz-images")
    .upload(path, validated.buffer, {
      contentType: validated.mime,
      upsert: false,
      cacheControl: "3600",
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: "Could not upload photo. Please try again." },
      { status: 500 }
    );
  }

  const { data: pub } = storageClient.storage
    .from("awaaz-images")
    .getPublicUrl(path);

  return NextResponse.json({ url: pub.publicUrl, path }, { status: 201 });
}
