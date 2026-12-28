import { timingSafeEqual } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { supabaseRpc } from "@/lib/supabase/rest";
import {
  CURRENT_TERMS,
  LIMITS,
  NATURAL_BONUS,
  PRODUCTS,
  PROMO,
  isProductId,
  type ProductId,
} from "@/lib/billing/plans";
import { isBonusOpen, isPromoOpen, priceFor, productPrice } from "@/lib/billing/price";
import { INSTALL_HREF } from "@/lib/constants";
import {
  formatSum,
  notifyBuyer,
  orderButtons,
  parseStartParam,
  parseUserStart,
  paymentInstructions,
  productTitle,
  telegramConfig,
  tg,
  webhookSecret,
} from "@/lib/telegram/admin-bot";
import {
  handleBroadcastCallback,
  isBroadcastCallback,
  startBroadcast,
  takeBroadcastInput,
} from "@/lib/telegram/broadcast";
import { handleReminderCallback, isReminderCallback } from "@/lib/telegram/order-reminder";
import {
  handlePaymentsCallback,
  isPaymentsCallback,
  sendPaymentsList,
} from "@/lib/telegram/payments-list";
import { START_COMPUTER } from "@/lib/telegram/bot-link";
import { markSeen, statsText } from "@/lib/telegram/bot-stats";
import { markNoComputer, NO_PC, reminderStatsText } from "@/lib/telegram/reminder";

/**
 * Ovozchi boti (Telegram webhook): kompyuter uchun havola va to'lov.
 *
 * Telefondan kirgan:
 *   /start kompyuter, /kompyuter -> Chrome do'koni havolasi (tugma)
 * Xaridor:
 *   /start u<uuid>_<imzo> -> (kengaytmadagi "Premium") chat Ovozchi hisobiga bog'lanadi,
 *                            tarif tugmalari -> karta + tarif narxi
 *   /start, /start buy   -> (saytdan) tarif tugmalari -> Gmail so'raladi -> buyurtma
 *   /start o<id>_<imzo>  -> (eski 1.2.0) tayyor buyurtma chatga bog'lanadi
 *   rasm / fayl (chek)   -> adminga ✅/❌ tugmalari bilan yuboriladi
 * Admin (TELEGRAM_ADMIN_CHAT_ID):
 *   /stat                -> botdagi foydalanuvchilar va havola hisobi
 *   /tolovlar            -> kim to'lagan, kim to'lamagan (Telegram profili va eslatma tugmasi)
 *   /xabar               -> hammaga xabar: yozish, namuna, tasdiqlab yuborish
 *   ✅ / ❌              -> buyurtma tasdiqlanadi yoki rad etiladi, xaridorga xabar boradi
 *
 * Har so'rovda X-Telegram-Bot-Api-Secret-Token tekshiriladi.
 */

/** /xabar yuborishi javobdan keyin (after) davom etadi. */
export const maxDuration = 120;

type Chat = { id?: number };
type PhotoSize = { file_id: string; file_size?: number };
type Message = {
  message_id: number;
  reply_to_message?: { text?: string };
  chat?: Chat;
  from?: { id?: number; username?: string; first_name?: string };
  text?: string;
  caption?: string;
  media_group_id?: string;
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

const SELLABLE: ProductId[] = ["premium_month", "premium_year", "pack_30", "pack_100"];
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;

function installHint(): string {
  return /^https:\/\//.test(INSTALL_HREF) ? INSTALL_HREF : `${site()}/${INSTALL_HREF}`;
}

/** Telefonda yuborilgan xabar kompyuterdagi Telegram'da ham turadi. */
async function sendComputerLink(chatId: number) {
  const token = await markSeen(chatId, true);
  const sent = await tg("sendMessage", {
    chat_id: chatId,
    text:
      "<b>Havolangiz tayyor</b>\n\n" +
      "1. Kompyuterda Telegram’ni oçing.\n" +
      "2. Şu xabardagi tugmani bosing.\n" +
      "3. Ovozchini Chrome’ga qöşing.",
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[{ text: "Chrome’ga qöşiş", url: token ? `${site()}/k/${token}` : installHint() }]],
    },
  });
  if (!sent.ok) console.error("[telegram] computer link:", sent.description);
}

