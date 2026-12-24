import { INSTALL_HREF } from "@/lib/constants";
import { botLink } from "@/lib/telegram/bot-link";

/** Xarid havolasi: to'lov boti (sozlangan bo'lsa), aks holda kengaytma. */
export function buyLink(): { href: string; viaBot: boolean } {
  const href = botLink("buy");
  return href
    ? { href, viaBot: true }
    : { href: INSTALL_HREF, viaBot: false };
}
