import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runCleanup } from "@/lib/cleanup";
import { log } from "@/lib/log";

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
  if (!ok) {
    log.warn("cron_unauthorized", { path: "/api/cron/cleanup" });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runCleanup();
  log.info("cleanup_done", result);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
