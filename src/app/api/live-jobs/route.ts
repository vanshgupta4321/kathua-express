import { NextResponse } from "next/server";
import { getLiveJobsPayload } from "@/lib/live-jobs";
import { checkDistributedRateLimit, getClientIp } from "@/lib/security";

export const maxDuration = 20;

export async function GET(request: Request) {
  const rl = await checkDistributedRateLimit(
    `live-jobs:${getClientIp(request)}`,
    60,
    5 * 60 * 1000
  );
  if (!rl.allowed) {
    const status = rl.backend === "fail-closed" ? 503 : 429;
    return NextResponse.json(
      {
        error:
          status === 503
            ? "Service temporarily busy. Please try again shortly."
            : "Too many requests. Please try again shortly.",
      },
      { status, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const payload = await getLiveJobsPayload();
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=600",
    },
  });
}
