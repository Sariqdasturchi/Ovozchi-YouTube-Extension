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
      "Ha. Bepul tarifda Edge ovozi bilan kuniga 30 daqiqa tinglash mumkin, ro‘yxatdan o‘tish shart emas. Tabiiy VoiceLab ovozi Premium obunada: oyiga 59 000 so‘m, 60 daqiqa. Batafsil: ovozchi.uz/narxlar.",
  },
  {
    id: "videos",
    question: "Qaysi videolarda eng yuqori sifatda ishlaydi?",
    answer:
      "Bitta spiker gapiradigan dasturlash darsliklari, universitet ma’ruzalari, texnik sharhlar va ta’limiy videolarda eng aniq va tabiiy natija beradi.",
  },
  {
    id: "browsers",
    question: "Qaysi brauzerlarni qo‘llab-quvvatlaydi?",
    answer:
      "Google Chrome, Microsoft Edge, Brave, Arc va Opera kabi Chromium asosidagi barcha kompyuter brauzerlarida ishlaydi.",
  },
  {
    id: "speed",
    question: "1.5x yoki 2x tezlikda ko‘rsam, ovoz ortda qolib ketmaydimi?",
    answer:
      "Yo‘q. Ovozchi Web Audio API orqali dublyaj tezligini YouTube pleyerining joriy tezligiga avtomatik moslab boradi.",
  },
  {
    id: "mobile",
    question: "Mobil telefonda ham ishlatish mumkinmi?",
    answer:
      "Hozircha kengaytma faqat kompyuter brauzerlari uchun. Ikkinchi bosqichda telefonlar uchun Telegram bot va Telegram Mini App chiqariladi.",
  },
  {
    id: "privacy",
    question: "Shaxsiy ma’lumotlarim xavfsizmi?",
    answer:
      "Albatta. Kengaytma faqat siz Ovozchi tugmasini bosganingizda ishlaydi va serverga faqat dublyaj uchun zarur ma’lumotlarni yuboradi: video ID raqami, sarlavhasi, joriy vaqt hamda subtitr matni yoki qisqa audio parcha. Brauzer tarixi va akkaunt ma’lumotlaringiz yig‘ilmaydi.",
  },
];

const MOBILE_ORDER = ["mobile", "free", "browsers", "privacy"];
const MOBILE_QUESTIONS: Record<string, string> = {
  mobile: "Telefonda ishlaydimi?",
  free: "Foydalanish bepulmi?",
  browsers: "Qaysi brauzerlarda ishlaydi?",
  privacy: "Ma’lumotlarim xavfsizmi?",
};
const MOBILE_FAQS = MOBILE_ORDER.map((id) => FAQS.find((f) => f.id === id)!).map(
  (f) => ({
    ...f,
    question: MOBILE_QUESTIONS[f.id] ?? f.question,
    answer:
      f.id === "mobile"
        ? "Hozircha yo‘q: kengaytma kompyuter brauzerlari uchun. Havolani kompyuteringizga yuborib, o‘sha yerda o‘rnating. Telefonlar uchun Telegram Mini App tayyorlanmoqda."
        : f.answer,
  }),
);

export function FaqSection() {
  return (
    <section
      id="faq"
      className="scroll-mt-16 border-t border-white/[0.06] py-10 md:scroll-mt-20 md:py-32"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <p className="hidden text-xs font-medium tracking-widest text-[#43B856] uppercase md:block">
                Savollar
              </p>
              <h2 className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text font-display text-[22px] font-semibold tracking-[-0.02em] text-transparent md:mt-3 md:text-3xl">
                <span className="md:hidden">Savollar</span>
                <span className="hidden md:inline">Ko‘p beriladigan savollar</span>
              </h2>
              <p className="mt-4 hidden text-sm leading-relaxed text-zinc-400 md:block">
                Ovozchi qanday ishlashi, brauzerlarga mosligi va maxfiylik haqidagi
                eng muhim javoblar.
              </p>
            </div>
          </div>

          {/* Telefon: eng kerakli savollar, «Telefonda?» birinchi */}
          <div className="border-t border-white/[0.08] md:hidden">
            <Accordion defaultValue={["mobile"]}>
              {MOBILE_FAQS.map((item) => (
                <AccordionItem
                  key={item.id}
                  value={item.id}
                  className="border-b border-white/[0.08]"
                >
                  <AccordionTrigger className="min-h-14 items-center py-3.5 text-left font-sans text-[15px] font-semibold text-zinc-100 hover:no-underline">
                    {item.question}
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 text-sm leading-relaxed text-zinc-400">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          <div className="hidden md:block lg:col-span-8">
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
