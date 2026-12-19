"use client";

import { motion } from "framer-motion";

const STEPS = [
  {
    number: "01",
    title: "Chrome’ga qo‘shing",
    mobileTitle: "Kompyuterda ovozchi.uz ni oching",
    mobileText: "Havolani shu yerdan o‘zingizga yuboring va Chrome’ga qo‘shing.",
    description:
      "Chrome Web Store sahifasida «Add to Chrome» («Chrome’ga qo‘shish») tugmasini bir marta bosing — kengaytma darhol brauzeringizga o‘rnatiladi.",
  },
  {
    number: "02",
    title: "YouTube videosini oching",
    mobileTitle: "YouTube videosini oching",
    mobileText: "Pleyerda Ovozchi tugmasi o‘zi paydo bo‘ladi.",
    description:
      "Istalgan xorijiy darslik, texnik kurs yoki ma’ruzani oching — pleyerda Ovozchi tugmasi avtomatik paydo bo‘ladi.",
  },
  {
    number: "03",
    title: "Bir bosishda tinglang",
    mobileTitle: "Ovozchi tugmasini bosing",
    mobileText: "Video o‘zbekcha ovoz bilan davom etadi.",
    description:
      "Ovozchi tugmasini yoqing va videoni real vaqtda, pleyer tezligiga mos o‘zbekcha ovoz bilan tomosha qiling.",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="qanday-ishlaydi"
      className="scroll-mt-16 border-t border-white/[0.06] py-10 md:scroll-mt-20 md:py-32"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl md:text-center">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#43B856] uppercase md:text-xs md:font-medium md:tracking-widest">
            Qanday ishlaydi
          </p>
          <h2 className="mt-2 bg-gradient-to-b from-white to-zinc-400 bg-clip-text font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-transparent md:mt-3 md:text-4xl">
            <span className="md:hidden">Kompyuterda 3 qadam</span>
            <span className="hidden md:inline">3 ta oddiy qadamda ishga tushadi</span>
          </h2>
          <p className="mt-4 hidden text-base text-zinc-400 md:block">
            Arxivni ochish, qo‘lda sozlash yoki texnik bilim talab etilmaydi.
          </p>
        </div>

        {/* Telefon: vertikal timeline */}
        <ol className="mt-6 md:hidden">
          {STEPS.map((step, idx) => (
            <li key={step.number} className="flex gap-3.5">
              <div className="flex flex-col items-center">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#309B42]/45 bg-[#309B42]/15 font-mono text-xs text-[#5AD26E]">
                  {idx + 1}
                </span>
                {idx < STEPS.length - 1 && (
                  <span className="min-h-[18px] w-px flex-1 bg-gradient-to-b from-[#309B42] to-transparent" />
                )}
              </div>
              <div className="pt-1.5 pb-5">
                <h3 className="font-sans text-[15px] font-semibold text-white">
                  {step.mobileTitle}
                </h3>
                <p className="mt-1 text-[13px] leading-normal text-zinc-400">
                  {step.mobileText}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="relative mt-16 hidden gap-8 md:grid md:grid-cols-3">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-5 right-12 left-12 hidden h-px bg-gradient-to-r from-transparent via-[#309B42]/40 to-transparent md:block"
          />

          {STEPS.map((step, idx) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.45, delay: idx * 0.08 }}
              className="glass-panel relative rounded-2xl border border-white/[0.07] p-7 transition-colors hover:border-[#309B42]/35"
            >
              <div className="relative z-10 flex size-10 items-center justify-center rounded-full border border-[#309B42]/40 bg-[#309B42]/15 font-mono text-xs font-semibold text-[#5AD26E] shadow-[0_0_20px_rgba(48,155,66,0.2)]">
                {step.number}
              </div>
              <h3 className="mt-6 font-display text-base font-medium text-white">
                {step.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                {step.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
