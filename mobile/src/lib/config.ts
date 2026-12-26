export const API_BASE = "https://ovozchi.uz";

/**
 * Google Play uçun yiğilgan ilova (eas.json dagi "production"). Play qoidasiga
 * köra unda narx, tölov va tölovga olib boradigan havola bölmaydi.
 */
export const IS_PLAY = process.env.EXPO_PUBLIC_STORE === "play";

export const LINKS = {
  // Telegram kanalda narx va APK bor: Play ilovasida yordam poçta orqali.
  help: IS_PLAY ? "mailto:sukhrobbozorov6@gmail.com" : "https://t.me/ovozchiuz",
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
