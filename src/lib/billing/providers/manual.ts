import type { PaymentProvider } from "@/lib/billing/payments";
import { botStartLink } from "@/lib/telegram/admin-bot";

/**
 * Qo'lda to'lov (kartaga o'tkazma). Xaridor tarifning aniq narxini to'laydi;
 * buyurtma chek yuborilgan Telegram chati orqali aniqlanadi.
 *
 * TELEGRAM_BOT_USERNAME bo'lsa: kengaytma botni ochadi (t.me/<bot>?start=...),
 * bot karta va summani ko'rsatadi, xaridor chekni botga yuboradi, admin ✅/❌
 * bosadi va bot xaridorga natijani yozadi (src/app/api/telegram/webhook).
 * Aks holda: kengaytmaning o'zida karta + "To'ladim" tugmasi.
 *
 * Env (kamida bittasi): MANUAL_PAY_CARD, MANUAL_PAY_URL.
 * Ixtiyoriy: MANUAL_PAY_HOLDER (karta egasi), MANUAL_PAY_CONTACT (@telegram),
 *            MANUAL_PAY_NOTE. Bot: src/lib/telegram/admin-bot.ts.
 */

export function createManualProvider(): PaymentProvider | null {
  const card = process.env.MANUAL_PAY_CARD?.trim();
  const payUrl = process.env.MANUAL_PAY_URL?.trim();
  if (!card && !payUrl) return null;

  return {
    id: "manual",

    async createCheckout({ orderId, amountUzs }) {
      // Bot sozlangan bo'lsa, to'lov to'liq Telegram'da davom etadi.
      const link = botStartLink(orderId);
      if (link) return { redirectUrl: link, via: "telegram" };
      return {
        manual: {
          orderId,
          amountUzs,
          card,
          cardHolder: process.env.MANUAL_PAY_HOLDER?.trim() || undefined,
          payUrl,
          contact: process.env.MANUAL_PAY_CONTACT?.trim() || undefined,
          note: process.env.MANUAL_PAY_NOTE?.trim() || undefined,
        },
      };
    },

    async handleWebhook() {
      return { status: 404, body: { error: "manual provider has no webhook" } };
    },
  };
}
