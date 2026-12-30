/**
 * Ovozchi tariflari: narxlar va limitlar uchun yagona manba.
 * Sayt (narxlar sahifasi), server (limit tekshiruvi) va kelajakdagi to'lov
 * (Payme/Click) shu yerdagi raqamlardan foydalanadi.
 *
 * Daqiqalar video vaqti bo'yicha hisoblanadi: ovozlantirilgan gaplarning
 * davomiyligi. Kunlik limitlar Toshkent vaqti bilan 00:00 da yangilanadi.
 */

export const LIMITS = {
  /** Bepul tarif: Edge ovozi, kuniga. */
  freeDailySeconds: 15 * 60,
  /** Bepul tarif: kalendar oyiga jami. Har oyning 1-kunida yangilanadi. */
  freeMonthlySeconds: 150 * 60,
  /** Bitta IP uchun kuniga (bepul foydalanuvchilar, umumiy NAT hisobga olingan). */
  ipDailySeconds: 120 * 60,
  /** Premium: oyiga tabiiy ovoz. */
  premiumMonthlyNaturalSeconds: 180 * 60,
  /** Premium: oyiga jami (tabiiy + Edge), tugasa to'xtaydi. Paket daqiqalari bunga kirmaydi. */
  premiumMonthlyTotalSeconds: 500 * 60,
  /** Pro: oyiga tabiiy ovoz va jami. */
  proMonthlyNaturalSeconds: 360 * 60,
  proMonthlyTotalSeconds: 800 * 60,
  /** Faqat eski xaridorlarga (terms 2): 500 tugagach kuniga Edge, to'langan muddat tugaguncha. */
  premiumAfterCapDailySeconds: 30 * 60,
  /** 2026-12-24 gacha sotilgan Premium: Edge kuniga, to'langan muddat tugaguncha. */
  legacyPremiumDailyEdgeSeconds: 300 * 60,
} as const;

/** Yangi buyurtmalar sharti (payments.terms): 3 = 500 daqiqadan keyin to'xtaydi (supabase/oylik-chegara.sql). */
export const CURRENT_TERMS = 3;

export type ProductId = "premium_month" | "premium_year" | "pro_month" | "pack_30" | "pack_100";

export interface Product {
  id: ProductId;
  title: string;
  priceUzs: number;
  /** Premium muddatini necha oyga uzaytiradi. */
  premiumMonths: number;
  /** Qo'shimcha tabiiy ovoz soniyalari (muddatsiz, oy oxirida kuymaydi). */
  extraNaturalSeconds: number;
  /** Faqat faol Premium obunachilar sotib oladi. */
  requiresPremium: boolean;
}

export const PRODUCTS: Record<ProductId, Product> = {
  premium_month: {
    id: "premium_month",
    title: "Premium — 1 oy",
    priceUzs: 99_000,
    premiumMonths: 1,
    extraNaturalSeconds: 0,
    requiresPremium: false,
  },
  premium_year: {
    id: "premium_year",
    title: "Premium — 1 yil",
    priceUzs: 990_000,
    premiumMonths: 12,
    extraNaturalSeconds: 0,
    requiresPremium: false,
  },
  // Bazada Pro muddatini shu id beradi: supabase/pro.sql.
  pro_month: {
    id: "pro_month",
    title: "Pro — 1 oy",
    priceUzs: 199_000,
    premiumMonths: 1,
    extraNaturalSeconds: 0,
    requiresPremium: false,
  },
  pack_30: {
    id: "pack_30",
    title: "Qöşimça 30 daqiqa",
    priceUzs: 20_000,
    premiumMonths: 0,
    extraNaturalSeconds: 30 * 60,
    requiresPremium: true,
  },
  pack_100: {
    id: "pack_100",
    title: "Qöşimça 100 daqiqa",
    priceUzs: 59_000,
    premiumMonths: 0,
    extraNaturalSeconds: 100 * 60,
    requiresPremium: true,
  },
};

/** Birinchi xaridorlar aksiyasi: oylik Premium, har kimga bir marta. */
export const PROMO = {
  productId: "premium_month",
  priceUzs: 79_000,
  buyers: 100,
} as const satisfies { productId: ProductId; priceUzs: number; buyers: number };

export function isProductId(value: unknown): value is ProductId {
  return typeof value === "string" && Object.hasOwn(PRODUCTS, value);
}

export function formatUzs(amount: number): string {
  return `${amount.toLocaleString("en-US").replace(/,/g, " ")} söm`;
}
