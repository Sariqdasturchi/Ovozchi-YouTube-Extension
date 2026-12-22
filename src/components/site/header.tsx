import Link from "next/link";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";
import { SendToDesktopSheet } from "@/components/landing/send-to-desktop";
import { MobileMenu } from "@/components/site/mobile-menu";
import { NAV_LINKS } from "@/components/site/nav-links";
import { BUTTON_PRIMARY, WRAP } from "@/components/site/styles";
import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";

export function SiteHeader() {
  return (
    <>
      <header
        className={`${WRAP} relative flex items-center justify-between gap-6 py-2.5 max-md:pr-3 md:py-[18px]`}
      >
        <Link href="/" className="inline-flex min-h-11 items-center gap-2.5">
          <OvozchiLogo size={36} />
          <span className="font-display text-lg font-semibold tracking-[-0.02em]">
            Ovozchi
          </span>
        </Link>

        <nav aria-label="Asosiy" className="hidden gap-5 whitespace-nowrap md:flex lg:gap-8">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center text-base text-body hover:text-leaf"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <a
          href={INSTALL_HREF}
          target={IS_STORE_LIVE ? "_blank" : undefined}
          rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
          className={`${BUTTON_PRIMARY} min-h-[46px]! px-5! text-base! whitespace-nowrap max-md:hidden`}
        >
          Chrome’ga qöşiş
        </a>

        <div className="flex items-center md:hidden">
          <Link
            href="/narxlar"
            className="inline-flex min-h-11 items-center px-3 text-base text-body"
          >
            Narxlar
          </Link>
          <MobileMenu />
        </div>
      </header>
      <SendToDesktopSheet />
    </>
  );
}
