import { PRODUCTS, type ProductId } from "@/lib/billing/plans";
import { supabaseRpc } from "@/lib/supabase/rest";

/**
 * To'lov ulanadigan joy (Payme / Click).
 *
 * Ulash tartibi:
 * 1. Har bir provayder uchun PaymentProvider yozing (src/lib/billing/providers/payme.ts
 *    kabi) va PROVIDERS ga qo'shing.
 * 2. /api/billing/checkout provayderning createCheckout() natijasidagi URL ga
 *    yo'naltiradi; payments jadvaliga 'pending' yozuv qo'shiladi.
 * 3. Provayder /api/billing/webhook/<id> ga xabar yuboradi. handleWebhook()
 *    imzoni tekshiradi va to'langan bo'lsa grantProduct() ni chaqiradi.
 */

export type PaymentProviderId = "payme" | "click";

export interface CheckoutRequest {
  userId: string;
  productId: ProductId;
  amountUzs: number;
  /** Our payments.id, passed to the provider as the order id. */
  orderId: number;
  returnUrl: string;
}

export interface WebhookResult {
  /** Body/status the provider expects back. */
  response: { status: number; body: unknown };
  /** Set when a payment was confirmed and should be granted. */
  paid?: { orderId: number; providerTxnId: string };
}

export interface PaymentProvider {
  id: PaymentProviderId;
  createCheckout(req: CheckoutRequest): Promise<{ redirectUrl: string }>;
  handleWebhook(request: Request): Promise<WebhookResult>;
}

/** Ulangan provayderlar. Hozircha bo'sh: to'lov hali ulanmagan. */
export const PROVIDERS: Partial<Record<PaymentProviderId, PaymentProvider>> = {};

export function getPaymentProvider(id: string): PaymentProvider | null {
  return PROVIDERS[id as PaymentProviderId] ?? null;
}

export function paymentsEnabled(): boolean {
  return Object.keys(PROVIDERS).length > 0;
}

/** Gives the user what they paid for (Premium months and/or extra minutes). */
export async function grantProduct(userId: string, productId: ProductId) {
  const product = PRODUCTS[productId];
  return supabaseRpc("ovozchi_grant", {
    p_user: userId,
    p_premium_months: product.premiumMonths,
    p_extra_seconds: product.extraNaturalSeconds,
  });
}
