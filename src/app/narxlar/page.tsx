import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";
import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";
import { LIMITS, PRODUCTS, formatUzs } from "@/lib/billing/plans";
import { PremiumPriceMobile } from "@/components/pricing/premium-price";
import {
  SendToDesktopButton,
  SendToDesktopSheet,
} from "@/components/landing/send-to-desktop";

export const metadata: Metadata = {
  title: "Narxlar",
  description:
    "Ovozchi tariflari: bepul Edge ovozi kuniga 30 daqiqa, Premium obunada tabiiy VoiceLab ovozi va qo‘shimcha daqiqa paketlari.",
  alternates: { canonical: "/narxlar" },
};

const min = (seconds: number) => Math.round(seconds / 60);

const FREE_FEATURES = [
  `Kuniga ${min(LIMITS.freeDailySeconds)} daqiqa dublyaj`,
  "Edge ovozi: Sardor yoki Madina",
  "Ro‘yxatdan o‘tish shart emas",
  "Limit har kuni 00:00 da (Toshkent) yangilanadi",
];

const PREMIUM_FEATURES = [
  `Oyiga ${min(LIMITS.premiumMonthlyNaturalSeconds)} daqiqa tabiiy VoiceLab ovozi`,
  `Tabiiy daqiqalar tugagach, Edge ovozi kuniga ${min(LIMITS.premiumDailyEdgeSeconds)} daqiqagacha`,
  "Google orqali kirish: istalgan kompyuterda ishlaydi",
  "Qo‘shimcha daqiqa paketlarini sotib olish imkoni",
];

const FAQ = [
  {
    q: "Daqiqa qanday hisoblanadi?",
    a: "Video vaqti bo‘yicha: ovozlantirilgan gaplarning davomiyligi hisoblanadi. Jim joylar va siz ko‘rmagan qismlar hisobga kirmaydi.",
  },
  {
    q: "Nega Premium uchun kirish kerak?",
    a: "To‘lov sizning hisobingizga bog‘lanadi. Shunda kengaytmani qayta o‘rnatsangiz yoki boshqa kompyuterda ochsangiz ham obunangiz saqlanadi.",
  },
  {
    q: "Tabiiy daqiqalar tugasa nima bo‘ladi?",
    a: "Dublyaj to‘xtamaydi: avtomatik Edge ovoziga o‘tadi. Keyingi oy boshida tabiiy daqiqalar yangilanadi yoki paket sotib olishingiz mumkin.",
  },
  {
    q: "Paket daqiqalari kuyib ketadimi?",
    a: "Yo‘q. Paket daqiqalarining muddati yo‘q: oy oxirida o‘chib ketmaydi va Premium faol bo‘lgan paytda ishlatiladi. Avval oylik daqiqalar, keyin paket daqiqalari sarflanadi.",
  },
];

/** Premium tugmasi: to'lov boti (sozlangan bo'lsa), aks holda kengaytmani o'rnatish. */
function premiumHref(): { href: string; viaBot: boolean } {
  const bot = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  if (bot && /^\w{4,64}$/.test(bot)) return { href: `https://t.me/${bot}?start=buy`, viaBot: true };
  return { href: INSTALL_HREF, viaBot: false };
}

