import { INSTALL_HREF } from "@/lib/constants";

/** Xarid havolasi: to'lov boti (sozlangan bo'lsa), aks holda kengaytma. */
export function buyLink(): { href: string; viaBot: boolean } {
  const bot = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  if (bot && /^\w{4,64}$/.test(bot)) {
    return { href: `https://t.me/${bot}?start=buy`, viaBot: true };
  }
  return { href: INSTALL_HREF, viaBot: false };
}
