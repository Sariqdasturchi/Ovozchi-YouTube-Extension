import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";
import { SendToDesktopButton } from "@/components/landing/send-to-desktop";

/**
 * Kompyuterda do'konni ochadi. Telefonda kengaytma o'rnatib bo'lmaydi,
 * shuning uchun u yerda havolani kompyuterga yuborish oynasi ochiladi.
 */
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
      <SendToDesktopButton className={`${className} w-full md:hidden`}>
        Kompyuterga yuboriş
      </SendToDesktopButton>
    </>
  );
}
