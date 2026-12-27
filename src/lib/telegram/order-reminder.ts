import { supabaseRpc } from "@/lib/supabase/rest";
import { paymentInstructions, telegramConfig, tg } from "@/lib/telegram/admin-bot";
import { profileLink } from "@/lib/telegram/buyer-profile";

/**
 * Buyurtma ochib, chek yubormagan xaridorga ertasi kuni bir martalik eslatma
 * (supabase/tolov-eslatma.sql). Har kuni vercel.json dagi cron chaqiradi.
 */

/** Toshkent vaqti bilan shu soatlardan tashqarida hech kimga yozilmaydi. */
const FROM_HOUR = 10;
const TO_HOUR = 20;

const BATCH = 20;
const BATCH_MS = 1100;
const RUN_MS = 40_000;

interface Order {
  id: number;
  product: string;
  amountUzs: number;
  payAmountUzs: number | null;
  chatId: number;
}

export function orderReminderOpen(now = new Date()): boolean {
  const hour = (now.getUTCHours() + 5) % 24;
  return hour >= FROM_HOUR && hour < TO_HOUR;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function reminderText(order: Order): string {
  const contact = process.env.MANUAL_PAY_CONTACT?.trim();
  return (
    "Assalomu alaykum! Siz Ovozchida buyurtma oçgandingiz, tölov çeki hali kelmadi. " +
    "Davom ettirmoqçi bölsangiz, maʼlumotlar şu yerda:\n\n" +
    `${paymentInstructions(order)}\n\n` +
    (contact ? `Savolingiz bölsa, yozing: ${contact}\n` : "") +
    "Fikringizdan qaytgan bölsangiz, heç narsa qiliş şart emas. Bu eslatma faqat bir marta keladi."
  );
}

async function sendOne(order: Order): Promise<boolean> {
  const payload = {
    chat_id: order.chatId,
    text: reminderText(order),
    disable_web_page_preview: true,
  };
  let out = await tg("sendMessage", payload);
  // 429 da xabar aniq bormagan, shuning uchun qayta yuborish xavfsiz.
  const wait = !out.ok && /retry after (\d+)/i.exec(out.description || "");
  if (wait) {
    await sleep(Math.min(Number(wait[1]), 10) * 1000 + 200);
    out = await tg("sendMessage", payload);
  }
  if (!out.ok) console.warn("[order-reminder]", out.description);
  return out.ok;
}

/** Navbatdagilarga yozadi va adminga kimga borganini aytadi. */
export async function sendOrderReminders(): Promise<void> {
  const config = telegramConfig();
  if (!config) throw new Error("telegram not configured");
  const until = Date.now() + RUN_MS;
  const sent: Order[] = [];
  let failed = 0;
  while (Date.now() < until) {
    const started = Date.now();
    const orders = await supabaseRpc<Order[]>("ovozchi_order_remind_claim", {
      p_admin: Number(config.chatId),
      p_limit: BATCH,
    });
    if (!orders.length) break;
    const results = await Promise.all(orders.map(sendOne));
    const delivered = orders.filter((_, i) => results[i]);
    sent.push(...delivered);
    failed += orders.length - delivered.length;
    if (orders.length < BATCH) break;
    await sleep(Math.max(0, BATCH_MS - (Date.now() - started)));
  }
  if (!sent.length && !failed) return;

  const shown = sent.slice(0, BATCH);
  const lines = await Promise.all(shown.map(async (o) => `#${o.id} ${await profileLink(o.chatId)}`));
  if (sent.length > shown.length) lines.push(`va yana ${sent.length - shown.length} kişi`);
  await tg("sendMessage", {
    chat_id: config.chatId,
    text:
      `🔔 Tölov eslatmasi ${sent.length} kişiga yuborildi` +
      (failed ? `, ${failed} kişiga bormadi` : "") +
      (lines.length ? `:\n\n${lines.join("\n")}` : "."),
    parse_mode: "HTML",
  });
}
