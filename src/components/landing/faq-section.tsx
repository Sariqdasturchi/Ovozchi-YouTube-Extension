"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const FAQS = [
  {
    id: "free",
    question: "Ovozchi kengaytmasidan foydalanish bepulmi?",
    answer:
      "Ha, hozirgi Beta bosqichida Ovozchi to'liq bepul. Kelajakda yanada tabiiy Pro ovozlar va uzun videolar uchun qo'shimcha tariflar ham taqdim etiladi.",
  },
  {
    id: "videos",
    question: "Qaysi videolarda eng yuqori sifatda ishlaydi?",
    answer:
      "Bir spikerli dasturlash darsliklari, universitet ma'ruzalari, texnik sharhlar va ta'limiy videolarda eng aniq va tabiiy natijani beradi.",
  },
  {
    id: "browsers",
    question: "Qaysi brauzerlarni qo'llab-quvvatlaydi?",
    answer:
      "Google Chrome, Microsoft Edge, Brave, Arc va Opera kabi barcha Chromium asosidagi kompyuter brauzerlarida ishlaydi.",
  },
  {
    id: "speed",
    question: "1.5x yoki 2x tezlikda ko'rsam ovoz ortda qolmaydimi?",
    answer:
      "Yo'q. Ovozchi Web Audio API orqali dublyaj tezligini YouTube pleyerining joriy tezligiga avtomatik sinxronlashtirib boradi.",
  },
  {
    id: "mobile",
    question: "Mobil telefonda ham ishlatish mumkinmi?",
    answer:
      "Hozircha kompyuter brauzerlari uchun kengaytma ustida ishlamoqdamiz. Ikkinchi bosqichda telefonlar uchun Telegram Bot va Telegram Mini App chiqariladi.",
  },
  {
    id: "privacy",
    question: "Shaxsiy ma'lumotlarim xavfsizmi?",
    answer:
      "Albatta. Kengaytma faqat siz dublyaj tugmasini bosgan YouTube videosining ID raqamini serverga yuboradi. Brauzer tarixi yoki shaxsiy akkaunt ma'lumotlari yig'ilmaydi.",
  },
];

export function FaqSection() {
  return (
    <section
      id="faq"
      className="scroll-mt-20 border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <p className="text-xs font-medium tracking-widest text-[#43B856] uppercase">
                Savollar
              </p>
              <h2 className="mt-3 bg-gradient-to-b from-white to-zinc-400 bg-clip-text font-display text-2xl font-semibold tracking-[-0.02em] text-transparent sm:text-3xl">
                Ko&apos;p beriladigan savollar
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-zinc-400">
                Ovozchi qanday ishlashi, brauzer mosligi va maxfiylik haqidagi
                eng muhim javoblar.
              </p>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="border-t border-white/[0.08]">
              <Accordion defaultValue={["free"]}>
                {FAQS.map((item) => (
                  <AccordionItem
                    key={item.id}
                    value={item.id}
                    className="border-b border-white/[0.08]"
                  >
                    <AccordionTrigger className="py-5 text-left text-base font-medium text-zinc-100 hover:text-white hover:no-underline">
                      {item.question}
                    </AccordionTrigger>
                    <AccordionContent className="pb-5 text-sm leading-relaxed text-zinc-400">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