export default function PricingPage() {
  const buy = premiumHref();
  const month = PRODUCTS.premium_month;
  const year = PRODUCTS.premium_year;
  const packs = [PRODUCTS.pack_30, PRODUCTS.pack_100];

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA]">
      <header className="border-b border-white/[0.07] bg-[#09090B]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <OvozchiLogo size={30} animated={false} />
            <span className="font-display text-base font-semibold tracking-tight text-white">
              Ovozchi
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            Bosh sahifa
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-6 md:py-20">
        <div className="text-center">
          <p className="text-xs font-medium tracking-widest text-[#43B856] uppercase">
            Narxlar
          </p>
          <h1 className="mt-3 font-display text-[26px] leading-tight font-semibold tracking-tight text-white md:text-4xl">
            Bepul boshlang, tabiiy ovoz uchun Premium
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Har kuni bepul tinglang. Jonli insonga o‘xshash o‘zbek ovozi kerak
            bo‘lsa, Premium obunaga o‘ting.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:mt-12 md:grid-cols-2 md:gap-5">
          {/* Bepul */}
          <section className="order-2 flex flex-col rounded-[20px] border border-white/[0.08] bg-white/[0.03] p-5 md:order-none md:rounded-2xl md:p-7">
            <h2 className="font-display text-lg font-medium text-white">Bepul</h2>
            <p className="mt-4 font-display text-[28px] font-semibold whitespace-nowrap text-white md:text-4xl">
              0 so‘m
            </p>
            <p className="mt-1 text-xs text-zinc-500">har doim</p>
            <ul className="mt-6 flex-1 space-y-3 text-sm text-zinc-300">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-[#43B856]" />
                  {f}
                </li>
              ))}
            </ul>
            <a
              href={INSTALL_HREF}
              target={IS_STORE_LIVE ? "_blank" : undefined}
              rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
              className="mt-8 hidden h-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-sm font-semibold text-white transition-colors hover:bg-white/[0.09] md:inline-flex"
            >
              Brauzerga qo‘shish
            </a>
            <SendToDesktopButton className="mt-6 inline-flex h-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-sm font-semibold text-white md:hidden">
              Kompyuterga havola yuborish
            </SendToDesktopButton>
          </section>

          {/* Premium */}
          <section className="relative order-1 flex flex-col rounded-[20px] border border-[#309B42]/60 bg-[#309B42]/[0.07] p-5 shadow-[0_0_40px_rgba(48,155,66,0.18)] md:order-none md:rounded-2xl md:p-7">
            <span className="absolute -top-3 right-6 rounded-full bg-[#309B42] px-3 py-1 text-[11px] font-semibold text-white">
              Tabiiy ovoz
            </span>
            <h2 className="font-display text-lg font-medium text-white">Premium</h2>
            <PremiumPriceMobile
              monthly={formatUzs(month.priceUzs)}
              yearly={formatUzs(year.priceUzs)}
              yearlyPerMonth={formatUzs(Math.round(year.priceUzs / 12 / 100) * 100)}
            />
            <p className="mt-4 hidden font-display text-4xl font-semibold text-white md:block">
              {formatUzs(month.priceUzs)}
            </p>
            <p className="mt-1 hidden text-xs text-zinc-400 md:block">
              oyiga · yoki {formatUzs(year.priceUzs)} yiliga (2 oy bepul)
            </p>
            <ul className="mt-6 flex-1 space-y-3 text-sm text-zinc-200">
              {PREMIUM_FEATURES.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-[#43B856]" />
                  {f}
                </li>
              ))}
            </ul>
            {!buy.viaBot && (
              <SendToDesktopButton className="mt-6 inline-flex h-[50px] items-center justify-center rounded-full bg-[#309B42] text-[15px] font-bold text-white md:hidden">
                Kompyuterda Premium olish
              </SendToDesktopButton>
            )}
            <a
              href={buy.href}
              target={buy.viaBot || IS_STORE_LIVE ? "_blank" : undefined}
              rel={buy.viaBot || IS_STORE_LIVE ? "noopener noreferrer" : undefined}
              className={`mt-6 h-[50px] items-center justify-center rounded-full bg-[#309B42] text-[15px] font-bold text-white transition-colors hover:bg-[#43B856] md:mt-8 md:inline-flex md:h-11 md:text-sm md:font-semibold ${buy.viaBot ? "inline-flex" : "hidden"}`}
            >
              {buy.viaBot ? "Telegram bot orqali sotib olish" : "Kengaytmada sotib olish"}
            </a>
            <p className="mt-3 text-center text-xs leading-relaxed text-[#8B8B93]">
              {buy.viaBot
                ? "Botda tarifni tanlang va Ovozchi kengaytmasida Google orqali kirgan Gmail manzilingizni yozing. To‘lov kartadan, chekni botga yuborasiz."
                : "Kengaytma oynasida Google orqali kiring va “Premium” tugmasini bosing. To‘lov Telegram bot orqali kartadan amalga oshiriladi."}
            </p>
          </section>
        </div>

        <section className="mt-8 rounded-[20px] border border-white/[0.08] bg-white/[0.02] p-5 md:mt-12 md:rounded-2xl md:p-7">
          <h2 className="font-display text-lg font-medium text-white">
            Qo‘shimcha daqiqa paketlari
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Faqat Premium obunachilar uchun. Paket daqiqalarining muddati yo‘q: oy oxirida kuyib ketmaydi.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {packs.map((p) => (
              <div
                key={p.id}
                className="flex min-h-[60px] items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121215] px-4 py-3 md:px-5 md:py-4"
              >
                <span className="text-sm text-zinc-200">
                  {min(p.extraNaturalSeconds)} daqiqa tabiiy ovoz
                </span>
                <span className="font-display text-[15px] font-semibold whitespace-nowrap text-white md:text-base">
                  {formatUzs(p.priceUzs)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10 md:mt-14">
          <h2 className="font-display text-xl font-medium text-white">
            Ko‘p beriladigan savollar
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {FAQ.map((item) => (
              <div key={item.q}>
                <h3 className="text-sm font-semibold text-white">{item.q}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SendToDesktopSheet />
    </div>
  );
}
