"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  Volume2,
  VolumeX,
} from "lucide-react";
import { CHROME_WEB_STORE_URL, IS_STORE_LIVE } from "@/lib/constants";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";

const SPEEDS = ["1x", "1.25x", "1.5x", "2x"] as const;

const WAVE_HEIGHTS = [
  0.28, 0.55, 0.82, 0.48, 0.95, 0.64, 0.36, 0.88, 0.72, 0.42, 0.92, 0.6, 0.34,
  0.78, 0.86, 0.5, 0.68, 0.4, 0.74, 0.32,
];

export function HeroSection() {
  const [dubbingOn, setDubbingOn] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>("1.25x");
  const ctaHref = IS_STORE_LIVE ? CHROME_WEB_STORE_URL : "#yuklab-olish";

  const waveDuration =
    speed === "1x" ? 1.25 : speed === "1.25x" ? 0.95 : speed === "1.5x" ? 0.75 : 0.55;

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
            Xorijiy videolarni o&apos;zbek tilida tinglang
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg"
          >
            YouTube dagi dasturlash darslari, universitet ma&apos;ruzalari va
            texnik videolarni real vaqtda, tabiiy o&apos;zbek ovozida dublyaj
            qiluvchi yengil brauzer kengaytmasi.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mt-10 flex flex-col items-center justify-center gap-3.5 sm:flex-row"
          >
            <motion.a
              href={ctaHref}
              target={IS_STORE_LIVE ? "_blank" : undefined}
              rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#309B42] px-7 text-sm font-semibold text-white shadow-[0_0_40px_rgba(48,155,66,0.36)] transition-colors hover:bg-[#278537] sm:w-auto"
            >
              Chrome&apos;ga qo&apos;shish — Bepul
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

        {/* Interactive YouTube Stage + Floating Ovozchi Audio Bar */}
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mt-16 max-w-5xl"
        >
          <div className="glass-panel relative overflow-hidden rounded-2xl border border-white/[0.1] p-2 shadow-[0_32px_100px_-20px_rgba(0,0,0,0.95)] sm:p-3">
            <div className="relative overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D0D10]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[32rem] -translate-x-1/2 rounded-full bg-[#309B42]/[0.14] blur-3xl"
              />

              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 sm:px-6">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-white/15" />
                  <span className="size-2.5 rounded-full bg-white/15" />
                  <span className="size-2.5 rounded-full bg-white/15" />
                  <span className="ml-3 hidden text-xs text-zinc-500 sm:inline">
                    System Design &amp; Next.js Architecture — YouTube
                  </span>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  04:18 / 24:10
                </span>
              </div>

              <div className="relative px-5 py-10 sm:px-10 sm:py-14">
                <div className="mx-auto max-w-2xl text-center">
                  <div className="min-h-[96px]">
                    <AnimatePresence mode="wait">
                      {dubbingOn ? (
                        <motion.div
                          key="uz-sub"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.25 }}
                          className="space-y-3"
                        >
                          <p className="text-xs text-zinc-500 line-through">
                            &ldquo;Caching audio chunks at the edge keeps playback
                            perfectly synced.&rdquo;
                          </p>
                          <p className="font-display text-lg leading-snug font-medium tracking-tight text-white sm:text-2xl">
                            &ldquo;Audio bo&apos;laklarni edge keshda saqlash
                            dublyajni video bilan aniq sinxron ushlab
                            turadi.&rdquo;
                          </p>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="en-sub"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.25 }}
                          className="space-y-3"
                        >
                          <p className="text-xs text-zinc-500">
                            Original audio (100%)
                          </p>
                          <p className="font-display text-lg leading-snug font-medium tracking-tight text-zinc-300 sm:text-2xl">
                            &ldquo;Caching audio chunks at the edge keeps playback
                            perfectly synced.&rdquo;
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="mx-auto mt-8 flex h-12 max-w-md items-center justify-center gap-1.5">
                    {WAVE_HEIGHTS.map((peak, i) => (
                      <motion.span
                        key={i}
                        animate={
                          dubbingOn
                            ? {
                                height: [
                                  `${Math.max(16, Math.round(peak * 35))}%`,
                                  `${Math.round(peak * 100)}%`,
                                  `${Math.max(14, Math.round(peak * 42))}%`,
                                ],
                              }
                            : { height: "14%" }
                        }
                        transition={
                          dubbingOn
                            ? {
                                duration: waveDuration + (i % 4) * 0.14,
                                repeat: Infinity,
                                repeatType: "mirror",
                                ease: "easeInOut",
                              }
                            : { duration: 0.35 }
                        }
                        className={`w-1 rounded-full transition-colors duration-300 ${
                          dubbingOn
                            ? "bg-gradient-to-t from-[#1F6E2D] via-[#309B42] to-[#5AD26E]"
                            : "bg-zinc-800"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Floating Glassmorphic Ovozchi Extension Pill */}
                <div className="mx-auto mt-10 flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-3 backdrop-blur-xl sm:px-5">
                  <button
                    type="button"
                    onClick={() => setDubbingOn((prev) => !prev)}
                    className="flex items-center gap-3 text-left"
                  >
                    <OvozchiLogo
                      size={36}
                      animated={dubbingOn}
                      className={`transition-opacity ${
                        dubbingOn
                          ? "opacity-100 drop-shadow-[0_0_16px_rgba(48,155,66,0.45)]"
                          : "opacity-55"
                      }`}
                    />
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        Ovozchi Dublyaj
                        <span
                          className={`size-1.5 rounded-full ${
                            dubbingOn ? "bg-[#43B856]" : "bg-zinc-600"
                          }`}
                        />
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {dubbingOn
                          ? "Faol • O'chirish uchun bosing"
                          : "O'chiq • Yoqish uchun bosing"}
                      </div>
                    </div>
                  </button>

                  <div className="hidden items-center gap-2 text-xs text-zinc-400 sm:flex">
                    {dubbingOn ? (
                      <>
                        <VolumeX className="size-3.5 text-zinc-500" />
                        <span>Original 15%</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="size-3.5 text-white" />
                        <span>Original 100%</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center rounded-full border border-white/10 bg-black/40 p-1">
                    {SPEEDS.map((item) => {
                      const active = speed === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setSpeed(item)}
                          className="relative px-2.5 py-1 font-mono text-[11px] font-medium transition-colors"
                        >
                          {active && (
                            <motion.span
                              layoutId="obsidianSpeed"
                              transition={{
                                type: "spring",
                                stiffness: 420,
                                damping: 32,
                              }}
                              className="absolute inset-0 rounded-full bg-[#309B42]"
                            />
                          )}
                          <span
                            className={`relative z-10 ${
                              active
                                ? "text-white"
                                : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            {item}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="h-1 w-full bg-white/[0.06]">
                <div className="h-full w-1/3 bg-gradient-to-r from-[#1F6E2D] to-[#43B856]" />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