/** Eslatmadagi "Kompyuterim yo'q" tugmasi. */
async function handleNoComputer(q: CallbackQuery) {
  const chatId = q.message?.chat?.id ?? q.from?.id;
  if (chatId != null) await markNoComputer(chatId);
  await tg("answerCallbackQuery", { callback_query_id: q.id, text: "Rahmat, yozib qöydik." });
}

const minutes = (seconds: number) => Math.round(seconds / 60);

/** Tarif tugmalari ustidagi shartlar: xaridor nimaga to'layotganini ko'rsin. */
function tariffTerms(promoOpen: boolean, bonusOpen: boolean): string {
  const after = LIMITS.premiumAfterCapDailySeconds
    ? ` Tugasa, kuniga ${minutes(LIMITS.premiumAfterCapDailySeconds)} daqiqadan davom etadi.`
    : "";
  const lines = [
    `Premium: oyiga ${minutes(LIMITS.premiumMonthlyNaturalSeconds)} daqiqa tabiiy ovoz, ` +
      `Sardor va Madina bilan birga jami oyiga ${minutes(LIMITS.premiumMonthlyTotalSeconds)} daqiqa.${after}`,
  ];
  if (promoOpen) {
    lines.push(
      `🎁 Birinçi ${PROMO.buyers} xaridorga birinçi oy ${formatSum(PROMO.priceUzs)}, ` +
        `keyingi oylar ${formatSum(PRODUCTS[PROMO.productId].priceUzs)}.`
    );
  }
  if (bonusOpen) {
    lines.push(
      `🎙 Birinçi ${NATURAL_BONUS.buyers} xaridorga dastlabki ${NATURAL_BONUS.months} oy tabiiy ovoz ` +
        `oyiga ${minutes(NATURAL_BONUS.monthlySeconds)} daqiqa.`
    );
  }
  return lines.join("\n");
}

async function showTariffs(chatId: number, linkedEmail?: string | null, minutes = false) {
  // Premium foydalanuvchi "Daqiqa olish"dan kelsa: avval paketlar, keyin uzaytirish.
  const order: ProductId[] = minutes
    ? ["pack_30", "pack_100", "premium_month", "premium_year"]
    : SELLABLE;
  const [promoOpen, bonusOpen] = await Promise.all([
    isPromoOpen({ chatId }),
    isBonusOpen({ chatId }),
  ]);
  const terms = tariffTerms(promoOpen, bonusOpen);
  const rows = order.map((id) => [
    {
      text: `${PRODUCTS[id].title} — ${formatSum(productPrice(id, promoOpen))}`,
      callback_data: `buy:${id}`,
    },
  ]);
  await tg("sendMessage", {
    chat_id: chatId,
    text: minutes
      ? `✅ Ovozchi hisobingiz: ${linkedEmail || "ulandi"}\n\n` +
        "Qöşimça daqiqa paketini tanlang. Paket daqiqalarining muddati yöq, oy oxirida kuyib ketmaydi.\n" +
        "Obunani uzaytiriş uçun pastdagi Premium tugmalarini tanlang.\n\n" +
        terms
      : linkedEmail
      ? `✅ Ovozchi hisobingiz ulandi: ${linkedEmail}\n\n` +
        "Tarifni tanlang. Obuna şu hisobga qöşiladi.\n\n" +
        `${terms}\n\n` +
        "Qöşimça daqiqalar faqat faol Premium obunaçilar uçun."
      : "Assalomu alaykum! Bu Ovozchi boti.\n\n" +
        "Tarifni tanlang. Obuna Ovozchi kengaytmasida Google orqali kirgan hisobingizga qöşiladi.\n\n" +
        `${terms}\n\n` +
        "Qöşimça daqiqalar faqat faol Premium obunaçilar uçun.",
    reply_markup: { inline_keyboard: rows },
  });
}

