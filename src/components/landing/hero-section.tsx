"use client";

import { motion } from "framer-motion";
import { ArrowDown, ArrowUpRight, Check, Monitor } from "lucide-react";
import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";
import { YoutubeDemo } from "@/components/landing/youtube-demo";
import { MobileDemo } from "@/components/landing/mobile-demo";
import { SendToDesktopButton } from "@/components/landing/send-to-desktop";

const EASE = [0.16, 1, 0.3, 1] as const;

const TRUST = ["Bepul: kuniga 30 daqiqa", "Ro‘yxatdan o‘tmasdan", "Chrome, Edge, Brave"];

export function HeroSection() {
  return (
    <section className="obsidian-spotlight relative overflow-hidden pt-8 pb-10 md:pt-28 md:pb-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl md:text-center">
          {/* Telefonda: bu kompyuter uchun ekanini darhol aytamiz */}
          <span className="inline-flex h-[30px] items-center gap-2 rounded-full border border-[#309B42]/40 bg-[#309B42]/10 px-3 text-xs font-semibold text-[#7BE08C] md:hidden">
            <Monitor className="size-3.5" />
            Kompyuter brauzeri uchun kengaytma
          </span>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE }}
            className="mt-4 bg-gradient-to-b from-white via-white to-zinc-400 bg-clip-text font-display text-[31px] leading-[1.15] font-semibold tracking-[-0.02em] text-transparent md:mt-0 md:text-5xl md:leading-[1.12] md:tracking-[-0.03em] lg:text-6xl"
          >
            Xorijiy videolarni o‘zbek tilida tinglang
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            className="mt-3.5 max-w-xl text-[15px] leading-relaxed text-zinc-400 md:mx-auto md:text-lg md:mt-6"
          >
            <span className="md:hidden">
              YouTube’dagi darslar va ma’ruzalarni real vaqtda tabiiy o‘zbek
              ovozida dublyaj qiladi.
            </span>
            <span className="hidden md:inline">
              YouTube’dagi dasturlash darslari, universitet ma’ruzalari va texnik
              videolarni real vaqtda tabiiy o‘zbek ovozida dublyaj qiluvchi
              yengil brauzer kengaytmasi.
            </span>
          </motion.p>

          {/* Kompyuter: kengaytmani o'rnatish */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: EASE }}
            className="mt-10 hidden items-center justify-center gap-3.5 md:flex"
          >
            <motion.a
              href={INSTALL_HREF}
              target={IS_STORE_LIVE ? "_blank" : undefined}
              rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#309B42] px-7 text-sm font-semibold text-white shadow-[0_0_40px_rgba(48,155,66,0.36)] transition-colors hover:bg-[#278537]"
            >
              Ovozchini brauzerga qo‘shish — bepul
              <ArrowUpRight className="size-4" />
            </motion.a>

            <motion.a
              href="#qanday-ishlaydi"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 text-sm font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
            >
              Qanday ishlaydi
              <ArrowDown className="size-3.5" />
            </motion.a>
          </motion.div>
        </div>

        {/* Telefon: soddalashtirilgan demo + havolani kompyuterga yuborish */}
        <div className="md:hidden">
          <div className="mt-6">
            <MobileDemo />
          </div>
          <SendToDesktopButton className="mt-6 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#309B42] text-[15px] font-bold text-white shadow-[0_0_32px_rgba(48,155,66,0.35)] active:bg-[#278537]">
            <Monitor className="size-[18px]" />
            Kompyuterga havola yuborish
          </SendToDesktopButton>
          <a
            href="#qanday-ishlaydi"
            className="mt-2.5 flex h-12 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-sm font-semibold text-zinc-200"
          >
            Qanday ishlaydi
          </a>
          <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-zinc-400">
            {TRUST.map((t) => (
              <li key={t} className="inline-flex items-center gap-1">
                <Check className="size-3 text-[#43B856]" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        {/* Kompyuter: YouTube pleyerida jonli demo */}
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.24, ease: EASE }}
          className="mx-auto mt-16 hidden max-w-5xl md:block"
        >
          <YoutubeDemo />
        </motion.div>
      </div>
    </section>
  );
}
