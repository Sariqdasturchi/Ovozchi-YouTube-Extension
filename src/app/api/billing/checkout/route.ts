import { NextRequest, NextResponse } from "next/server";
import {
  ApiError,
  corsHeaders,
  guardJsonRequest,
  handleRouteError,
} from "@/lib/api/guard";
import { PRODUCTS, isProductId } from "@/lib/billing/plans";
import {
  createOrder,
  enabledProviderIds,
  getPaymentProvider,
  paymentReturnUrl,
} from "@/lib/billing/payments";
import { getQuotaStatus, resolveIdentity } from "@/lib/billing/quota";
import { botStartLink } from "@/lib/telegram/admin-bot";

/**
 * Starts a purchase: creates a pending order and returns the provider's
 * payment page URL (or manual payment instructions). GET lists the connected providers for the extension.
 */

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request, "GET, POST, OPTIONS"),
  });
}

export async function GET(request: NextRequest) {
  return NextResponse.json(
    {
      providers: enabledProviderIds(),
      // Qo'lda to'lov Telegram botda bo'ladimi yoki kengaytmaning o'zida.
      manualVia: botStartLink(0) ? "telegram" : "card",
      products: Object.values(PRODUCTS),
    },
    {
      headers: {
        ...corsHeaders(request, "GET, POST, OPTIONS"),
        "Cache-Control": "no-store",
      },
    }
  );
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

    const provider = getPaymentProvider(String(body.provider || ""));
    if (!provider) {
      throw new ApiError(
        "PAYMENTS_NOT_READY",
        "Bu to'lov usuli hozircha ulanmagan.",
        501
      );
    }

    const identity = await resolveIdentity(request);
    if (!identity.userId) {
      throw new ApiError(
        "BAD_REQUEST",
        "Premium sotib olish uchun Google orqali kiring.",
        401
      );
    }

    const product = PRODUCTS[body.productId];
    if (product.requiresPremium) {
      const status = await getQuotaStatus(identity);
      if (status.plan !== "premium") {
        throw new ApiError(
          "BAD_REQUEST",
          "Qo'shimcha daqiqalar faqat Premium obunachilar uchun.",
          403
        );
      }
    }

    const orderId = await createOrder(identity.userId, product.id, provider.id);
    const result = await provider.createCheckout({
      productId: product.id,
      title: product.title,
      amountUzs: product.priceUzs,
      orderId,
      returnUrl: paymentReturnUrl(orderId),
    });

    return NextResponse.json(
      { orderId, ...result },
      { headers: { ...corsHeaders(request, "GET, POST, OPTIONS"), "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleRouteError(request, err);
  }
}
