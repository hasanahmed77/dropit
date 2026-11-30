import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Owner-only: open or download one of your files. The bucket is private, so this checks the
 * file is yours (RLS) and redirects to a signed URL that expires in a minute.
 * `?download=1` saves it with its original name; otherwise the browser opens it if it can.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/dashboard/[slug]/files/[id]">,
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return NextResponse.redirect(new URL("/", request.url));

  const { data: file } = await supabase
    .from("files")
    .select("storage_path, name, status")
    .eq("id", id)
    .maybeSingle();
  if (!file || file.status !== "ready") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const download = request.nextUrl.searchParams.has("download");
  const { data, error } = await supabase.storage
    .from("files")
    .createSignedUrl(file.storage_path, 60, download ? { download: file.name } : undefined);
  if (error || !data) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
