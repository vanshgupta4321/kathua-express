import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  checkDistributedRateLimit,
  getClientIp,
  readRequestBodyWithLimit,
  validateImageUpload,
  validateSameOrigin,
} from "@/lib/security";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const MAX_AWAAZ_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB file cap
const MAX_MULTIPART_BYTES = MAX_AWAAZ_IMAGE_BYTES + 64 * 1024; // 2 MB + multipart overhead
const UPLOAD_LIMIT = 8;
const UPLOAD_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export async function POST(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);
  const rl = await checkDistributedRateLimit(
    `awaaz-upload:${ip}`,
    UPLOAD_LIMIT,
    UPLOAD_WINDOW_MS
  );
  if (!rl.allowed) {
    const status = rl.backend === "fail-closed" ? 503 : 429;
    return NextResponse.json(
      {
        error:
          status === 503
            ? "Upload service is temporarily busy. Please try again shortly."
            : "Too many uploads. Please wait a few minutes and try again.",
      },
      { status, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Storage is not configured." },
      { status: 503 }
    );
  }

  // Strictly require the server-side service role key so direct anonymous
  // Storage uploads stay completely disabled in Postgres RLS.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      {
        error:
          "Image uploads are temporarily unavailable. Server storage credentials are not configured.",
      },
      { status: 503 }
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return NextResponse.json(
      { error: "Expected multipart/form-data upload request." },
      { status: 415 }
    );
  }

  // Enforce strict byte cap BEFORE buffering or parsing multipart form data
  const bounded = await readRequestBodyWithLimit(request, MAX_MULTIPART_BYTES);
  if (!bounded.ok) {
    return NextResponse.json(
      { error: bounded.error },
      { status: bounded.status }
    );
  }

  const safeBody = bounded.body.buffer.slice(
    bounded.body.byteOffset,
    bounded.body.byteOffset + bounded.body.byteLength
  ) as ArrayBuffer;

  const formData = await new Response(safeBody, {
    headers: { "content-type": contentType },
  })
    .formData()
    .catch(() => null);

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

  const storageClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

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
