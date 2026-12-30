import { LIMITS } from "@/lib/billing/plans";
import { SITE_URL } from "@/lib/constants";
import { supabaseRpc } from "@/lib/supabase/rest";
import { telegramConfig, tg } from "@/lib/telegram/admin-bot";

/**
 * Havolani olib, kompyuterda ochmaganlarga bir martalik eslatma
 * (supabase/bot-eslatma.sql). Har kimga ko'pi bilan bir marta boradi: belgi bazada.
 */

/** Egasi tasdiqlagan vaqt: 2026-12-26, 20:00–21:30 (Toshkent). */
const OPENS_AT = Date.parse("2026-12-26T20:00:00+05:00");
const CLOSES_AT = Date.parse("2026-12-26T21:30:00+05:00");

/** Telegram sekundiga 30 tagacha xabarga ruxsat beradi. */
const BATCH = 20;
const BATCH_MS = 1100;
const RUN_MS = 40_000;

export const NO_PC = "nopc";

const TEXT =
  "<b>Kompyuteringiz yoningizdami? 💻</b>\n\n" +
  "Siz Ovozchi havolasini olgandingiz. Örnatiş 1 daqiqa:\n\n" +
  "1. Kompyuterda Chrome’ni oçing.\n" +
  "2. <b>ovozchi.uz</b> deb yozing.\n" +
  "3. “Chrome’ga qöşiş” tugmasini bosing.\n\n" +
  "Keyin YouTube’dagi videoni özbekça tinglaysiz. " +
  `Kuniga ${LIMITS.freeDailySeconds / 60}, oyiga ${LIMITS.freeMonthlySeconds / 60} daqiqa bepul.\n\n` +
  "<i>Bu eslatma faqat bir marta keladi.</i>";

interface Target {
  chat_id: number;
  token: string;
}

export function reminderOpen(now = Date.now()): boolean {
  return now >= OPENS_AT && now < CLOSES_AT;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendOne({ chat_id, token }: Target): Promise<boolean> {
  const payload = {
    chat_id,
    text: TEXT,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    reply_markup: {
      inline_keyboard: [
        [{ text: "Chrome’ga qöşiş", url: `${SITE_URL}/k/${token}` }],
        [{ text: "Kompyuterim yöq", callback_data: NO_PC }],
      ],
    },
  };
  let out = await tg("sendMessage", payload);
  // 429 da xabar aniq bormagan, shuning uchun qayta yuborish xavfsiz.
  const wait = !out.ok && /retry after (\d+)/i.exec(out.description || "");
  if (wait) {
    await sleep(Math.min(Number(wait[1]), 10) * 1000 + 200);
    out = await tg("sendMessage", payload);
  }
  if (!out.ok) console.warn("[reminder]", out.description);
  return out.ok;
}

/** Navbat tugaguncha yoki vaqt chegarasigacha yuboradi. */
export async function sendReminders(): Promise<{ sent: number; failed: number; finished: boolean }> {
  const config = telegramConfig();
  if (!config) throw new Error("telegram not configured");
  const until = Date.now() + RUN_MS;
  let sent = 0;
  let failed = 0;
  while (Date.now() < until && reminderOpen()) {
    const started = Date.now();
    const targets = await supabaseRpc<Target[]>("ovozchi_remind_claim", {
      p_admin: Number(config.chatId),
      p_limit: BATCH,
    });
    if (!targets.length) return { sent, failed, finished: true };
    const results = await Promise.all(targets.map(sendOne));
    const delivered = targets.filter((_, i) => results[i]).map((t) => t.chat_id);
    sent += delivered.length;
    failed += targets.length - delivered.length;
    if (delivered.length) {
      await supabaseRpc("ovozchi_remind_done", { p_chats: delivered }).catch((err) =>
        console.warn("[reminder] done:", err)
      );
    }
    await sleep(Math.max(0, BATCH_MS - (Date.now() - started)));
  }
  return { sent, failed, finished: false };
}

export async function markNoComputer(chatId: number): Promise<void> {
  try {
    await supabaseRpc("ovozchi_no_pc", { p_chat: chatId });
  } catch (err) {
    console.warn("[reminder] no pc:", err);
  }
}

/** Admin /stat uchun qatorlar. Eslatma bo'lmagan yoki SQL ishga tushmagan bo'lsa bo'sh. */
export async function reminderStatsText(): Promise<string> {
  try {
    const s = await supabaseRpc<{ tried: number; sent: number; opened: number; noPc: number }>(
      "ovozchi_remind_stats",
      {}
    );
    if (!s.tried) return "";
    return (
      `\n\nEslatma yetib borgan: ${s.sent}\n` +
      `Eslatmadan keyin kompyuterda oçgan: ${s.opened}\n` +
      `“Kompyuterim yöq” degan: ${s.noPc}`
    );
  } catch {
    return "";
  }
}
