import { NextResponse } from "next/server";
import { getLiveJobsPayload } from "@/lib/live-jobs";

export const maxDuration = 20;

export async function GET() {
  const payload = await getLiveJobsPayload();
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=600",
    },
  });
}
