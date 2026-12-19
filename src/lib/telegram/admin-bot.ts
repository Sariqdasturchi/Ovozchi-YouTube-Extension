import { createHmac, timingSafeEqual } from "node:crypto";
import { PRODUCTS, isProductId } from "@/lib/billing/plans";

/**
 * Adminga Telegram orqali qo'lda to'lov haqida xabar va ✅/❌ tugmalari.
 *
 * Env: TELEGRAM_BOT_TOKEN (@BotFather), TELEGRAM_BOT_USERNAME (masalan ovozchi_bot),
 *      TELEGRAM_ADMIN_CHAT_ID (sizning chat id),
 *      TELEGRAM_WEBHOOK_SECRET (kamida 24 belgi; Telegram har so'rovda yuboradi).
 * Webhook: https://ovozchi.uz/api/telegram/webhook (admin paneldagi tugma ulaydi).
 */

const TIMEOUT_MS = 8000;

export function telegramConfig(): { token: string; chatId: string } | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  return token && chatId ? { token, chatId } : null;
}

export function webhookSecret(): string | null {
  const s = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || "";
  return /^[A-Za-z0-9_-]{24,256}$/.test(s) ? s : null;
}

export async function tg<T = unknown>(
  method: string,
  payload: Record<string, unknown> | FormData
): Promise<{ ok: boolean; result?: T; description?: string }> {
  const config = telegramConfig();
  if (!config) return { ok: false, description: "telegram not configured" };
  const isForm = payload instanceof FormData;
  try {
    const api = (process.env.TELEGRAM_API_URL || "https://api.telegram.org").replace(/\/$/, "");
    const res = await fetch(`${api}/bot${config.token}/${method}`, {
      method: "POST",
      headers: isForm ? undefined : { "Content-Type": "application/json" },
      body: isForm ? payload : JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    return (await res.json()) as { ok: boolean; result?: T; description?: string };
  } catch (err) {
    console.warn(`[telegram] ${method} failed:`, err);
    return { ok: false, description: String(err) };
  }
}

export function formatSum(n: number): string {
  return `${Math.round(n).toLocaleString("en-US").replace(/,/g, " ")} so'm`;
}

export function orderButtons(orderId: number) {
  return {
    inline_keyboard: [
      [
        { text: "✅ Tasdiqlash", callback_data: `ok:${orderId}` },
        { text: "❌ Rad etish", callback_data: `no:${orderId}` },
      ],
    ],
  };
}

/** Sends the "customer says they paid" message, with the receipt photo if any. */
export async function notifyManualClaim(info: {
  orderId: number;
  payAmountUzs: number;
  product: string;
  email: string | null;
  receipt?: { bytes: Buffer; type: string } | null;
}): Promise<boolean> {
  const config = telegramConfig();
  if (!config) return false;
  const text =
    `💳 To'lov kutilmoqda: #${info.orderId}\n` +
    `Summa: ${formatSum(info.payAmountUzs)}\n` +
    `Tarif: ${info.product}\n` +
    `Foydalanuvchi: ${info.email || "—"}\n\n` +
    `Kartangizga aynan shu summa tushganini tekshiring.`;
  const markup = orderButtons(info.orderId);

  if (info.receipt) {
    const form = new FormData();
    form.set("chat_id", config.chatId);
    form.set("caption", text);
    form.set("reply_markup", JSON.stringify(markup));
    form.set(
      "photo",
      new Blob([new Uint8Array(info.receipt.bytes)], { type: info.receipt.type }),
      `chek-${info.orderId}.jpg`
    );
    const out = await tg("sendPhoto", form);
    if (out.ok) return true;
  }
  const out = await tg("sendMessage", { chat_id: config.chatId, text, reply_markup: markup });
  return out.ok;
}

// ------------------------------------------------------------ Buyer flow ---

export function productTitle(id: string): string {
  return isProductId(id) ? PRODUCTS[id].title : id;
}

function startSig(orderId: number): string | null {
  const secret = webhookSecret();
  if (!secret) return null;
  return createHmac("sha256", secret).update(`order:${orderId}`).digest("hex").slice(0, 16);
}

/** t.me havola: kengaytmadagi "Premium" shu yerga olib boradi. */
export function botStartLink(orderId: number): string | null {
  const username = botUsername();
  const sig = startSig(orderId);
  if (!username || !sig || !telegramConfig()) return null;
  return `https://t.me/${username}?start=o${orderId}_${sig}`;
}

/** "/start o123_abcd..." parametrini tekshiradi va buyurtma raqamini qaytaradi. */
export function parseStartParam(param: string): number | null {
  const m = param.match(/^o(\d{1,12})_([a-f0-9]{16})$/);
  if (!m) return null;
  const orderId = Number(m[1]);
  const expected = startSig(orderId);
  if (!expected) return null;
  const a = Buffer.from(m[2]);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? orderId : null;
}

export function paymentInstructions(info: { id: number; product: string; payAmountUzs: number | null; amountUzs: number }): string {
  const card = process.env.MANUAL_PAY_CARD?.trim();
  const holder = process.env.MANUAL_PAY_HOLDER?.trim();
  const url = process.env.MANUAL_PAY_URL?.trim();
  const note = process.env.MANUAL_PAY_NOTE?.trim();
  const lines = [
    `🧾 Buyurtma #${info.id}: ${productTitle(info.product)}`,
    "",
    `💰 To'lov summasi: ${formatSum(info.payAmountUzs ?? info.amountUzs)}`,
    "Iltimos, aynan shu summani o'tkazing: oxirgi raqamlar buyurtmangizni bildiradi.",
  ];
  if (card) lines.push("", `💳 Karta: ${card}`);
  if (holder) lines.push(`👤 Egasi: ${holder}`);
  if (url) lines.push(`🔗 To'lov havolasi: ${url}`);
  if (note) lines.push("", note);
  lines.push("", "📸 To'lovdan keyin chek skrinshotini shu chatga yuboring.");
  return lines.join("\n");
}

/** Admin tasdiqlagach yoki rad etgach xaridorga Telegram'da xabar. */
export async function notifyBuyer(
  result: { ok: boolean; chatId?: number | null; product?: string },
  action: "confirm" | "cancel",
  orderId: number
): Promise<void> {
  if (!result.ok || !result.chatId) return;
  const contact = process.env.MANUAL_PAY_CONTACT?.trim();
  const text =
    action === "confirm"
      ? `🎉 To'lov tasdiqlandi! #${orderId}: ${productTitle(result.product || "")} hisobingizga qo'shildi.\n\n` +
        "Ovozchi kengaytmasini oching: tarifingiz \"Premium\" bo'lib turibdi. Yoqimli tomosha!"
      : `❌ #${orderId} to'lov tasdiqlanmadi: kartaga mos summa tushmadi.\n` +
        (contact ? `Xato deb o'ylasangiz, yozing: ${contact}` : "Xato deb o'ylasangiz, chekni qayta yuboring.");
  await tg("sendMessage", { chat_id: result.chatId, text });
}

function botUsername(): string | null {
  const u = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  return u && /^\w{4,64}$/.test(u) ? u : null;
}

function userSig(userHex: string): string | null {
  const secret = webhookSecret();
  if (!secret) return null;
  return createHmac("sha256", secret).update(`user:${userHex}`).digest("hex").slice(0, 16);
}

/** Kengaytmadagi "Premium": botni shu Ovozchi hisobiga bog'lab ochadi. */
export function userStartLink(userId: string): string | null {
  const hex = userId.replace(/-/g, "").toLowerCase();
  const username = botUsername();
  const sig = /^[0-9a-f]{32}$/.test(hex) ? userSig(hex) : null;
  if (!username || !sig || !telegramConfig()) return null;
  return `https://t.me/${username}?start=u${hex}_${sig}`;
}

/** "/start u<hex>_<imzo>" -> foydalanuvchi UUID yoki null. */
export function parseUserStart(param: string): string | null {
  const m = param.match(/^u([0-9a-f]{32})_([a-f0-9]{16})$/);
  if (!m) return null;
  const expected = userSig(m[1]);
  if (!expected) return null;
  const a = Buffer.from(m[2]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const h = m[1];
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
