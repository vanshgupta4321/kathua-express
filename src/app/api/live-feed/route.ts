import { NextResponse } from "next/server";
import { getLiveFeedPayload } from "@/lib/live-feeds";
import { isAuthorizedAdmin, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const preferredRegion = "bom1";
export const maxDuration = 30;

export async function GET(request: Request) {
  const wantsRefresh = new URL(request.url).searchParams.has("refresh");
  let bypassCache = false;

  // Only allow authenticated admins to bypass the shared cache
  if (wantsRefresh && isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (await isAuthorizedAdmin(supabase, user?.email)) {
        bypassCache = true;
      }
    }
  }

  const payload = await getLiveFeedPayload({ bypassCache });
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": bypassCache
        ? "no-store"
        : "public, s-maxage=300, stale-while-revalidate=120",
    },
  });
}
