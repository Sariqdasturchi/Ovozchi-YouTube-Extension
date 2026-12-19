import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabaseRpc } from "@/lib/supabase/rest";
import {
  formatSum,
  notifyBuyer,
  orderButtons,
  parseStartParam,
  paymentInstructions,
  productTitle,
  telegramConfig,
  tg,
  webhookSecret,
} from "@/lib/telegram/admin-bot";

/**
 * Ovozchi to'lov boti (Telegram webhook).
 *
 * Xaridor:
 *   /start o<id>_<imzo>  -> buyurtma chatga bog'lanadi, karta va noyob summa ko'rsatiladi
 *   rasm / fayl (chek)   -> adminga ✅/❌ tugmalari bilan yuboriladi
 * Admin (TELEGRAM_ADMIN_CHAT_ID):
 *   ✅ / ❌              -> buyurtma tasdiqlanadi yoki rad etiladi, xaridorga xabar boradi
 *
 * Har so'rovda X-Telegram-Bot-Api-Secret-Token tekshiriladi.
 */

type Chat = { id?: number };
type PhotoSize = { file_id: string; file_size?: number };
type Message = {
  message_id: number;
  chat?: Chat;
  from?: { id?: number; username?: string; first_name?: string };
  text?: string;
  caption?: string;
  photo?: PhotoSize[];
  document?: { file_id: string; mime_type?: string; file_name?: string };
};
type CallbackQuery = { id: string; from?: { id?: number }; data?: string; message?: Message };
type Update = { message?: Message; callback_query?: CallbackQuery };

type OrderInfo = {
  id: number;
  product: string;
  status: string;
  amountUzs: number;
  payAmountUzs: number | null;
  claimedAt: string | null;
  chatId: number | null;
  email: string | null;
};

type SetResult = { ok: boolean; message: string; chatId?: number | null; product?: string };

