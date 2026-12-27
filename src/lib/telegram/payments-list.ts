import { supabaseSelect } from "@/lib/supabase/rest";
import { formatSum, productTitle, tg } from "@/lib/telegram/admin-bot";
import { escapeHtml, profileLink } from "@/lib/telegram/buyer-profile";

/** Admin /tolovlar: kim to'lagan, kim buyurtma ochib to'lamagan. Profili bosilsa ochiladi. */

const PAGE = 8;
const CALLBACK = /^tolov:(paid|pending):(\d{1,6})$/;

type View = "paid" | "pending";

interface Row {
  id: number;
  user_id: string;
  product: string;
  amount_uzs: number;
  created_at: string;
  paid_at: string | null;
  claimed_at: string | null;
  tg_chat_id: number | null;
}

export type ListCallback = { id: string; data?: string; message?: { message_id: number } };

export const isPaymentsCallback = (data: string | undefined) => CALLBACK.test(data || "");

function when(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("day")}.${get("month")}.${get("year")} ${get("hour")}:${get("minute")}`;
}

async function emailsOf(rows: Row[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.map((r) => r.user_id))];
  if (!ids.length) return new Map();
  const found = await supabaseSelect<{ user_id: string; email: string | null }>(
    "profiles",
    `user_id=in.(${ids.join(",")})&select=user_id,email`
  );
  return new Map(found.map((p) => [p.user_id, p.email || "—"]));
}

async function page(view: View, wanted: number) {
  const totals = await supabaseSelect<{ amount_uzs: number; user_id: string }>(
    "payments",
    `status=eq.${view}&select=amount_uzs,user_id`
  );
  const last = Math.max(0, Math.ceil(totals.length / PAGE) - 1);
  const index = Math.min(wanted, last);
  const order = view === "paid" ? "paid_at.desc,id.desc" : "id.desc";
  const rows = await supabaseSelect<Row>(
    "payments",
    `status=eq.${view}&select=id,user_id,product,amount_uzs,created_at,paid_at,claimed_at,tg_chat_id` +
      `&order=${order}&limit=${PAGE}&offset=${index * PAGE}`
  );
  const [emails, profiles] = await Promise.all([
    emailsOf(rows),
    Promise.all(rows.map((r) => (r.tg_chat_id ? profileLink(r.tg_chat_id) : "Telegram boğlanmagan"))),
  ]);

  const items = rows.map((r, i) => {
    const state =
      view === "paid"
        ? `✅ ${when(r.paid_at || r.created_at)}`
        : r.claimed_at
          ? "🧾 Çek kelgan, tekşiriş kerak"
          : `⏳ Çek kelmagan, oçilgan: ${when(r.created_at)}`;
    return (
      `<b>#${r.id}</b> ${profiles[i]}\n` +
      `${escapeHtml(productTitle(r.product))}, ${formatSum(r.amount_uzs)}\n` +
      `${escapeHtml(emails.get(r.user_id) || "—")}\n${state}`
    );
  });
  const people = new Set(totals.map((t) => t.user_id)).size;
  const sum = totals.reduce((n, t) => n + t.amount_uzs, 0);
  const head =
    view === "paid"
      ? `<b>Tölaganlar</b>\n${people} kişi, ${totals.length} ta tölov, jami ${formatSum(sum)}`
      : `<b>Tölamaganlar</b>\n${people} kişi, ${totals.length} ta oçiq buyurtma`;

  const key = (text: string, v: View, n: number) => ({ text, callback_data: `tolov:${v}:${n}` });
  const nav = [
    ...(index > 0 ? [key("‹ Yangiroq", view, index - 1)] : []),
    ...(index < last ? [key("Eskiroq ›", view, index + 1)] : []),
  ];
  return {
    text: [head, ...(items.length ? items : ["Hozirça yöq."])].join("\n\n"),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        ...(nav.length ? [nav] : []),
        [view === "paid" ? key("Tölamaganlar", "pending", 0) : key("Tölaganlar", "paid", 0)],
      ],
    },
  };
}

export async function sendPaymentsList(chatId: number): Promise<void> {
  const out = await tg("sendMessage", { chat_id: chatId, ...(await page("paid", 0)) });
  if (!out.ok) throw new Error(`tolovlar: ${out.description}`);
}

export async function handlePaymentsCallback(q: ListCallback, chatId: number): Promise<void> {
  await tg("answerCallbackQuery", { callback_query_id: q.id });
  const m = (q.data || "").match(CALLBACK);
  if (!m || !q.message) return;
  await tg("editMessageText", {
    chat_id: chatId,
    message_id: q.message.message_id,
    ...(await page(m[1] as View, Number(m[2]))),
  });
}
