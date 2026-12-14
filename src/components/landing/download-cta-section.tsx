"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Globe, Monitor, ShieldCheck, Smartphone } from "lucide-react";
import { CHROME_WEB_STORE_URL, IS_STORE_LIVE } from "@/lib/constants";

export function DownloadCtaSection() {
  const [notice, setNotice] = useState(false);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!IS_STORE_LIVE) {
      e.preventDefault();
      setNotice(true);
      setTimeout(() => setNotice(false), 4000);
    }
  };

  return (
    <section id="yuklab-olish" className="scroll-mt-20 py-20 sm:py-28">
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
              Bugunoq o&apos;zbek tilida tinglashni boshlang
            </h2>

            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-zinc-400 sm:text-base">
              Ovozchi kengaytmasini bir klikda brauzeringizga qo&apos;shing va
              xorijiy kurslarni ona tilingizda qulay o&apos;rganing.
            </p>

            <div className="mt-9 flex justify-center">
              <motion.a
                href={IS_STORE_LIVE ? CHROME_WEB_STORE_URL : "#yuklab-olish"}
                target={IS_STORE_LIVE ? "_blank" : undefined}
                rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
                onClick={handleClick}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#309B42] px-8 text-sm font-semibold text-white shadow-[0_0_40px_rgba(48,155,66,0.38)] transition-colors hover:bg-[#278537]"
              >
                Chrome&apos;ga qo&apos;shish — Bepul
                <ArrowUpRight className="size-4" />
              </motion.a>
            </div>

            {notice && (
              <p className="mt-3 text-xs text-zinc-400">
                Chrome Web Store havolasi{" "}
                <code className="font-mono text-zinc-200">
                  NEXT_PUBLIC_CHROME_STORE_URL
                </code>{" "}
                orqali ulanishi bilan 1 klikda o&apos;rnatish faollashadi.
              </p>
            )}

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
                Rasmiy Chrome Web Store
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Smartphone className="size-3.5 text-zinc-300" />
                Tez kunda: Telegram Mini App
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
