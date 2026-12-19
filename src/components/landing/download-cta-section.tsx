"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Clock,
  Globe,
  Monitor,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { CHROME_WEB_STORE_URL, IS_STORE_LIVE } from "@/lib/constants";

const BUTTON_CLASS =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#309B42] px-8 text-sm font-semibold text-white shadow-[0_0_40px_rgba(48,155,66,0.38)] transition-colors hover:bg-[#278537]";

export function DownloadCtaSection() {
  const [showNotice, setShowNotice] = useState(false);

  // Sarlavha/navbardagi tugma shu bo'limga olib kelganda ham xabarni ko'rsatamiz.
  useEffect(() => {
    if (IS_STORE_LIVE) return;
    const onHash = () => {
      if (window.location.hash === "#yuklab-olish") setShowNotice(true);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return (
    <section id="yuklab-olish" className="hidden scroll-mt-20 py-20 sm:py-28 md:block">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="glass-panel relative overflow-hidden rounded-3xl border border-white/[0.1] px-6 py-16 text-center sm:px-14 sm:py-24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[36rem] -translate-x-1/2 rounded-full bg-[#309B42]/[0.2] blur-3xl"
          />

          <div className="relative z-10 mx-auto max-w-2xl">
            <h2 className="bg-gradient-to-b from-white via-white to-zinc-400 bg-clip-text font-display text-3xl leading-tight font-semibold tracking-[-0.02em] text-transparent sm:text-4xl">
              Bugunoq o‘zbek tilida tinglashni boshlang
            </h2>

            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-zinc-400 sm:text-base">
              Ovozchini bir bosishda brauzeringizga qo‘shing va xorijiy
              kurslarni ona tilingizda qulay o‘rganing.
            </p>

            <div className="mt-9 flex justify-center">
              {IS_STORE_LIVE ? (
                <motion.a
                  href={CHROME_WEB_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={BUTTON_CLASS}
                >
                  Ovozchini brauzerga qo‘shish — bepul
                  <ArrowUpRight className="size-4" />
                </motion.a>
              ) : (
                <motion.button
                  type="button"
                  onClick={() => setShowNotice(true)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={BUTTON_CLASS}
                >
                  Ovozchini brauzerga qo‘shish — bepul
                  <ArrowUpRight className="size-4" />
                </motion.button>
              )}
            </div>

            <AnimatePresence>
              {!IS_STORE_LIVE && showNotice && (
                <motion.p
                  role="status"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mx-auto mt-5 flex max-w-md items-start justify-center gap-2 text-sm leading-relaxed text-zinc-300"
                >
                  <Clock className="mt-1 size-3.5 shrink-0 text-[#43B856]" />
                  <span>
                    Ovozchi hozir Chrome Web Store’da tekshiruvdan o‘tmoqda.
                    Tez orada shu tugma orqali uni bir bosishda qo‘shishingiz
                    mumkin bo‘ladi.
                  </span>
                </motion.p>
              )}
            </AnimatePresence>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Monitor className="size-3.5 text-zinc-300" />
                Google Chrome
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="size-3.5 text-zinc-300" />
                Edge, Brave, Arc
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-[#43B856]" />
                {IS_STORE_LIVE
                  ? "Rasmiy Chrome Web Store"
                  : "Chrome Web Store’da tekshiruvda"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Smartphone className="size-3.5 text-zinc-300" />
                Tez orada: Telegram Mini App
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
