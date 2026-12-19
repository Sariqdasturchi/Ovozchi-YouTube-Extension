"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";
import { openSendSheet } from "@/components/landing/send-to-desktop";

const NAV_LINKS = [
  { href: "#imkoniyatlar", label: "Imkoniyatlar" },
  { href: "#qanday-ishlaydi", label: "Qanday ishlaydi" },
  { href: "#yuklab-olish", label: "Qo‘shish" },
  { href: "/narxlar", label: "Narxlar" },
  { href: "#faq", label: "Savollar" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const ctaLabel = "Brauzerga qo‘shish";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.07] bg-[#09090B]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between pr-2 pl-4 sm:px-6 md:h-16 lg:px-8">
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
            href={INSTALL_HREF}
            target={IS_STORE_LIVE ? "_blank" : undefined}
            rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#309B42] px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(48,155,66,0.34)] transition-colors hover:bg-[#278537]"
          >
            {ctaLabel}
            <ArrowUpRight className="size-3.5" />
          </motion.a>
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <a
            href="/narxlar"
            className="inline-flex h-11 items-center px-3 text-sm text-zinc-300"
          >
            Narxlar
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Menyuni yopish" : "Menyuni ochish"}
            aria-expanded={mobileOpen}
            className="inline-flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white"
          >
            {mobileOpen ? <X className="size-[18px]" /> : <Menu className="size-[18px]" />}
          </button>
        </div>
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
            <div className="flex flex-col px-3 pt-3 pb-6">
              {NAV_LINKS.filter((l) => l.href !== "#yuklab-olish").map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-14 items-center justify-between rounded-xl px-3 font-display text-lg font-medium text-white hover:bg-white/[0.05]"
                >
                  {link.label}
                  <span className="text-zinc-500" aria-hidden="true">›</span>
                </a>
              ))}
              <p className="mt-4 text-center text-[13px] text-zinc-400">
                Kengaytma kompyuter brauzerida ishlaydi
              </p>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openSendSheet();
                }}
                className="mt-3 inline-flex h-[52px] items-center justify-center rounded-full bg-[#309B42] text-[15px] font-bold text-white hover:bg-[#278537]"
              >
                Kompyuterga havola yuborish
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
