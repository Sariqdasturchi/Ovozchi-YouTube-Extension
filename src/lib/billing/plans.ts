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
  freeDailySeconds: 30 * 60,
  /** Bitta IP uchun kuniga (bepul foydalanuvchilar, umumiy NAT hisobga olingan). */
  ipDailySeconds: 120 * 60,
  /** Premium: oyiga tabiiy (VoiceLab) ovoz. */
  premiumMonthlyNaturalSeconds: 60 * 60,
  /** Premium: Edge ovozi kuniga (amalda cheksiz, suiiste'moldan himoya). */
  premiumDailyEdgeSeconds: 300 * 60,
} as const;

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
    priceUzs: 59_000,
    premiumMonths: 1,
    extraNaturalSeconds: 0,
    requiresPremium: false,
  },
  premium_year: {
    id: "premium_year",
    title: "Premium — 1 yil",
    priceUzs: 590_000,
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

export function isProductId(value: unknown): value is ProductId {
  return typeof value === "string" && Object.hasOwn(PRODUCTS, value);
}

export function formatUzs(amount: number): string {
  return `${amount.toLocaleString("en-US").replace(/,/g, " ")} söm`;
}
