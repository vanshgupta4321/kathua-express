import { NextResponse } from "next/server";
import { validateSameOrigin } from "@/lib/security";
import { requireAdminUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SiteTable = "fact_checks" | "power_alerts" | "emergency_contacts";

const ALLOWED_TABLES: readonly SiteTable[] = [
  "fact_checks",
  "power_alerts",
  "emergency_contacts",
];

const ALLOWED_VERDICTS = ["SACH", "AFWAAH", "MISLEADING"] as const;

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

const FACT_COLUMNS =
  "id, claim, claim_hi, verdict, explanation, explanation_hi, verified_by, verified_by_hi, is_active, sort_order, updated_at";
const POWER_COLUMNS =
  "id, feeder, feeder_hi, areas, areas_hi, timing, timing_hi, reason, reason_hi, is_active, sort_order, updated_at";
const CONTACT_COLUMNS =
  "id, name, name_hi, department, department_hi, phone, note, note_hi, sort_order, updated_at";

const str = (v: unknown, max: number, fallback = "") =>
  (typeof v === "string" ? v.trim() : fallback).slice(0, max);

const num = (v: unknown, fallback = 10) =>
  typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : fallback;

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { configured: false, factChecks: [], powerAlerts: [], emergencyContacts: [] },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const scope = new URL(request.url).searchParams.get("scope");
  const isAdminScope = scope === "admin";

  const supabase = isAdminScope
    ? await (async () => {
        const auth = await requireAdminUser();
        return auth.ok ? auth.supabase : auth.response;
      })()
    : await createSupabaseServerClient();

  if (supabase instanceof Response) return supabase;
  if (!supabase) {
    return NextResponse.json(
      { configured: false, factChecks: [], powerAlerts: [], emergencyContacts: [] },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const factQuery = supabase
    .from("fact_checks")
    .select(FACT_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false });
  const powerQuery = supabase
    .from("power_alerts")
    .select(POWER_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false });
  const contactQuery = supabase
    .from("emergency_contacts")
    .select(CONTACT_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false });

  const [facts, powers, contacts] = await Promise.all([
    isAdminScope ? factQuery : factQuery.eq("is_active", true),
    isAdminScope ? powerQuery : powerQuery.eq("is_active", true),
    contactQuery,
  ]);

  if (facts.error || powers.error || contacts.error) {
    return NextResponse.json(
      { error: "Failed to load site data." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      configured: true,
      factChecks: facts.data ?? [],
      powerAlerts: powers.data ?? [],
      emergencyContacts: contacts.data ?? [],
    },
    {
      headers: isAdminScope
        ? { "Cache-Control": "no-store" }
        : PUBLIC_CACHE_HEADERS,
    }
  );
}

export async function POST(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as
    | (Record<string, unknown> & { table?: string })
    | null;

  const table = body?.table as SiteTable | undefined;
  if (!table || !ALLOWED_TABLES.includes(table)) {
    return NextResponse.json({ error: "Invalid table." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const id =
    str(body?.id, 80) || `${table.slice(0, 2)}-${Date.now().toString(36)}`;

  if (table === "fact_checks") {
    const claim = str(body?.claim, 300);
    const verdict = str(body?.verdict, 20);
    if (
      !claim ||
      !ALLOWED_VERDICTS.includes(verdict as (typeof ALLOWED_VERDICTS)[number])
    ) {
      return NextResponse.json(
        { error: "Claim and valid verdict are required." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("fact_checks")
      .upsert({
        id,
        claim,
        claim_hi: str(body?.claim_hi, 300),
        verdict,
        explanation: str(body?.explanation, 600),
        explanation_hi: str(body?.explanation_hi, 600),
        verified_by: str(body?.verified_by, 120, "The Kathua Express"),
        verified_by_hi: str(body?.verified_by_hi, 120),
        is_active: typeof body?.is_active === "boolean" ? body.is_active : true,
        sort_order: num(body?.sort_order, 10),
        updated_at: nowIso,
      })
      .select(FACT_COLUMNS)
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Failed to save fact check." },
        { status: 500 }
      );
    }
    return NextResponse.json({ item: data });
  }

  if (table === "power_alerts") {
    const feeder = str(body?.feeder, 160);
    const areas = str(body?.areas, 300);
    const timing = str(body?.timing, 160);
    if (!feeder || !areas || !timing) {
      return NextResponse.json(
        { error: "Feeder, areas, and timing are required." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("power_alerts")
      .upsert({
        id,
        feeder,
        feeder_hi: str(body?.feeder_hi, 160),
        areas,
        areas_hi: str(body?.areas_hi, 300),
        timing,
        timing_hi: str(body?.timing_hi, 160),
        reason: str(body?.reason, 300),
        reason_hi: str(body?.reason_hi, 300),
        is_active: typeof body?.is_active === "boolean" ? body.is_active : true,
        sort_order: num(body?.sort_order, 10),
        updated_at: nowIso,
      })
      .select(POWER_COLUMNS)
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Failed to save power alert." },
        { status: 500 }
      );
    }
    return NextResponse.json({ item: data });
  }

  const name = str(body?.name, 160);
  const phone = str(body?.phone, 32);
  if (!name || phone.length < 2) {
    return NextResponse.json(
      { error: "Name and valid phone number are required." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("emergency_contacts")
    .upsert({
      id,
      name,
      name_hi: str(body?.name_hi, 160),
      department: str(body?.department, 160),
      department_hi: str(body?.department_hi, 160),
      phone,
      note: str(body?.note, 240),
      note_hi: str(body?.note_hi, 240),
      sort_order: num(body?.sort_order, 10),
      updated_at: nowIso,
    })
    .select(CONTACT_COLUMNS)
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to save emergency contact." },
      { status: 500 }
    );
  }
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const params = new URL(request.url).searchParams;
  const table = params.get("table") as SiteTable | null;
  const id = params.get("id")?.trim();

  if (!table || !ALLOWED_TABLES.includes(table) || !id) {
    return NextResponse.json(
      { error: "Valid table and id are required." },
      { status: 400 }
    );
  }

  const { error } = await auth.supabase.from(table).delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Failed to delete item." },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true, table, id });
}
