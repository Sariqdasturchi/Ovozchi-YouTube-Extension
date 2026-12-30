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
  /** Premium: oyiga tabiiy (VoiceLab) ovoz. */
  premiumMonthlyNaturalSeconds: 60 * 60,
  /** Premium: oyiga jami (tabiiy + Edge), tugasa to'xtaydi. Paket daqiqalari bunga kirmaydi. */
  premiumMonthlyTotalSeconds: 500 * 60,
  /** Faqat eski xaridorlarga (terms 2): 500 tugagach kuniga Edge, to'langan muddat tugaguncha. */
  premiumAfterCapDailySeconds: 30 * 60,
  /** 2026-12-24 gacha sotilgan Premium: Edge kuniga, to'langan muddat tugaguncha. */
  legacyPremiumDailyEdgeSeconds: 300 * 60,
} as const;

/** Yangi buyurtmalar sharti (payments.terms): 3 = 500 daqiqadan keyin to'xtaydi (supabase/oylik-chegara.sql). */
export const CURRENT_TERMS = 3;

export type ProductId = "premium_month" | "premium_year" | "pack_30" | "pack_100";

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
  pack_30: {
    id: "pack_30",
    title: "Qöşimça 30 daqiqa",
    priceUzs: 35_000,
    premiumMonths: 0,
    extraNaturalSeconds: 30 * 60,
    requiresPremium: true,
  },
  pack_100: {
    id: "pack_100",
    title: "Qöşimça 100 daqiqa",
    priceUzs: 99_000,
    premiumMonths: 0,
    extraNaturalSeconds: 100 * 60,
    requiresPremium: true,
  },
};

/** Birinchi xaridorlar aksiyasi: oylik Premium, har kimga bir marta. */
export const PROMO = {
  productId: "premium_month",
  priceUzs: 59_000,
  buyers: 100,
} as const satisfies { productId: ProductId; priceUzs: number; buyers: number };

/**
 * Birinchi Premium xaridorlarga ko'proq tabiiy ovoz. Soni va muddati
 * supabase/tabiiy-bonus.sql da ham yozilgan, ikkalasini birga o'zgartiring.
 */
export const NATURAL_BONUS = {
  monthlySeconds: 100 * 60,
  buyers: 20,
  months: 3,
} as const;

/** Pro hali sotilmaydi: faqat kartada ko'rinadi, PRODUCTS'da yo'q. */
export const PRO = {
  priceUzs: 149_000,
  monthlyNaturalSeconds: 200 * 60,
  monthlyTotalSeconds: 800 * 60,
} as const;

export function isProductId(value: unknown): value is ProductId {
  return typeof value === "string" && Object.hasOwn(PRODUCTS, value);
}

export function formatUzs(amount: number): string {
  return `${amount.toLocaleString("en-US").replace(/,/g, " ")} söm`;
}
