export const SITE_NAME = "Ovozchi";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/$/, "");

// Chrome Web Store sahifasi (kengaytma 2026-12-16 da tasdiqlandi).
// Kerak bo'lsa NEXT_PUBLIC_CHROME_STORE_URL orqali almashtirish mumkin.
const DEFAULT_CHROME_WEB_STORE_URL =
  "https://chromewebstore.google.com/detail/ovozchi-%E2%80%94-youtube-ozbekch/iiephebiikocnhhdkmafihpppfbhlkcd";

export const CHROME_WEB_STORE_URL = (
  process.env.NEXT_PUBLIC_CHROME_STORE_URL?.trim() ||
  DEFAULT_CHROME_WEB_STORE_URL
).trim();

export const IS_STORE_LIVE = /^https:\/\//.test(CHROME_WEB_STORE_URL);

// Sarlavha va navbar tugmalari: do'kon tayyor bo'lsa — do'konga,
// aks holda «Qo'shish» bo'limiga (u yerda holat haqida xabar bor).
export const INSTALL_HREF = IS_STORE_LIVE
  ? CHROME_WEB_STORE_URL
  : "#yuklab-olish";
