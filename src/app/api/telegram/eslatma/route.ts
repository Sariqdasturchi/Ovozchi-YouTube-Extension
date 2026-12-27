import { NextResponse } from "next/server";
import { telegramConfig, tg } from "@/lib/telegram/admin-bot";
import { reminderOpen, sendReminders } from "@/lib/telegram/reminder";

/**
 * Bir martalik eslatmani boshlaydi. Kalit so'ralmaydi: u faqat egasi tasdiqlagan
 * vaqt oralig'ida ishlaydi va har kimga ko'pi bilan bir marta yuboradi, shuning
 * uchun ortiqcha chaqiruv hech narsani o'zgartirmaydi.
 */
export const maxDuration = 60;

export async function POST() {
  if (!reminderOpen()) return NextResponse.json({ open: false }, { status: 403 });
  try {
    const { sent, failed, finished } = await sendReminders();
    const config = telegramConfig();
    if (config && sent + failed > 0) {
      await tg("sendMessage", {
        chat_id: config.chatId,
        text: `📣 Eslatma: ${sent} kişiga yetib bordi, ${failed} tasiga bormadi.`,
      });
    }
    return NextResponse.json({ open: true, finished });
  } catch (err) {
    console.error("[reminder] failed:", err);
    return NextResponse.json({ open: true, finished: false }, { status: 500 });
  }
}
