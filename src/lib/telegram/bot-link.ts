/** Telefondan kelganlarga havola yuboradigan `/start` parametri. */
export const START_COMPUTER = "kompyuter";

/** t.me havola (faqat serverda). Bot sozlanmagan bo'lsa: null. */
export function botLink(start: string): string | null {
  const bot = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  return bot && /^\w{4,64}$/.test(bot)
    ? `https://t.me/${bot}?start=${start}`
    : null;
}
