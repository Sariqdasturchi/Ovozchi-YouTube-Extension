import { supabaseRpc, supabaseSelect, supabaseUpdate } from "@/lib/supabase/rest";
import {
  botStartLink,
  formatSum,
  paymentInstructions,
  productTitle,
  tg,
} from "@/lib/telegram/admin-bot";
import { escapeHtml, profileLink, tashkentTime } from "@/lib/telegram/buyer-profile";

/**
 * To'lamagan xaridorga eslatma. Faqat admin yuboradi: /tolovlar -> "Tölamaganlar" ->
 * 🔔 tugmasi -> namuna -> "Yuboriş". Telegrami bo'lmagan xaridorga Gmail oynasi ochiladi.
 * Oxirgi yuborilgan payt payments.reminded_at da (supabase/tolov-eslatma.sql).
 */

const CALLBACK = /^eslat:(ask|go|no):(\d{1,12})$/;

/** Shu vaqt ichida ikkinchi bosish xabarni takrorlamaydi. */
const REPEAT_MS = 60_000;

interface Order {
  id: number;
  user_id: string;
  product: string;
  amount_uzs: number;
  status: string;
  claimed_at: string | null;
  reminded_at: string | null;
  tg_chat_id: number | null;
}

export type ReminderCallback = { id: string; data?: string; message?: { message_id: number } };

export const isReminderCallback = (data: string | undefined) => CALLBACK.test(data || "");

export const reminderKey = (orderId: number) => ({
  text: `🔔 #${orderId} ga eslatma`,
  callback_data: `eslat:ask:${orderId}`,
});

function reminderText(order: Order): string {
  const contact = process.env.MANUAL_PAY_CONTACT?.trim();
  return (
    "Assalomu alaykum! Siz Ovozchida buyurtma oçgandingiz, tölov çeki hali kelmadi. " +
    "Davom ettirmoqçi bölsangiz, maʼlumotlar şu yerda:\n\n" +
    `${paymentInstructions({
      id: order.id,
      product: order.product,
      amountUzs: order.amount_uzs,
      payAmountUzs: null,
    })}\n\n` +
    (contact ? `Savolingiz bölsa, yozing: ${contact}\n` : "") +
    "Fikringizdan qaytgan bölsangiz, heç narsa qiliş şart emas."
  );
}

/** Admin bosganda uning Gmail'ida tayyor xat ochiladi. Xatni o'zi yuboradi. */
function gmailButton(order: Order, email: string) {
  const link = botStartLink(order.id);
  const url = new URL("https://mail.google.com/mail/");
  url.search = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: email,
    su: `Ovozchi: #${order.id} buyurtmangiz`,
    body:
      `Assalomu alaykum! Siz Ovozchida buyurtma oçgandingiz: ${productTitle(order.product)}, ` +
      `${formatSum(order.amount_uzs)}. Tölov çeki hali kelmadi.\n\n` +
      (link ? `Davom ettiriş uçun Telegram botimizni oçing: ${link}\n\n` : "") +
      "Fikringizdan qaytgan bölsangiz, heç narsa qiliş şart emas.",
  }).toString();
  return { text: "✉️ Gmail’da xat yoziş", url: url.href };
}

async function loadOrder(id: number): Promise<Order | null> {
  const [order] = await supabaseSelect<Order>(
    "payments",
    `id=eq.${id}&provider=eq.manual` +
      "&select=id,user_id,product,amount_uzs,status,claimed_at,reminded_at,tg_chat_id"
  );
  return order ?? null;
}

/** Buyurtma chati, bo'lmasa shu hisob botga avval bog'langan chat. */
async function chatOf(order: Order): Promise<number | null> {
  if (order.tg_chat_id) return order.tg_chat_id;
  const [link] = await supabaseSelect<{ chat_id: number }>(
    "tg_links",
    `user_id=eq.${order.user_id}&select=chat_id&order=updated_at.desc&limit=1`
  );
  return link?.chat_id ?? null;
}

async function emailOf(order: Order): Promise<string | null> {
  const [profile] = await supabaseSelect<{ email: string | null }>(
    "profiles",
    `user_id=eq.${order.user_id}&select=email`
  );
  return profile?.email ?? null;
}

function closedReason(order: Order | null): string | null {
  if (!order) return "Bu buyurtma topilmadi.";
  if (order.status !== "pending") return `#${order.id} endi oçiq emas, eslatma kerak emas.`;
  if (order.claimed_at) return `#${order.id} çek yuborgan, uni tekşiriş kerak. Eslatma yuborilmaydi.`;
  return null;
}

