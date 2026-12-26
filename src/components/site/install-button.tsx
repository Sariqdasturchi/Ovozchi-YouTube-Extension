import Link from "next/link";
import { Download, Send } from "lucide-react";
import { SendToDesktopButton } from "@/components/landing/send-to-desktop";
import { TelegramLink } from "@/components/site/telegram-link";
import { APP_PAGE } from "@/lib/android-app";
import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";
import { START_COMPUTER, botLink } from "@/lib/telegram/bot-link";

/**
 * iPhone'da kengaytma o'rnatib bo'lmaydi: tugma Telegram botni ochadi,
 * bot havolani yuboradi va u kompyuterdagi Telegram'da ham ko'rinadi.
 * Bot sozlanmagan bo'lsa, havolani yuborish oynasi ochiladi.
 */
export function TelegramButton({ className }: { className: string }) {
  const href = botLink(START_COMPUTER);
  if (!href) {
    return (
      <SendToDesktopButton className={className}>
        Kompyuterga yuboriş
      </SendToDesktopButton>
    );
  }
  // Yangi oyna so'ralmaydi: Instagram ichki brauzerida shu ishonchliroq.
  return (
    <TelegramLink href={href} className={`${className} gap-3`}>
      <Send className="size-[22px] shrink-0" aria-hidden="true" />
      Telegram’imga yuboriş
    </TelegramLink>
  );
}

/** Telefondagi asosiy tugma: Android'da ilova sahifasi, iPhone'da Telegram bot. */
export function PhoneButton({ className }: { className: string }) {
  return (
    <>
      <Link href={APP_PAGE} className={`${className} gap-3 not-android:hidden`}>
        <Download className="size-[22px] shrink-0" aria-hidden="true" />
        Android ilovani oliş
      </Link>
      <TelegramButton className={`${className} android:hidden`} />
    </>
  );
}

/** Kompyuterda do'konni, telefonda PhoneButton'ni ko'rsatadi. */
export function InstallButton({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <a
        href={INSTALL_HREF}
        target={IS_STORE_LIVE ? "_blank" : undefined}
        rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
        className={`${className} max-md:hidden`}
      >
        {children}
      </a>
      <PhoneButton className={`${className} w-full md:hidden`} />
    </>
  );
}
