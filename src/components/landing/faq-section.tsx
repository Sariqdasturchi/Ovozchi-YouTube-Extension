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
    question: "Ovozchi kengaytmasidan foydalaniş bepulmi?",
    answer:
      "Ha. Bepul tarifda Edge ovozi bilan kuniga 30 daqiqa tinglaş mumkin, röyxatdan ötiş şart emas. Tabiiy VoiceLab ovozi Premium obunada: oyiga 59 000 söm, 60 daqiqa. Batafsil: ovozchi.uz/narxlar.",
  },
  {
    id: "videos",
    question: "Qaysi videolarda eng yuqori sifatda işlaydi?",
    answer:
      "Bitta spiker gapiradigan dasturlaş darsliklari, universitet ma’ruzalari, texnik şarhlar va ta’limiy videolarda eng aniq va tabiiy natija beradi.",
  },
  {
    id: "browsers",
    question: "Qaysi brauzerlarni qöllab-quvvatlaydi?",
    answer:
      "Google Chrome, Microsoft Edge, Brave, Arc va Opera kabi Chromium asosidagi barça kompyuter brauzerlarida işlaydi.",
  },
  {
    id: "speed",
    question: "1.5x yoki 2x tezlikda körsam, ovoz ortda qolib ketmaydimi?",
    answer:
      "Yöq. Ovozchi Web Audio API orqali dublyaj tezligini YouTube pleyerining joriy tezligiga avtomatik moslab boradi.",
  },
  {
    id: "mobile",
    question: "Mobil telefonda ham işlatiş mumkinmi?",
    answer:
      "Hozirça kengaytma faqat kompyuter brauzerlari uçun. Ikkinçi bosqiçda telefonlar uçun Telegram bot va Telegram Mini App çiqariladi.",
  },
  {
    id: "privacy",
    question: "Şaxsiy ma’lumotlarim xavfsizmi?",
    answer:
      "Albatta. Kengaytma faqat siz Ovozchi tugmasini bosganingizda işlaydi va serverga faqat dublyaj uçun zarur ma’lumotlarni yuboradi: video ID raqami, sarlavhasi, joriy vaqt hamda subtitr matni yoki qisqa audio parça. Brauzer tarixi va akkaunt ma’lumotlaringiz yiğilmaydi.",
  },
];

const MOBILE_ORDER = ["mobile", "free", "browsers", "privacy"];
const MOBILE_QUESTIONS: Record<string, string> = {
  mobile: "Telefonda işlaydimi?",
  free: "Foydalaniş bepulmi?",
  browsers: "Qaysi brauzerlarda işlaydi?",
  privacy: "Ma’lumotlarim xavfsizmi?",
};
const MOBILE_FAQS = MOBILE_ORDER.map((id) => FAQS.find((f) => f.id === id)!).map(
  (f) => ({
    ...f,
    question: MOBILE_QUESTIONS[f.id] ?? f.question,
    answer:
      f.id === "mobile"
        ? "Hozirça yöq: kengaytma kompyuter brauzerlari uçun. Havolani kompyuteringizga yuborib, öşa yerda örnating. Telefonlar uçun Telegram Mini App tayyorlanmoqda."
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
                <span className="hidden md:inline">Köp beriladigan savollar</span>
              </h2>
              <p className="mt-4 hidden text-sm leading-relaxed text-zinc-400 md:block">
                Ovozchi qanday işlaşi, brauzerlarga mosligi va maxfiylik haqidagi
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