function failureText(description: string): string {
  if (/bot was blocked/i.test(description)) return "xaridor botni bloklagan";
  if (/chat not found|can't initiate/i.test(description)) return "xaridor botni hali oçmagan";
  if (/user is deactivated/i.test(description)) return "xaridorning Telegram hisobi öçirilgan";
  return `Telegram javobi: ${description || "nomaʼlum xato"}`;
}

/** Namuna va tasdiqlash tugmasi. */
async function ask(adminChat: number, id: number): Promise<void> {
  const order = await loadOrder(id);
  const closed = closedReason(order);
  if (!order || closed) {
    await tg("sendMessage", { chat_id: adminChat, text: closed });
    return;
  }
  const chat = await chatOf(order);
  if (!chat) {
    const email = await emailOf(order);
    await tg("sendMessage", {
      chat_id: adminChat,
      text:
        `#${id} buyurtmani oçgan, lekin botga ötib “Start”ni bosmagan. Bot unga yoza olmaydi.` +
        (email ? `\n\nGmail orqali yozişingiz mumkin: ${email}` : ""),
      reply_markup: email ? { inline_keyboard: [[gmailButton(order, email)]] } : undefined,
    });
    return;
  }
  const before = order.reminded_at
    ? `\nAvval yuborişga urinilgan: ${tashkentTime(order.reminded_at)}`
    : "";
  const sent = await tg("sendMessage", {
    chat_id: adminChat,
    text:
      `<b>#${id} ga şu xabar boradi:</b> ${await profileLink(chat)}${before}\n\n` +
      `<blockquote>${escapeHtml(reminderText(order))}</blockquote>`,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Yuboriş", callback_data: `eslat:go:${id}` },
          { text: "Bekor qiliş", callback_data: `eslat:no:${id}` },
        ],
      ],
    },
  });
  if (!sent.ok) throw new Error(`eslatma: ${sent.description}`);
}

async function send(id: number): Promise<{ text: string; mail?: ReturnType<typeof gmailButton> }> {
  const order = await loadOrder(id);
  const closed = closedReason(order);
  if (!order || closed) return { text: closed || "" };
  const chat = await chatOf(order);
  if (!chat) return { text: `#${id} da Telegram boğlanmagan.` };
  // Chek shu chatdan kelganda buyurtma topilsin.
  if (!order.tg_chat_id) await supabaseRpc("ovozchi_tg_bind", { p_order: id, p_chat: chat });

  // Belgi yuborishdan oldin qo'yiladi va faqat o'qilgan qiymat o'zgarmagan bo'lsa:
  // tugma ikki marta bosilsa ham bitta xabar boradi.
  const now = Date.now();
  const before = order.reminded_at;
  const fresh = before && now - Date.parse(before) < REPEAT_MS;
  const taken = fresh
    ? []
    : await supabaseUpdate<{ id: number }>(
        "payments",
        `id=eq.${id}&status=eq.pending&claimed_at=is.null&select=id` +
          `&reminded_at=${before ? `eq.${encodeURIComponent(before)}` : "is.null"}`,
        { reminded_at: new Date(now).toISOString() }
      );
  if (!taken.length) return { text: `#${id} ga eslatma hozirgina yuborilgan.` };

  const out = await tg("sendMessage", {
    chat_id: chat,
    text: reminderText(order),
    disable_web_page_preview: true,
  });
  const who = await profileLink(chat);
  if (out.ok) return { text: `✅ #${id} ga eslatma yuborildi: ${who}` };

  console.warn("[order-reminder]", out.description);
  await supabaseUpdate("payments", `id=eq.${id}&select=id`, { reminded_at: before });
  const email = await emailOf(order);
  return {
    text: `❌ #${id} ga bormadi: ${escapeHtml(failureText(out.description || ""))}.\n${who}`,
    mail: email ? gmailButton(order, email) : undefined,
  };
}

export async function handleReminderCallback(q: ReminderCallback, adminChat: number): Promise<void> {
  await tg("answerCallbackQuery", { callback_query_id: q.id });
  const m = (q.data || "").match(CALLBACK);
  if (!m || !q.message) return;
  const id = Number(m[2]);
  if (m[1] === "ask") {
    await ask(adminChat, id);
    return;
  }
  const done: Awaited<ReturnType<typeof send>> =
    m[1] === "go" ? await send(id) : { text: `#${id}: bekor qilindi, heç narsa yuborilmadi.` };
  await tg("editMessageText", {
    chat_id: adminChat,
    message_id: q.message.message_id,
    text: done.text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: done.mail ? [[done.mail]] : [] },
  });
}
