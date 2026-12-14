"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { CHROME_WEB_STORE_URL, IS_STORE_LIVE } from "@/lib/constants";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";

const NAV_LINKS = [
  { href: "#imkoniyatlar", label: "Imkoniyatlar" },
  { href: "#qanday-ishlaydi", label: "Qanday ishlaydi" },
  { href: "#yuklab-olish", label: "O'rnatish" },
  { href: "#faq", label: "Savollar" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const ctaHref = IS_STORE_LIVE ? CHROME_WEB_STORE_URL : "#yuklab-olish";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.07] bg-[#09090B]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a href="#" className="group flex items-center gap-2.5">
          <OvozchiLogo
            size={32}
            animated
            className="transition-transform duration-200 group-hover:scale-105"
          />
          <span className="font-display text-base font-semibold tracking-tight text-white">
            Ovozchi
          </span>
        </a>

        <nav className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-zinc-400 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:block">
          <motion.a
            href={ctaHref}
            target={IS_STORE_LIVE ? "_blank" : undefined}
            rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#309B42] px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(48,155,66,0.34)] transition-colors hover:bg-[#278537]"
          >
            Chrome&apos;ga qo&apos;shish
            <ArrowUpRight className="size-3.5" />
          </motion.a>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Menyu"
          className="inline-flex size-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white md:hidden"
        >
          {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-white/[0.07] bg-[#09090B]/95 backdrop-blur-xl md:hidden"
          >
            <div className="flex flex-col gap-1 px-4 py-4">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                >
                  {link.label}
                </a>
              ))}
              <a
                href={ctaHref}
                target={IS_STORE_LIVE ? "_blank" : undefined}
                rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
                onClick={() => setMobileOpen(false)}
                className="mt-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#309B42] text-xs font-semibold text-white hover:bg-[#278537]"
              >
                Chrome&apos;ga qo&apos;shish
                <ArrowUpRight className="size-3.5" />
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
