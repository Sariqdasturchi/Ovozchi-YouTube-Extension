import { NextRequest, NextResponse } from "next/server";
import { getPaymentProvider } from "@/lib/billing/payments";

/**
 * To'lov xabarlari shu yerga keladi:
 *   /api/billing/webhook/multicard  (Multicard callback va webhooks)
 *   /api/billing/webhook/payme  (Merchant API, JSON-RPC)
 *   /api/billing/webhook/click  (SHOP-API Prepare va Complete)
 * Imzo/kalit provayder ichida tekshiriladi.
 */

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: providerId } = await params;
  const provider = getPaymentProvider(providerId);
  if (!provider) {
    return NextResponse.json(
      { error: "Payment provider is not connected.", code: "PAYMENTS_NOT_READY" },
      { status: 501 }
    );
  }

  const result = await provider.handleWebhook(request);
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
}
