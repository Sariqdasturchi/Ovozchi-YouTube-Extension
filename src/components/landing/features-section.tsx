"use client";

import { motion } from "framer-motion";
import {
  AudioLines,
  BookOpenCheck,
  Gauge,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
} from "lucide-react";

const FEATURES = [
  {
    icon: AudioLines,
    title: "Real vaqtda tabiiy dublyaj",
    description:
      "Videoni yuklab olish yoki navbat kutish shart emas. Tugmani bosishingiz bilan o‘zbekcha ovoz darhol yangray boshlaydi.",
  },
  {
    icon: BookOpenCheck,
    title: "IT atamalari aniq saqlanadi",
    description:
      "API, React, Docker, backend kabi xalqaro atamalarni zo‘rma-zo‘raki tarjima qilmay, kontekstga mos va tushunarli talaffuzda o‘qiydi.",
  },
  {
    icon: SlidersHorizontal,
    title: "Asl ovozni aqlli pasaytirish",
    description:
      "Dublyaj paytida spikerning asl ovozi 15–20% gacha pasaytiriladi (audio ducking): jonli fon saqlanib qoladi, o‘zbekcha ovoz esa tiniq va aniq eshitiladi.",
  },
  {
    icon: Gauge,
    title: "Video tezligiga to‘liq mos",
    description:
      "Darsliklarni 1.25x, 1.5x yoki 2x tezlikda ko‘rasizmi? Ovozchi ovoz tezligini pleyerga bir zumda moslashtiradi.",
  },
  {
    icon: ShieldCheck,
    title: "Reklamada avtomatik pauza",
    description:
      "YouTube reklamasi chiqqanda dublyaj o‘z-o‘zidan to‘xtaydi va asosiy video qaytishi bilan aynan o‘sha soniyadan davom etadi.",
  },
  {
    icon: Zap,
    title: "Tezkor bulutli kesh",
    description:
      "Avval tarjima qilingan ommabop kurs va ma’ruzalar keshdan bir zumda yuklanadi — har safar qayta kutish shart emas.",
  },
];

export function FeaturesSection() {
  return (
    <section
      id="imkoniyatlar"
      className="scroll-mt-20 border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-medium tracking-widest text-[#43B856] uppercase">
            Imkoniyatlar
          </p>
          <h2 className="mt-3 bg-gradient-to-b from-white to-zinc-400 bg-clip-text font-display text-3xl font-semibold tracking-[-0.02em] text-transparent sm:text-4xl">
            Nima uchun Ovozchi?
          </h2>
          <p className="mt-4 text-base text-zinc-400">
            Oddiy tarjimon emas — YouTube’dagi uzun darsliklar va texnik
            kurslarni charchamasdan tinglash uchun yaratilgan aniq ovoz tizimi.
          </p>
        </div>

        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="glass-panel group rounded-2xl border border-white/[0.07] p-7 transition-all duration-300 hover:border-[#309B42]/45 hover:bg-[#309B42]/[0.04]"
              >
                <div className="flex size-10 items-center justify-center rounded-xl border border-[#309B42]/25 bg-[#309B42]/10 text-[#43B856] transition-colors group-hover:border-[#309B42]/55 group-hover:bg-[#309B42]/20 group-hover:text-[#5AD26E]">
                  <Icon className="size-4" />
                </div>
                <h3 className="mt-6 font-display text-base font-medium tracking-tight text-white">
                  {feature.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                  {feature.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
