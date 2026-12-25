import { NextRequest, NextResponse } from "next/server";
import { corsHeaders } from "@/lib/api/guard";
import { getPopular } from "@/lib/popular";

/** GET -> {videos: [{id, title, channel}]}: admin tasdiqlagan, haftaning ko'p tinglanganlari. */
export async function GET(request: NextRequest) {
  const headers = corsHeaders(request, "GET, OPTIONS");
  try {
    const videos = await getPopular(10);
    return NextResponse.json(
      { videos },
      // Hammaga bir xil javob: Vercel 10 daqiqa o'zida saqlaydi.
      { headers: { ...headers, "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } }
    );
  } catch (err) {
    // Jadval hali yaratilmagan yoki baza javob bermadi: ilova o'z ro'yxatini ko'rsatadi.
    console.warn("[ovozchi-popular] list failed:", err);
    return NextResponse.json(
      { videos: [] },
      { status: 503, headers: { ...headers, "Cache-Control": "no-store" } }
    );
  }
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request, "GET, OPTIONS") });
}
