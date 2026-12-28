import Link from "next/link";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";
import { SendToDesktopSheet } from "@/components/landing/send-to-desktop";
import { MobileMenu } from "@/components/site/mobile-menu";
import { NAV_LINKS } from "@/components/site/nav-links";
import { BUTTON_WHITE, WRAP } from "@/components/site/styles";
import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";
import { START_COMPUTER, botLink } from "@/lib/telegram/bot-link";

export function SiteHeader() {
  return (
    <>
      <header
        className={`${WRAP} relative z-20 flex h-[76px] shrink-0 items-center justify-between gap-6 md:grid md:h-[92px] md:grid-cols-[1fr_auto_1fr]`}
      >
        <Link href="/" className="inline-flex min-h-11 items-center gap-3 justify-self-start">
          <OvozchiLogo size={38} />
          <span className="text-2xl leading-none font-black tracking-[-0.03em] md:text-[27px]">
            Ovozchi
          </span>
        </Link>

        <nav
          aria-label="Asosiy"
          className="hidden gap-6 whitespace-nowrap md:flex lg:gap-9"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center text-[17px] font-semibold hover:text-lime"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <a
          href={INSTALL_HREF}
          target={IS_STORE_LIVE ? "_blank" : undefined}
          rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
          className={`${BUTTON_WHITE} min-h-12! px-6! text-base! justify-self-end whitespace-nowrap max-md:hidden`}
        >
          Chrome’ga qöşiş
        </a>

        <MobileMenu />
      </header>
      <SendToDesktopSheet botHref={botLink(START_COMPUTER)} />
    </>
  );
}
