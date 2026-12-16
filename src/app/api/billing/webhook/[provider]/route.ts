import { NextRequest, NextResponse } from "next/server";
import { getPaymentProvider } from "@/lib/billing/payments";

/**
 * Payme / Click to'lov xabarlari shu yerga keladi:
 *   /api/billing/webhook/payme, /api/billing/webhook/click
 * Provayder ulanmaguncha 501 qaytaradi.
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

  // TODO(payments): provider.handleWebhook(request) -> agar paid bo'lsa,
  // payments yozuvini 'paid' qilish va grantProduct(userId, product) chaqirish.
  const result = await provider.handleWebhook(request);
  return NextResponse.json(result.response.body, {
    status: result.response.status,
  });
}
