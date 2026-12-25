import { after, NextRequest } from "next/server";
import { checkRateLimit, getClientIp, isOriginAllowed } from "@/lib/api/guard";
import { countClick } from "@/lib/telegram/bot-stats";

/** Saytdagi "Telegram'imga yuborish" bosilganini sanaydi. Shaxsiy ma'lumot yozilmaydi. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || !isOriginAllowed(origin)) return new Response(null, { status: 403 });
  // Mobil operatorlarda ko'p odam bitta IP orqali chiqadi, shuning uchun chegara keng.
  if (!checkRateLimit(`hisob:${getClientIp(request)}`, 60, 60_000).ok) {
    return new Response(null, { status: 429 });
  }
  after(countClick);
  return new Response(null, { status: 204 });
}
