import { NextResponse, type NextRequest } from "next/server";
import { resolveOfficeLink } from "@/lib/viewer";

/**
 * ADR 0004: fetched by Microsoft's Office viewer, not by people. Checks our own short-lived
 * signature (no cookies: Microsoft's servers have none), then redirects to a Supabase signed URL.
 * The file name sits in the path so the viewer can tell the file type from the URL.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/[username]/[slug]/files/[id]/[name]">,
) {
  const { username, slug, id } = await params;
  const q = request.nextUrl.searchParams;
  const url = await resolveOfficeLink(username, slug, id, q.get("exp"), q.get("sig"));
  if (!url) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.redirect(url, {
    status: 307,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
