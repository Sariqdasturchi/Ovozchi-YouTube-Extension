export const SITE_NAME = "Ovozchi";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/$/, "");

// Chrome Web Store sahifasi. Kengaytma tasdiqlangach muhit o'zgaruvchisiga
// to'liq havola yoziladi, masalan:
// NEXT_PUBLIC_CHROME_STORE_URL=https://chromewebstore.google.com/detail/<ID>
export const CHROME_WEB_STORE_URL = (
  process.env.NEXT_PUBLIC_CHROME_STORE_URL ?? ""
).trim();

export const IS_STORE_LIVE = /^https:\/\//.test(CHROME_WEB_STORE_URL);

// Sarlavha va navbar tugmalari: do'kon tayyor bo'lsa — do'konga,
// aks holda «Qo'shish» bo'limiga (u yerda holat haqida xabar bor).
export const INSTALL_HREF = IS_STORE_LIVE
  ? CHROME_WEB_STORE_URL
  : "#yuklab-olish";
