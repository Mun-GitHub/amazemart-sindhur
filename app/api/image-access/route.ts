import { NextRequest, NextResponse } from "next/server";
import { isAllowedImageUrl } from "@/lib/imageHosts";

// Reports whether an asset URL can be fetched WITHOUT a token. Restricted CMS assets
// answer 401/403, and the app then shows a placeholder instead of the image.
export async function GET(request: NextRequest) {
  const url = new URL(request.url).searchParams.get("url") || "";

  if (!isAllowedImageUrl(url, process.env.NEXT_PUBLIC_CONTENTSTACK_IMAGE_HOSTNAME)) {
    return NextResponse.json({ accessible: false, reason: "host_not_allowed" }, { status: 400 });
  }

  try {
    // Ask for one byte only; no credentials are sent.
    const res = await fetch(url, {
      headers: { Range: "bytes=0-0" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    await res.body?.cancel();
    return NextResponse.json(
      { accessible: res.status === 200 || res.status === 206 },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ accessible: false }, { headers: { "Cache-Control": "no-store" } });
  }
}
