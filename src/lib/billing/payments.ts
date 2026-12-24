import { CURRENT_TERMS, PRODUCTS, type ProductId } from "@/lib/billing/plans";
import { supabaseRpc } from "@/lib/supabase/rest";
import { createClickProvider } from "@/lib/billing/providers/click";
import { createPaymeProvider } from "@/lib/billing/providers/payme";
import { createMulticardProvider } from "@/lib/billing/providers/multicard";
import { createManualProvider } from "@/lib/billing/providers/manual";

/**
 * To'lovlar.
 *
 * YATT/MCHJsiz (o'zini o'zi band qilgan shaxs) ishlaydigan provayderlar:
 *   - multicard: Multicard to'lov sahifasi (Click, Payme, Uzum, karta)
 *   - manual:    qo'lda to'lov, admin /admin/tolovlar sahifasida tasdiqlaydi
 * YATT/MCHJ ochilgandan keyin: payme, click (to'g'ridan-to'g'ri merchant API).
 *
 *
 * 1. /api/billing/checkout payments jadvaliga 'pending' buyurtma yozadi va
 *    provayderning to'lov sahifasi URL'ini qaytaradi.
 * 2. Provayder /api/billing/webhook/<payme|click> ga xabar yuboradi.
 *    Imzo/kalit shu yerda tekshiriladi, holat o'zgarishi va Premium berish
 *    esa supabase/payments.sql dagi funksiyalarda (qulf bilan) bajariladi.
 *
 * Provayder faqat env to'liq bo'lsa yoqiladi (README: "To'lovlar").
 */

export type PaymentProviderId = "multicard" | "manual" | "payme" | "click";

export interface CheckoutRequest {
  productId: ProductId;
  amountUzs: number;
  /** Our payments.id, passed to the provider as the order id. */
  orderId: number;
  returnUrl: string;
}

/** Shown to the buyer instead of a redirect (manual provider). */
export interface ManualInstructions {
  amountUzs: number;
  orderId: number;
  card?: string;
  cardHolder?: string;
  payUrl?: string;
  contact?: string;
  note?: string;
}

export interface CheckoutResult {
  redirectUrl?: string;
  /** "telegram": to'lov botda davom etadi (kengaytma uzoqroq kutadi). */
  via?: "telegram";
  manual?: ManualInstructions;
}

export interface WebhookResult {
  status: number;
  body: unknown;
}

export interface PaymentProvider {
  id: PaymentProviderId;
  /** Product title, for the fiscal receipt line. */
  createCheckout(req: CheckoutRequest & { title: string }): Promise<CheckoutResult>;
  handleWebhook(request: Request): Promise<WebhookResult>;
}

function loadProviders(): Partial<Record<PaymentProviderId, PaymentProvider>> {
  const list: Partial<Record<PaymentProviderId, PaymentProvider>> = {};
  const multicard = createMulticardProvider();
  if (multicard) list.multicard = multicard;
  const manual = createManualProvider();
  if (manual) list.manual = manual;
  const payme = createPaymeProvider();
  if (payme) list.payme = payme;
  const click = createClickProvider();
  if (click) list.click = click;
  return list;
}

let cached: Partial<Record<PaymentProviderId, PaymentProvider>> | null = null;

export function getProviders() {
  if (!cached) cached = loadProviders();
  return cached;
}

export function getPaymentProvider(id: string): PaymentProvider | null {
  return getProviders()[id as PaymentProviderId] ?? null;
}

export function enabledProviderIds(): PaymentProviderId[] {
  return Object.keys(getProviders()) as PaymentProviderId[];
}

export function paymentsEnabled(): boolean {
  return enabledProviderIds().length > 0;
}

/** Creates a pending order and returns its id. */
export async function createOrder(
  userId: string,
  productId: ProductId,
  provider: PaymentProviderId,
  amountUzs: number
): Promise<number> {
  const product = PRODUCTS[productId];
  const id = await supabaseRpc<number>("ovozchi_payment_create", {
    p_user: userId,
    p_product: product.id,
    p_amount_uzs: amountUzs,
    p_provider: provider,
    p_grant_months: product.premiumMonths,
    p_grant_seconds: product.extraNaturalSeconds,
    p_terms: CURRENT_TERMS,
  });
  return Number(id);
}

export interface OrderStatus {
  id: number;
  product: ProductId;
  status: "pending" | "paid" | "cancelled" | "failed";
  provider: PaymentProviderId;
  amountUzs: number;
}

/** Order status for its owner, or null. */
export async function getOrderStatus(
  userId: string,
  orderId: number
): Promise<OrderStatus | null> {
  return supabaseRpc<OrderStatus | null>("ovozchi_payment_status", {
    p_user: userId,
    p_order: orderId,
  });
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://ovozchi.uz").trim().replace(/\/$/, "");
}

export function paymentReturnUrl(orderId: number): string {
  const base = (process.env.PAYMENT_RETURN_URL || `${siteUrl()}/tolov`).trim();
  return `${base}?order=${orderId}`;
}