function secretOk(given: string | null, expected: string): boolean {
  const a = Buffer.from(given || "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const site = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://ovozchi.uz").replace(/\/$/, "");

function say(chatId: number, text: string) {
  return tg("sendMessage", { chat_id: chatId, text, disable_web_page_preview: true });
}

async function handleStart(chatId: number, param: string, isAdmin: boolean) {
  if (!param) {
    await say(
      chatId,
      isAdmin
        ? "Ovozchi to'lov boti ulangan. Yangi cheklar shu yerga ✅/❌ tugmalari bilan keladi."
        : "Assalomu alaykum! Bu Ovozchi to'lov boti.\n\n" +
            "Premium sotib olish uchun Ovozchi kengaytmasini oching va \"Premium\" tugmasini bosing: " +
            `u sizni shu yerga buyurtmangiz bilan olib keladi.\n\n${site()}/narxlar`
    );
    return;
  }
  const orderId = parseStartParam(param);
  if (!orderId) {
    await say(chatId, "Havola noto'g'ri yoki eskirgan. Kengaytmada \"Premium\"ni qayta bosing.");
    return;
  }
  const info = await supabaseRpc<OrderInfo | null>("ovozchi_tg_bind", {
    p_order: orderId,
    p_chat: chatId,
  });
  if (!info) {
    await say(chatId, "Bu buyurtma boshqa Telegram hisobiga bog'langan yoki topilmadi.");
    return;
  }
  if (info.status === "paid") {
    await say(chatId, `✅ #${info.id} allaqachon to'langan. Ovozchi kengaytmasida Premium faol.`);
    return;
  }
  if (info.status !== "pending") {
    await say(chatId, `#${info.id} bekor qilingan. Kengaytmada "Premium"ni qayta bosing.`);
    return;
  }
  await say(chatId, paymentInstructions(info));
}

async function handleReceipt(msg: Message, chatId: number) {
  const config = telegramConfig();
  if (!config) return;
  const info = await supabaseRpc<OrderInfo | null>("ovozchi_tg_claim", { p_chat: chatId });
  if (!info) {
    await say(
      chatId,
      "Kutilayotgan buyurtma topilmadi. Avval Ovozchi kengaytmasida \"Premium\" tugmasini bosing."
    );
    return;
  }

  const who = msg.from?.username ? `@${msg.from.username}` : msg.from?.first_name || "—";
  const caption =
    `💳 Yangi chek: #${info.id}\n` +
    `Summa: ${formatSum(info.payAmountUzs ?? info.amountUzs)}\n` +
    `Tarif: ${productTitle(info.product)}\n` +
    `Foydalanuvchi: ${info.email || "—"} (${who})\n\n` +
    "Kartangizga aynan shu summa tushganini tekshiring.";
  const base = { chat_id: config.chatId, caption, reply_markup: orderButtons(info.id) };

  let sent;
  if (msg.photo?.length) {
    const best = msg.photo[msg.photo.length - 1];
    sent = await tg("sendPhoto", { ...base, photo: best.file_id });
  } else if (msg.document) {
    sent = await tg("sendDocument", { ...base, document: msg.document.file_id });
  }
  if (!sent?.ok) {
    // Fayl yuborilmasa ham admin xabarni olsin.
    sent = await tg("sendMessage", {
      chat_id: config.chatId,
      text: caption + "\n\n(Chek faylini yuborib bo'lmadi, xaridordan qayta so'rang.)",
      reply_markup: orderButtons(info.id),
    });
  }

  await say(
    chatId,
    sent.ok
      ? `✅ Chek qabul qilindi (#${info.id}). To'lov tekshirilgach shu yerga xabar keladi.`
      : "Chekni adminga yuborib bo'lmadi. Birozdan keyin qayta yuboring."
  );
}

async function handleDecision(q: CallbackQuery, adminChatId: string) {
  const chatId = String(q.message?.chat?.id ?? "");
  const fromId = String(q.from?.id ?? "");
  if (chatId !== adminChatId && fromId !== adminChatId) {
    await tg("answerCallbackQuery", { callback_query_id: q.id, text: "Ruxsat yo'q." });
    return;
  }
  const m = (q.data || "").match(/^(ok|no):(\d{1,12})$/);
  if (!m) {
    await tg("answerCallbackQuery", { callback_query_id: q.id });
    return;
  }
  const orderId = Number(m[2]);
  const action = m[1] === "ok" ? "confirm" : "cancel";

  let out: SetResult;
  try {
    out = await supabaseRpc<SetResult>("ovozchi_manual_set", {
      p_order: orderId,
      p_action: action,
      p_note: `telegram-${orderId}`,
    });
  } catch (err) {
    console.error("[telegram] manual_set failed:", err);
    await tg("answerCallbackQuery", {
      callback_query_id: q.id,
      text: "Bazaga yozib bo'lmadi, qayta urinib ko'ring.",
      show_alert: true,
    });
    return;
  }

  await tg("answerCallbackQuery", { callback_query_id: q.id, text: out.message });
  if (!out.ok) return;

  await notifyBuyer(out, action, orderId);

  if (q.message) {
    const mark =
      action === "confirm" ? "\n\n✅ Tasdiqlandi, Premium berildi." : "\n\n❌ Rad etildi.";
    const base = (q.message.caption ?? q.message.text ?? "").slice(0, 900);
    const edit = {
      chat_id: q.message.chat?.id,
      message_id: q.message.message_id,
      reply_markup: { inline_keyboard: [] },
    };
    if (q.message.photo || q.message.document) {
      await tg("editMessageCaption", { ...edit, caption: base + mark });
    } else {
      await tg("editMessageText", { ...edit, text: base + mark });
    }
  }
}

export async function POST(request: NextRequest) {
  const secret = webhookSecret();
  const config = telegramConfig();
  if (!secret || !config) return NextResponse.json({ ok: false }, { status: 501 });
  if (!secretOk(request.headers.get("x-telegram-bot-api-secret-token"), secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: Update;
  try {
    update = await request.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  try {
    if (update.callback_query) {
      await handleDecision(update.callback_query, config.chatId);
      return NextResponse.json({ ok: true });
    }

    const msg = update.message;
    const chatId = msg?.chat?.id;
    if (!msg || chatId == null) return NextResponse.json({ ok: true });
    const isAdmin = String(chatId) === config.chatId;

    if (msg.text?.startsWith("/start")) {
      await handleStart(chatId, msg.text.slice(6).trim(), isAdmin);
    } else if (msg.photo?.length || msg.document) {
      await handleReceipt(msg, chatId);
    } else if (!isAdmin) {
      await say(
        chatId,
        "Chekni rasm (skrinshot) yoki fayl qilib yuboring. Yangi buyurtma uchun kengaytmada \"Premium\"ni bosing."
      );
    }
  } catch (err) {
    // Telegram 200 olmasa qayta-qayta yuboradi; xatoni log qilib, 200 qaytaramiz.
    console.error("[telegram] update failed:", err);
  }
  return NextResponse.json({ ok: true });
}