type OrderOrError = (OrderInfo & { error?: undefined }) | { error: string };

async function replyOrder(chatId: number, out: OrderOrError): Promise<boolean> {
  if (out.error === "needs_premium") {
    await say(chatId, "Qöşimça daqiqalar faqat faol Premium obunaçilar uçun. Avval Premium tarifni tanlang: /start");
    return true;
  }
  if (out.error) return false;
  await say(chatId, paymentInstructions(out as OrderInfo));
  return true;
}

async function handleBuyChoice(q: CallbackQuery, productId: string) {
  const chatId = q.message?.chat?.id ?? q.from?.id;
  await tg("answerCallbackQuery", { callback_query_id: q.id });
  if (chatId == null || !isProductId(productId)) return;
  const product = PRODUCTS[productId];
  const priceUzs = await priceFor(productId, { chatId });

  // Kengaytmadan kelgan (hisobi bog'langan) chat: darhol buyurtma.
  const out = await supabaseRpc<OrderOrError>("ovozchi_tg_order_for_chat", {
    p_chat: chatId,
    p_product: product.id,
    p_amount_uzs: priceUzs,
    p_grant_months: product.premiumMonths,
    p_grant_seconds: product.extraNaturalSeconds,
    p_requires_premium: product.requiresPremium,
    p_terms: CURRENT_TERMS,
  });
  if (out.error !== "not_linked" && (await replyOrder(chatId, out))) return;

  // Saytdan kelgan: Gmail so'raymiz.
  await tg("sendMessage", {
    chat_id: chatId,
    text:
      `Tanlandi: ${product.title} — ${formatSum(priceUzs)}\n\n` +
      "📧 Ovozchi kengaytmasida Google orqali kirgan Gmail manzilingizni javob qilib yozing:",
    reply_markup: { force_reply: true, input_field_placeholder: "misol@gmail.com" },
  });
}

