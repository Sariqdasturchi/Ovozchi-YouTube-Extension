import { cacheLife } from "next/cache";
import { PROMO, PRODUCTS, type ProductId } from "@/lib/billing/plans";
import { getSupabaseServerConfig, supabaseRpc } from "@/lib/supabase/rest";

/**
 * Xaridor to'laydigan narx. Aksiya (plans.ts, PROMO) birinchi N ta xaridorga,
 * har kimga bir marta beriladi; soni payments jadvalidagi haqiqiy
 * to'lovlardan olinadi. Baza o'qilmasa, aksiya ko'rsatilmaydi.
 */

export interface Buyer {
  userId?: string | null;
  chatId?: number | null;
  email?: string | null;
}

export async function isPromoOpen(buyer: Buyer = {}): Promise<boolean> {
  if (!getSupabaseServerConfig()) return false;
  try {
    const promo = await supabaseRpc<{ taken: number; used: boolean }>("ovozchi_promo", {
      p_product: PROMO.productId,
      p_user: buyer.userId ?? null,
      p_chat: buyer.chatId ?? null,
      p_email: buyer.email ?? null,
    });
    return !promo.used && promo.taken < PROMO.buyers;
  } catch (err) {
    console.warn("[ovozchi-billing] promo check failed:", err);
    return false;
  }
}

/** Sahifalar uchun: aksiya umuman ochiqmi. Bir daqiqada bir yangilanadi. */
export async function isPromoOpenCached(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  return isPromoOpen();
}

/** Birinchi xaridorlar uchun tabiiy ovoz bonusi shu xaridorga ochiqmi. */
export async function isBonusOpen(buyer: Omit<Buyer, "email"> = {}): Promise<boolean> {
  if (!getSupabaseServerConfig()) return false;
  try {
    return await supabaseRpc<boolean>("ovozchi_bonus_open", {
      p_user: buyer.userId ?? null,
      p_chat: buyer.chatId ?? null,
    });
  } catch (err) {
    console.warn("[ovozchi-billing] bonus check failed:", err);
    return false;
  }
}

export async function isBonusOpenCached(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  return isBonusOpen();
}

export function productPrice(id: ProductId, promoOpen: boolean): number {
  return promoOpen && id === PROMO.productId ? PROMO.priceUzs : PRODUCTS[id].priceUzs;
}

export async function priceFor(id: ProductId, buyer: Buyer): Promise<number> {
  return productPrice(id, id === PROMO.productId && (await isPromoOpen(buyer)));
}
