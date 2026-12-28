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

/** 28.12.2026 11:05 (Toshkent). */
export function tashkentTime(iso: string): string {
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