function toNewAlphabet(text: string): string {
  return text
    .replace(/[o][ʻ‘’']/g, "ö")
    .replace(/[O][ʻ‘’']/g, "Ö")
    .replace(/[g][ʻ‘’']/g, "ğ")
    .replace(/[G][ʻ‘’']/g, "Ğ")
    .replace(/sh/g, "ş")
    .replace(/Sh/g, "Ş")
    .replace(/ch/g, "ç")
    .replace(/Ch/g, "Ç");
}

async function handleEmail(chatId: number, email: string, replyText: string) {
  // Tarif bot xabaridagi "Tanlandi: <nomi> — ..." qatoridan aniqlanadi.
  // Yangi alifbodan oldin yuborilgan xabarlarga javob ham tanilsin (o' -> ö va h.k.).
  const reply = toNewAlphabet(replyText);
  const productId = SELLABLE.find((id) =>
    reply.startsWith(`Tanlandi: ${PRODUCTS[id].title} — `)
  );
  if (!productId) {
    await showTariffs(chatId);
    return;
  }
  const product = PRODUCTS[productId];
  const priceUzs = await priceFor(productId, { email });
  const out = await supabaseRpc<OrderOrError>(
    "ovozchi_tg_order_by_email",
    {
      p_email: email,
      p_product: product.id,
      p_amount_uzs: priceUzs,
      p_grant_months: product.premiumMonths,
      p_grant_seconds: product.extraNaturalSeconds,
      p_requires_premium: product.requiresPremium,
      p_chat: chatId,
      p_terms: CURRENT_TERMS,
    }
  );
  if (out.error === "no_user") {
    await say(
      chatId,
      `"${email}" bilan Ovozchi hisobi topilmadi.\n\n` +
        "1. Ovozchi kengaytmasini örnating: " + installHint() + "\n" +
        "2. Kengaytma oynasida \"Google bilan kiriş\"ni bosing.\n" +
        "3. Keyin şu yerga /start yozib, qayta urinib köring."
    );
    return;
  }
  // Aksiya hisobga qarab beriladi, hisob esa Gmail yozilgach ma'lum bo'ladi.
  if (!out.error && !reply.includes(` — ${formatSum((out as OrderInfo).amountUzs)}`)) {
    await say(
      chatId,
      "Narx özgardi: aksiya har kimga bir marta va faqat joy qolganda beriladi. Tölovdan oldin pastdagi summani köring."
    );
  }
  if (!(await replyOrder(chatId, out))) {
    await say(chatId, "Buyurtma yaratib bölmadi. Birozdan keyin qayta urinib köring.");
  }
}

async function handleStart(chatId: number, param: string, isAdmin: boolean) {
  if (!param && isAdmin) {
    await say(
      chatId,
      "Ovozchi tölov boti ulangan. Yangi çeklar şu yerga ✅/❌ tugmalari bilan keladi.\n" +
        "Foydalanuvçilar soni: /stat\n" +
        "Kim tölagan: /tolovlar\n" +
        "Hammaga xabar yuboriş: /xabar\n" +
        "Xaridor oqimini sinaş uçun: /start buy"
    );
    return;
  }
  if (!param || param === "buy") {
    await showTariffs(chatId);
    return;
  }
  if (param.startsWith("u")) {
    const userId = parseUserStart(param);
    if (!userId) {
      await say(chatId, "Havola notöğri yoki eskirgan. Kengaytmada \"Premium\"ni qayta bosing.");
      return;
    }
    const linked = await supabaseRpc<{ email: string | null }>("ovozchi_tg_link", {
      p_chat: chatId,
      p_user: userId,
    });
    await showTariffs(chatId, linked?.email || "Google hisobingiz", param.endsWith("_m"));
    return;
  }
  const orderId = parseStartParam(param);
  if (!orderId) {
    await say(chatId, "Havola notöğri yoki eskirgan. Kengaytmada \"Premium\"ni qayta bosing yoki /start yozing.");
    return;
  }
  const info = await supabaseRpc<OrderInfo | null>("ovozchi_tg_bind", {
    p_order: orderId,
    p_chat: chatId,
  });
  if (!info) {
    await say(chatId, "Bu buyurtma boşqa Telegram hisobiga boğlangan yoki topilmadi.");
    return;
  }
  if (info.status === "paid") {
    await say(chatId, `✅ #${info.id} allaqaçon tölangan. Ovozchi kengaytmasida Premium faol.`);
    return;
  }
  if (info.status !== "pending") {
    await say(chatId, `#${info.id} bekor qilingan. Yangi buyurtma uçun /start yozing.`);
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
      "Kutilayotgan buyurtma topilmadi. Avval tarifni tanlang: /start"
    );
    return;
  }

  const who = msg.from?.username ? `@${msg.from.username}` : msg.from?.first_name || "—";
  const caption =
    `💳 Yangi çek: #${info.id}\n` +
    `Summa: ${formatSum(info.amountUzs)}\n` +
    `Tarif: ${productTitle(info.product)}\n` +
    `Foydalanuvçi: ${info.email || "—"} (${who})\n\n` +
    "Kartangizga aynan şu summa tuşganini tekşiring.";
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
      text: caption + "\n\n(Çek faylini yuborib bölmadi, xaridordan qayta sörang.)",
      reply_markup: orderButtons(info.id),
    });
  }

  await say(
    chatId,
    sent.ok
      ? `✅ Çek qabul qilindi (#${info.id}). Tölov tekşirilgaç şu yerga xabar keladi.`
      : "Çekni adminga yuborib bölmadi. Birozdan keyin qayta yuboring."
  );
}

async function handleDecision(q: CallbackQuery, adminChatId: string) {
  const chatId = String(q.message?.chat?.id ?? "");
  const fromId = String(q.from?.id ?? "");
  if (chatId !== adminChatId && fromId !== adminChatId) {
    await tg("answerCallbackQuery", { callback_query_id: q.id, text: "Ruxsat yöq." });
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
      text: "Bazaga yozib bölmadi, qayta urinib köring.",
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
      const forPayments = isPaymentsCallback(update.callback_query.data);
      const forReminder = isReminderCallback(update.callback_query.data);
      if (forPayments || forReminder || isBroadcastCallback(update.callback_query.data)) {
        const chat = update.callback_query.message?.chat?.id;
        if (String(chat) === config.chatId && forPayments) {
          await handlePaymentsCallback(update.callback_query, Number(chat));
        } else if (String(chat) === config.chatId && forReminder) {
          await handleReminderCallback(update.callback_query, Number(chat));
        } else if (String(chat) === config.chatId) {
          await handleBroadcastCallback(update.callback_query, Number(chat), after);
        } else {
          await tg("answerCallbackQuery", { callback_query_id: update.callback_query.id, text: "Ruxsat yöq." });
        }
        return NextResponse.json({ ok: true });
      }
      const buy = (update.callback_query.data || "").match(/^buy:(\w+)$/);
      if (update.callback_query.data === NO_PC) await handleNoComputer(update.callback_query);
      else if (buy) await handleBuyChoice(update.callback_query, buy[1]);
      else await handleDecision(update.callback_query, config.chatId);
      return NextResponse.json({ ok: true });
    }

    const msg = update.message;
    const chatId = msg?.chat?.id;
    if (!msg || chatId == null) return NextResponse.json({ ok: true });
    const isAdmin = String(chatId) === config.chatId;

    const text = msg.text?.trim() || "";
    const wantsLink = text === `/${START_COMPUTER}` || text === `/start ${START_COMPUTER}`;
    if (!wantsLink) after(() => markSeen(chatId, false));

    if (isAdmin && text === "/stat") {
      await say(chatId, (await statsText(config.chatId)) + (await reminderStatsText()));
    } else if (isAdmin && text === "/tolovlar") {
      await sendPaymentsList(chatId);
    } else if (isAdmin && text === "/xabar") {
      await startBroadcast(chatId);
    } else if (isAdmin && !text.startsWith("/") && (await takeBroadcastInput(chatId, msg))) {
      // Hammaga boradigan xabar yoki uning tugmasi yozildi.
    } else if (wantsLink) {
      await sendComputerLink(chatId);
    } else if (msg.text?.startsWith("/start")) {
      await handleStart(chatId, msg.text.slice(6).trim(), isAdmin);
    } else if (msg.photo?.length || msg.document) {
      await handleReceipt(msg, chatId);
    } else if (msg.text && EMAIL_RE.test(msg.text.trim())) {
      await handleEmail(chatId, msg.text.trim(), msg.reply_to_message?.text || "");
    } else if (!isAdmin) {
      await say(
        chatId,
        "Kompyuter uçun havola: /kompyuter\n" +
          "Tarif va tölov: /start\n" +
          "Tölov çekini rasm (skrinşot) yoki fayl qilib yuboring."
      );
    }
  } catch (err) {
    // Telegram 200 olmasa qayta-qayta yuboradi; xatoni log qilib, 200 qaytaramiz.
    console.error("[telegram] update failed:", err);
    const failedChat =
      update.message?.chat?.id ?? update.callback_query?.message?.chat?.id ?? update.callback_query?.from?.id;
    if (failedChat != null) {
      await say(failedChat, "⚠️ Texnik xatolik yuz berdi. Birozdan keyin qayta urinib köring.");
      if (String(failedChat) !== config.chatId) {
        await say(Number(config.chatId), `⚠️ Bot xatosi: ${String(err).slice(0, 300)}`);
      }
    }
  }
  return NextResponse.json({ ok: true });
}
