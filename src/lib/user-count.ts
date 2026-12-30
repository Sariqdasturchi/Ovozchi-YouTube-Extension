import { cacheLife } from "next/cache";
import { storeUsers } from "@/lib/chrome-store";
import { getSupabaseServerConfig, supabaseCount } from "@/lib/supabase/rest";
import { telegramConfig } from "@/lib/telegram/admin-bot";
import { appDownloads } from "@/lib/telegram/bot-stats";

export interface UserCounts {
  /** Botdagilar + ro'yxatdan o'tganlar. */
  total: number;
  /** Shu dasturda video tinglaganlar; supabase/qayerdan.sql ishga tushmagan bo'lsa: null. */
  bySource: { extension: number; app: number } | null;
  /** Kengaytmani o'rnatganlar, Chrome do'konidagi son; o'qilmasa: null. */
  installed: number | null;
  /** Ilova saytdan necha marta yuklab olingan (botdagi /stat bilan bir son); o'qilmasa: null. */
  downloads: number | null;
}

/**
 * Sayt uchun foydalanuvchilar soni. Botni o'z hisobiga bog'lagan odam
 * (tg_links) umumiy sonda ikki marta sanalmaydi.
 * Bir daqiqada bir yangilanadi. Baza o'qilmasa: null.
 */
export async function userCountsCached(): Promise<UserCounts | null> {
  "use cache";
  cacheLife("minutes");
  const admin = telegramConfig()?.chatId;
  if (!getSupabaseServerConfig() || !admin) return null;
  // Egasining chati sanalmaydi, shuning uchun uning bog'lanishi ham ayrilmaydi.
  const notAdmin = `chat_id=neq.${encodeURIComponent(admin)}`;
  try {
    const [bot, registered, linked, bySource, installed, downloads] = await Promise.all([
      supabaseCount("bot_users", notAdmin),
      supabaseCount("profiles"),
      supabaseCount("tg_links", notAdmin),
      countBySource(),
      storeUsers(),
      countDownloads(),
    ]);
    return { total: bot + registered - linked, bySource, installed, downloads };
  } catch (err) {
    console.warn("[user-count]", err);
    return null;
  }
}

async function countDownloads(): Promise<number | null> {
  try {
    return (await appDownloads()).total;
  } catch (err) {
    console.warn("[user-count] downloads:", err);
    return null;
  }
}

async function countBySource(): Promise<UserCounts["bySource"]> {
  try {
    const [extension, app] = await Promise.all([
      supabaseCount("user_sources", "source=eq.kengaytma"),
      supabaseCount("user_sources", "source=eq.ilova"),
    ]);
    return { extension, app };
  } catch (err) {
    console.warn("[user-count] by source:", err);
    return null;
  }
}
