import { NextResponse } from "next/server";
import { sanitizeNextPath } from "@/lib/security";
import { isAuthorizedAdmin } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(`${origin}/admin/login?error=missing_code`);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/admin/login?error=not_configured`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/admin/login?error=auth_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const allowed = await isAuthorizedAdmin(supabase, user?.email);
  if (!allowed) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/admin/login?error=unauthorized`);
  }

  const safeNext = sanitizeNextPath(next, "/admin");
  return NextResponse.redirect(new URL(safeNext, origin));
}
