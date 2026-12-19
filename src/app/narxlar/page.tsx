import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";
import { INSTALL_HREF, IS_STORE_LIVE } from "@/lib/constants";
import { LIMITS, PRODUCTS, formatUzs } from "@/lib/billing/plans";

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
    q: "Paketlar yonib ketadimi?",
    a: "Yo‘q. Qo‘shimcha paket daqiqalari oy oxirida o‘chmaydi va Premium faol bo‘lgan paytda ishlatiladi. Avval oylik daqiqalar, keyin paket sarflanadi.",
  },
];

export default function PricingPage() {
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

      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="text-center">
          <p className="text-xs font-medium tracking-widest text-[#43B856] uppercase">
            Narxlar
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Bepul boshlang, tabiiy ovoz uchun Premium
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Har kuni bepul tinglang. Jonli insonga o‘xshash o‘zbek ovozi kerak
            bo‘lsa, Premium obunaga o‘ting.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {/* Bepul */}
          <section className="flex flex-col rounded-2xl border border-white/[0.08] bg-white/[0.03] p-7">
            <h2 className="font-display text-lg font-medium text-white">Bepul</h2>
            <p className="mt-4 font-display text-4xl font-semibold text-white">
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
              className="mt-8 inline-flex h-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-sm font-semibold text-white transition-colors hover:bg-white/[0.09]"
            >
              Brauzerga qo‘shish
            </a>
          </section>

          {/* Premium */}
          <section className="relative flex flex-col rounded-2xl border border-[#309B42]/60 bg-[#309B42]/[0.07] p-7 shadow-[0_0_40px_rgba(48,155,66,0.18)]">
            <span className="absolute -top-3 right-6 rounded-full bg-[#309B42] px-3 py-1 text-[11px] font-semibold text-white">
              Tabiiy ovoz
            </span>
            <h2 className="font-display text-lg font-medium text-white">Premium</h2>
            <p className="mt-4 font-display text-4xl font-semibold text-white">
              {formatUzs(month.priceUzs)}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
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
            <a
              href={INSTALL_HREF}
              target={IS_STORE_LIVE ? "_blank" : undefined}
              rel={IS_STORE_LIVE ? "noopener noreferrer" : undefined}
              className="mt-8 inline-flex h-11 items-center justify-center rounded-full bg-[#309B42] text-sm font-semibold text-white transition-colors hover:bg-[#43B856]"
            >
              Kengaytmada sotib olish (Payme / Click)
            </a>
            <p className="mt-3 text-center text-xs text-zinc-500">
              Kengaytma oynasida Google orqali kiring va “Premium”
              tugmasini bosing: obuna shu hisobga bog‘lanadi.
            </p>
          </section>
        </div>

        <section className="mt-12 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-7">
          <h2 className="font-display text-lg font-medium text-white">
            Qo‘shimcha daqiqa paketlari
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Faqat Premium obunachilar uchun. Paket daqiqalari yonib ketmaydi.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {packs.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#121215] px-5 py-4"
              >
                <span className="text-sm text-zinc-200">
                  {min(p.extraNaturalSeconds)} daqiqa tabiiy ovoz
                </span>
                <span className="font-display text-base font-semibold text-white">
                  {formatUzs(p.priceUzs)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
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
    </div>
  );
}
