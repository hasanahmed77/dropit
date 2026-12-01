import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runCleanup } from "@/lib/cleanup";

/**
 * J-05: called nightly by Vercel Cron (vercel.json). Vercel sends `Authorization: Bearer
 * <CRON_SECRET>`; anything else is refused, so nobody else can trigger deletions.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok =
    Boolean(secret) &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const result = await runCleanup();
  console.log("cleanup", JSON.stringify(result));
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
