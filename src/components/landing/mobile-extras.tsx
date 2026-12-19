import Link from "next/link";
import { ArrowRight, Send } from "lucide-react";
import { formatUzs, PRODUCTS, LIMITS } from "@/lib/billing/plans";

/** Faqat telefonda: narxlarning qisqacha ko'rinishi. */
export function MobilePricingTeaser() {
  const month = PRODUCTS.premium_month;
  return (
    <section className="border-t border-white/[0.06] px-5 py-10 md:hidden">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-[#43B856] uppercase">
        Narxlar
      </p>
      <h2 className="mt-2 font-display text-[22px] leading-tight font-semibold text-white">
        Bepul boshlang
      </h2>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
          <p className="text-[13px] text-zinc-400">Bepul</p>
          <p className="mt-1.5 font-display text-xl font-semibold whitespace-nowrap text-white">
            0 so‘m
          </p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            Kuniga {Math.round(LIMITS.freeDailySeconds / 60)} daqiqa, Edge ovozi
          </p>
        </div>
        <div className="rounded-2xl border border-[#309B42]/60 bg-[#309B42]/[0.08] p-4">
          <p className="text-[13px] text-[#7BE08C]">Premium</p>
          <p className="mt-1.5 font-display text-xl font-semibold whitespace-nowrap text-white">
            {formatUzs(month.priceUzs).replace(/\s*so[‘']m$/, "")}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            so‘m/oy · {Math.round(LIMITS.premiumMonthlyNaturalSeconds / 60)} daqiqa tabiiy ovoz
          </p>
        </div>
      </div>
      <Link
        href="/narxlar"
        className="mt-3.5 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#5AD26E]"
      >
        Barcha tariflar
        <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

const CHANNEL_URL = process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL?.trim();

/** Faqat telefonda: Telegram Mini App haqida xabar. */
export function MobileTelegramSoon() {
  return (
    <section className="px-5 pt-2 pb-10 md:hidden">
      <div className="rounded-[20px] border border-white/10 bg-gradient-to-br from-[#2AABEE]/[0.14] to-[#111114] to-60% p-5">
        <p className="text-xs font-semibold text-[#7CC8F2]">Tez orada</p>
        <p className="mt-1.5 font-display text-lg leading-snug font-semibold text-white">
          Telefonda ham: Telegram Mini App
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-zinc-400">
          {CHANNEL_URL
            ? "Chiqqan kuni birinchilardan bo‘lib xabar oling."
            : "Hozircha Ovozchi kompyuter brauzerida ishlaydi. Telefon versiyasi ustida ishlayapmiz."}
        </p>
        {CHANNEL_URL && (
          <a
            href={CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex h-12 items-center justify-center gap-2 rounded-full bg-[#2AABEE] text-sm font-bold text-[#06131C]"
          >
            <Send className="size-[18px]" />
            Telegram’da xabardor bo‘lish
          </a>
        )}
      </div>
    </section>
  );
}
