import { NextRequest, NextResponse } from "next/server";
import {
  ApiError,
  corsHeaders,
  handleRouteError,
  isOriginAllowed,
} from "@/lib/api/guard";
import { getOrderStatus } from "@/lib/billing/payments";
import { resolveIdentity } from "@/lib/billing/quota";

/** Status of one of the signed-in user's orders (extension polls it). */

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request, "GET, OPTIONS"),
  });
}

export async function GET(request: NextRequest) {
  try {
    if (!isOriginAllowed(request.headers.get("origin"))) {
      throw new ApiError("FORBIDDEN_ORIGIN", "Ruxsat etilmagan manba.", 403);
    }
    const orderId = Number(request.nextUrl.searchParams.get("id"));
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      throw new ApiError("BAD_REQUEST", "Buyurtma raqami noto'g'ri.", 400);
    }
    const identity = await resolveIdentity(request);
    if (!identity.userId) {
      throw new ApiError("BAD_REQUEST", "Google orqali kiring.", 401);
    }
    const order = await getOrderStatus(identity.userId, orderId);
    if (!order) throw new ApiError("BAD_REQUEST", "Buyurtma topilmadi.", 404);
    return NextResponse.json(order, {
      headers: { ...corsHeaders(request, "GET, OPTIONS"), "Cache-Control": "no-store" },
    });
  } catch (err) {
    return handleRouteError(request, err);
  }
}
