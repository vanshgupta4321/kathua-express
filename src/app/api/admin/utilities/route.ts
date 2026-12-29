import { NextResponse } from "next/server";
import { validateSameOrigin } from "@/lib/security";
import { requireAdminUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_STATUSES = ["Clear", "Caution", "Alert"] as const;
const UTILITY_COLUMNS =
  "id, label, label_hi, area, area_hi, status, detail, detail_hi, sort_order, updated_at";

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { configured: false, utilities: [] },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { configured: false, utilities: [] },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const { data, error } = await supabase
    .from("utilities")
    .select(UTILITY_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load utilities." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { configured: true, utilities: data ?? [] },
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
    label?: string;
    label_hi?: string;
    area?: string;
    area_hi?: string;
    status?: string;
    detail?: string;
    detail_hi?: string;
    sort_order?: number;
  } | null;

  const id = body?.id?.trim() ?? "";

  if (!id || id.length > 80) {
    return NextResponse.json(
      { error: "Valid id is required" },
      { status: 400 }
    );
  }

  if (
    body?.status !== undefined &&
    !ALLOWED_STATUSES.includes(body.status as (typeof ALLOWED_STATUSES)[number])
  ) {
    return NextResponse.json(
      { error: "Status must be Clear, Caution, or Alert" },
      { status: 400 }
    );
  }

  const { data: existing } = await auth.supabase
    .from("utilities")
    .select(UTILITY_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  const payload = {
    id,
    label: (body?.label?.trim() ?? existing?.label ?? id).slice(0, 120),
    label_hi: (body?.label_hi?.trim() ?? existing?.label_hi ?? "").slice(0, 120),
    area: (body?.area?.trim() ?? existing?.area ?? "Kathua").slice(0, 120),
    area_hi: (body?.area_hi?.trim() ?? existing?.area_hi ?? "").slice(0, 120),
    status: (body?.status ?? existing?.status ?? "Clear") as (typeof ALLOWED_STATUSES)[number],
    detail: (body?.detail?.trim() ?? existing?.detail ?? "").slice(0, 300),
    detail_hi: (body?.detail_hi?.trim() ?? existing?.detail_hi ?? "").slice(0, 300),
    sort_order:
      typeof body?.sort_order === "number" && Number.isFinite(body.sort_order)
        ? Math.trunc(body.sort_order)
        : existing?.sort_order ?? 10,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await auth.supabase
    .from("utilities")
    .upsert(payload)
    .select(UTILITY_COLUMNS)
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update utility status." },
      { status: 500 }
    );
  }

  return NextResponse.json({ utility: data });
}

export async function DELETE(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Utility id is required" }, { status: 400 });
  }

  const { error } = await auth.supabase.from("utilities").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Failed to delete utility." },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true, id });
}
