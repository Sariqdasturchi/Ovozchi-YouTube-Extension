import { cacheLife } from "next/cache";
import { getSupabaseServerConfig, supabaseCount } from "@/lib/supabase/rest";
import { telegramConfig } from "@/lib/telegram/admin-bot";

/**
 * Sayt uchun umumiy foydalanuvchilar soni: botdagilar + ro'yxatdan o'tganlar.
 * Botni o'z hisobiga bog'lagan odam (tg_links) ikki marta sanalmaydi.
 * Bir daqiqada bir yangilanadi. Baza o'qilmasa: null.
 */
export async function totalUsersCached(): Promise<number | null> {
  "use cache";
  cacheLife("minutes");
  const admin = telegramConfig()?.chatId;
  if (!getSupabaseServerConfig() || !admin) return null;
  // Egasining chati sanalmaydi, shuning uchun uning bog'lanishi ham ayrilmaydi.
  const notAdmin = `chat_id=neq.${encodeURIComponent(admin)}`;
  try {
    const [bot, registered, linked] = await Promise.all([
      supabaseCount("bot_users", notAdmin),
      supabaseCount("profiles"),
      supabaseCount("tg_links", notAdmin),
    ]);
    return bot + registered - linked;
  } catch (err) {
    console.warn("[user-count]", err);
    return null;
  }
}
