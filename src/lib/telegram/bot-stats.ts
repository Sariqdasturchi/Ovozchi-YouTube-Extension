import { supabaseRpc } from "@/lib/supabase/rest";

/** Bot foydalanuvchilari hisobi (supabase/bot-hisobi.sql). */

interface BotStats {
  users: number;
  imported: number;
  usersToday: number;
  links: number;
  linksToday: number;
  phone: number;
  computer: number;
  computerToday: number;
  clicks: number;
  clicksToday: number;
}

/**
 * Chatni hisobga qo'shadi va uning havola kalitini qaytaradi.
 * Hisob ishlamasa ham bot javob berishi kerak: xatoda null.
 */
export async function markSeen(chatId: number, wantsLink: boolean): Promise<string | null> {
  if (chatId <= 0) return null; // guruhlar sanalmaydi
  try {
    return await supabaseRpc<string>("ovozchi_bot_seen", { p_chat: chatId, p_link: wantsLink });
  } catch (err) {
    console.warn("[bot-stats] seen:", err);
    return null;
  }
}

export async function markOpened(token: string, onComputer: boolean): Promise<void> {
  try {
    await supabaseRpc("ovozchi_bot_open", { p_token: token, p_computer: onComputer });
  } catch (err) {
    console.warn("[bot-stats] open:", err);
  }
}

export async function countClick(): Promise<void> {
  try {
    await supabaseRpc("ovozchi_count", { p_name: "telegram-tugma" });
  } catch (err) {
    console.warn("[bot-stats] click:", err);
  }
}

export async function statsText(adminChatId: string): Promise<string> {
  let s: BotStats;
  try {
    s = await supabaseRpc<BotStats>("ovozchi_bot_stats", { p_admin: Number(adminChatId) });
  } catch (err) {
    console.error("[bot-stats] stats:", err);
    return "Hisobni öqib bölmadi. Supabase’da bot-hisobi.sql işga tuşirilganmi?";
  }
  const today = (n: number) => (n ? ` (bugun +${n})` : "");
  return (
    `👥 Botdagi foydalanuvçilar: ${s.users}${today(s.usersToday)}\n\n` +
    `Saytda tugmani bosgan: ${s.clicks}${today(s.clicksToday)}\n` +
    `Botdan havola olgan: ${s.links}${today(s.linksToday)}\n` +
    `Havolani telefonda oçgan: ${s.phone}\n` +
    `Havolani kompyuterda oçgan: ${s.computer}${today(s.computerToday)}\n\n` +
    "Özingizning çatingiz sanalmaydi." +
    (s.imported ? ` ${s.imported} kişi hisoblagiçdan oldin tölov uçun yozgan.` : "")
  );
}
