export const API_BASE = "https://ovozchi.uz";

export const LINKS = {
  help: "https://t.me/ovozchiuz",
  privacy: "https://ovozchi.uz/privacy",
  terms: "https://ovozchi.uz/oferta",
} as const;

/**
 * Server javob bermaganda körsatiladigan qiymatlar (src/lib/billing/plans.ts).
 * Odatda limitlar /api/me dan, narxlar /api/billing/checkout dan olinadi.
 */
export const DEFAULTS = {
  freeDailySeconds: 30 * 60,
  premiumMonthlyTotalSeconds: 500 * 60,
  premiumMonthlyNaturalSeconds: 60 * 60,
  monthPriceUzs: 79_000,
  yearPriceUzs: 790_000,
} as const;
