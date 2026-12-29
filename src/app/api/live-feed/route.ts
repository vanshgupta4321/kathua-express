import { NextResponse } from "next/server";
import { getLiveFeedPayload } from "@/lib/live-feeds";
import { checkDistributedRateLimit, getClientIp } from "@/lib/security";
import { isAuthorizedAdmin, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const maxDuration = 30;

export async function GET(request: Request) {
  const wantsRefresh = new URL(request.url).searchParams.has("refresh");
  let bypassCache = false;

  // Only allow authenticated admins (rate-limited) to bypass the shared cache
  if (wantsRefresh && isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (await isAuthorizedAdmin(supabase, user?.email)) {
        const rl = await checkDistributedRateLimit(
          `live-feed-refresh:${user?.id ?? getClientIp(request)}`,
          12,
          5 * 60 * 1000
        );
        if (!rl.allowed) {
          return NextResponse.json(
            { error: "Too many refresh requests. Please wait a moment." },
            { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
          );
        }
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
