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
import { isPromoOpen, priceFor, productPrice } from "@/lib/billing/price";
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
  const { userId } = await resolveIdentity(request);
  const promoOpen = await isPromoOpen({ userId });
  return NextResponse.json(
    {
      providers: enabledProviderIds(),
      // Qo'lda to'lov Telegram botda bo'ladimi yoki kengaytmaning o'zida.
      manualVia: botStartLink(0) ? "telegram" : "card",
      products: Object.values(PRODUCTS).map((p) => ({
        ...p,
        priceUzs: productPrice(p.id, promoOpen),
      })),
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
        "Bu tölov usuli hozirça ulanmagan.",
        501
      );
    }

    const identity = await resolveIdentity(request);
    if (!identity.userId) {
      throw new ApiError(
        "BAD_REQUEST",
        "Premium sotib oliş uçun Google orqali kiring.",
        401
      );
    }

    const product = PRODUCTS[body.productId];
    if (product.requiresPremium) {
      const status = await getQuotaStatus(identity);
      if (status.plan !== "premium") {
        throw new ApiError(
          "BAD_REQUEST",
          "Qöşimça daqiqalar faqat Premium obunaçilar uçun.",
          403
        );
      }
    }

    const amountUzs = await priceFor(product.id, { userId: identity.userId });
    const orderId = await createOrder(identity.userId, product.id, provider.id, amountUzs);
    const result = await provider.createCheckout({
      productId: product.id,
      title: product.title,
      amountUzs,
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
