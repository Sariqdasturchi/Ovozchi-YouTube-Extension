import { connection, NextResponse } from "next/server";
import { orderReminderOpen, sendOrderReminders } from "@/lib/telegram/order-reminder";

/**
 * To'lanmagan buyurtma eslatmasi: Vercel Cron har kuni 11:00-11:59 da (Toshkent) chaqiradi.
 * Kalit so'ralmaydi: faqat kunduzi ishlaydi va har kimga ko'pi bilan bir marta
 * yuboradi, shuning uchun ortiqcha chaqiruv hech narsani o'zgartirmaydi.
 */
export const maxDuration = 60;

export async function GET() {
  await connection();
  if (!orderReminderOpen()) return NextResponse.json({ ok: false }, { status: 403 });
  try {
    await sendOrderReminders();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[order-reminder] failed:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
