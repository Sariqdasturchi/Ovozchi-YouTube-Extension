export const SITE_NAME = "Ovozchi";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/$/, "");

export const CHROME_WEB_STORE_URL =
  process.env.NEXT_PUBLIC_CHROME_STORE_URL ?? "";

export const IS_STORE_LIVE = Boolean(CHROME_WEB_STORE_URL);
