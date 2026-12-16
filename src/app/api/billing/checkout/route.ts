import { NextRequest, NextResponse } from "next/server";
import {
  ApiError,
  corsHeaders,
  guardJsonRequest,
  handleRouteError,
} from "@/lib/api/guard";
import { isProductId } from "@/lib/billing/plans";
import { getPaymentProvider, paymentsEnabled } from "@/lib/billing/payments";
import { resolveIdentity } from "@/lib/billing/quota";

/**
 * Starts a purchase. Until Payme/Click are connected it answers
 * PAYMENTS_NOT_READY, after checking the request the same way it will later.
 */

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: NextRequest) {
  try {
    const body = await guardJsonRequest<{ productId?: unknown; provider?: unknown }>(
      request,
      { routeKey: "billing-checkout", maxBodyBytes: 2048, ratePerMinute: 10 }
    );
    if (!isProductId(body.productId)) {
      throw new ApiError("BAD_REQUEST", "Noma'lum tarif.", 400);
    }

    const identity = await resolveIdentity(request);
    if (!identity.userId) {
      throw new ApiError(
        "BAD_REQUEST",
        "Premium sotib olish uchun Google orqali kiring.",
        401
      );
    }

    const provider = getPaymentProvider(String(body.provider || ""));
    if (!paymentsEnabled() || !provider) {
      throw new ApiError(
        "PAYMENTS_NOT_READY",
        "To'lov tez orada ulanadi.",
        501
      );
    }

    // TODO(payments): payments jadvaliga 'pending' yozuv qo'shish, Premium
    // talab qiladigan paketlarni tekshirish, provider.createCheckout() chaqirish.
    throw new ApiError("PAYMENTS_NOT_READY", "To'lov tez orada ulanadi.", 501);
  } catch (err) {
    return handleRouteError(request, err);
  }
}
