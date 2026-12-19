import { NextRequest, NextResponse } from "next/server";
import { ApiError, corsHeaders, handleRouteError, isOriginAllowed } from "@/lib/api/guard";
import { resolveIdentity } from "@/lib/billing/quota";
import { userStartLink } from "@/lib/telegram/admin-bot";

/**
 * Kengaytmadagi "Premium" tugmasi: Google orqali kirgan foydalanuvchi uchun
 * to'lov botiga imzolangan havola qaytaradi (bot chatni shu hisobga bog'laydi).
 */

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  try {
    if (!isOriginAllowed(request.headers.get("origin"))) {
      throw new ApiError("FORBIDDEN_ORIGIN", "Ruxsat etilmagan manba.", 403);
    }
    const identity = await resolveIdentity(request);
    if (!identity.userId) {
      throw new ApiError("BAD_REQUEST", "Premium uchun Google orqali kiring.", 401);
    }
    const minutes = request.nextUrl.searchParams.get("mode") === "minutes";
    const url = userStartLink(identity.userId, minutes);
    if (!url) {
      throw new ApiError("PAYMENTS_NOT_READY", "To'lov boti hali ulanmagan.", 501);
    }
    return NextResponse.json(
      { url },
      { headers: { ...corsHeaders(request, "GET, OPTIONS"), "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleRouteError(request, err);
  }
}
