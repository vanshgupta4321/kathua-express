import { NextResponse } from "next/server";
import { validateSameOrigin } from "@/lib/security";
import { requireAdminUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_STATUSES = [
  "Reported",
  "Highlighted",
  "Action Taken",
  "Resolved",
] as const;

const ISSUE_COLUMNS =
  "id, title, tehsil, location, category, summary, image_url, status, is_approved, created_at, updated_at";

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { configured: false, issues: [] },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const scope = new URL(request.url).searchParams.get("scope");

  // Admin moderation scope returns ALL issues (including pending unapproved reports)
  if (scope === "admin") {
    const auth = await requireAdminUser();
    if (!auth.ok) return auth.response;

    const { data, error } = await auth.supabase
      .from("citizen_issues")
      .select(ISSUE_COLUMNS)
      .order("is_approved", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      return NextResponse.json(
        { error: "Failed to load issues." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { configured: true, issues: data ?? [] },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  // Public scope returns ONLY admin-approved issues
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { configured: false, issues: [] },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const { data, error } = await supabase
    .from("citizen_issues")
    .select(ISSUE_COLUMNS)
    .eq("is_approved", true)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json(
      { error: "Failed to load issues." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { configured: true, issues: data ?? [] },
    { headers: PUBLIC_CACHE_HEADERS }
  );
}

export async function PATCH(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    id?: string;
    title?: string;
    tehsil?: string;
    location?: string;
    category?: string;
    summary?: string;
    status?: string;
    is_approved?: boolean;
  } | null;

  const hasValidStatus =
    typeof body?.status === "string" &&
    ALLOWED_STATUSES.includes(body.status as (typeof ALLOWED_STATUSES)[number]);
  const hasApprovalUpdate = typeof body?.is_approved === "boolean";

  if (!body?.id || (!hasValidStatus && !hasApprovalUpdate)) {
    return NextResponse.json(
      { error: "Valid id and status or is_approved flag are required" },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();

  const { data: existing } = await auth.supabase
    .from("citizen_issues")
    .select("id")
    .eq("id", body.id)
    .maybeSingle();

  if (existing) {
    const patchPayload: Record<string, unknown> = { updated_at: nowIso };
    if (hasValidStatus) patchPayload.status = body.status;
    if (hasApprovalUpdate) patchPayload.is_approved = body.is_approved;

    const { data, error } = await auth.supabase
      .from("citizen_issues")
      .update(patchPayload)
      .eq("id", body.id)
      .select(ISSUE_COLUMNS)
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Failed to update issue." },
        { status: 500 }
      );
    }

    return NextResponse.json({ issue: data });
  }

  const { data, error } = await auth.supabase
    .from("citizen_issues")
    .insert({
      id: body.id.slice(0, 120),
      title: (body.title ?? body.id).slice(0, 200),
      tehsil: (body.tehsil ?? "Kathua City").slice(0, 60),
      location: (body.location ?? "Kathua").slice(0, 160),
      category: (body.category ?? "Civic").slice(0, 60),
      summary: (body.summary ?? "").slice(0, 800),
      status: hasValidStatus ? body.status! : "Reported",
      is_approved: hasApprovalUpdate ? body.is_approved! : true,
      updated_at: nowIso,
    })
    .select(ISSUE_COLUMNS)
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to save issue." },
      { status: 500 }
    );
  }

  return NextResponse.json({ issue: data });
}

export async function DELETE(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Issue id is required" }, { status: 400 });
  }

  // Look up any uploaded photo first so we can clean up Storage when rejecting/deleting
  const { data: existing } = await auth.supabase
    .from("citizen_issues")
    .select("image_url")
    .eq("id", id)
    .maybeSingle();

  const { error } = await auth.supabase
    .from("citizen_issues")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete issue." },
      { status: 500 }
    );
  }

  if (existing?.image_url) {
    const marker = "/storage/v1/object/public/awaaz-images/";
    const idx = existing.image_url.indexOf(marker);
    if (idx !== -1) {
      const storagePath = decodeURIComponent(
        existing.image_url.slice(idx + marker.length)
      ).split("?")[0];
      if (storagePath.startsWith("reports/") && !storagePath.includes("..")) {
        await auth.supabase.storage.from("awaaz-images").remove([storagePath]);
      }
    }
  }

  return NextResponse.json({ deleted: true, id });
}
