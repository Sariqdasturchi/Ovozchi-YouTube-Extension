import { tg } from "@/lib/telegram/admin-bot";

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Xaridorning bosiladigan ismi (HTML): bosilsa Telegram profili ochiladi. */
export async function profileLink(chatId: number): Promise<string> {
  const out = await tg<{ first_name?: string; last_name?: string; username?: string }>("getChat", {
    chat_id: chatId,
  });
  const chat = out.result;
  const name = [chat?.first_name, chat?.last_name].filter(Boolean).join(" ") || "Profil";
  const link = `<a href="tg://user?id=${chatId}">${escapeHtml(name)}</a>`;
  return chat?.username ? `${link} (@${chat.username})` : link;
}
