import { NextResponse, type NextRequest } from "next/server";
import { signPublicFile } from "@/lib/viewer";

/**
 * Public: open or download one file from a shared folder. Re-checks the folder (exists, not
 * expired, not locked) on every request, then redirects to a signed URL that expires soon.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/[username]/[slug]/files/[id]">,
) {
  const { username, slug, id } = await params;
  const download = request.nextUrl.searchParams.has("download");
  const url = await signPublicFile(username, slug, id, { download });
  if (!url) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.redirect(url, {
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
