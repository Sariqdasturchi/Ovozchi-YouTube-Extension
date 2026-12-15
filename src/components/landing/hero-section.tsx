"use client";

import { motion } from "framer-motion";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";
import { YoutubeDemo } from "@/components/landing/youtube-demo";

export function HeroSection() {
  return (
    <section className="obsidian-spotlight relative overflow-hidden pt-20 pb-24 sm:pt-28 sm:pb-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="bg-gradient-to-b from-white via-white to-zinc-400 bg-clip-text font-display text-4xl leading-[1.12] font-semibold tracking-[-0.03em] text-transparent sm:text-5xl lg:text-6xl"
          >
            Xorijiy videolarni o‘zbek tilida tinglang
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg"
          >
            YouTube’dagi dasturlash darslari, universitet ma’ruzalari va texnik
            videolarni real vaqtda tabiiy o‘zbek ovozida dublyaj qiluvchi
            yengil brauzer kengaytmasi.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mt-10 flex flex-col items-center justify-center gap-3.5 sm:flex-row"
          >
            <motion.a
              href={INSTALL_HREF}
              target={IS_STORE_LIVE ? "_blank" : undefined}
              rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#309B42] px-7 text-sm font-semibold text-white shadow-[0_0_40px_rgba(48,155,66,0.36)] transition-colors hover:bg-[#278537] sm:w-auto"
            >
              Ovozchini brauzerga qo‘shish — bepul
              <ArrowUpRight className="size-4" />
            </motion.a>

            <motion.a
              href="#qanday-ishlaydi"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 text-sm font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white sm:w-auto"
            >
              Qanday ishlaydi
              <ArrowDown className="size-3.5" />
            </motion.a>
          </motion.div>
        </div>

        {/* YouTube pleyerida qanday ishlashini ko'rsatuvchi jonli demo */}
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mt-16 max-w-5xl"
        >
          <YoutubeDemo />
        </motion.div>
      </div>
    </section>
  );
}
