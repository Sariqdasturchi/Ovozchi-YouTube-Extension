import type { Metadata } from "next";
import { buyLink } from "@/components/pricing/buy-link";
import { Plans } from "@/components/pricing/plans";
import { Faq, type FaqItem } from "@/components/site/faq";
import { SiteShell } from "@/components/site/shell";
import { Steps } from "@/components/site/steps";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_SOFT, H1, H2, SECTION, WRAP } from "@/components/site/styles";
import { WhiteBlock } from "@/components/site/white-block";
import { LIMITS, PRODUCTS, formatUzs } from "@/lib/billing/plans";
import { REFUND_RULE } from "@/lib/billing/refund";

const minutes = (seconds: number) => Math.round(seconds / 60);

export const metadata: Metadata = {
  title: "Narxlar",
  description:
    `Ovozchi tariflari: har kuni ${minutes(LIMITS.freeDailySeconds)} daqiqa bepul, Premium obunada oyiga ${minutes(LIMITS.premiumMonthlyNaturalSeconds)} daqiqa tabiiy özbek ovozi va qöşimça daqiqa paketlari.`,
  alternates: { canonical: "/narxlar" },
};

const COMPARISON = [
  {
    label: "Dublyaj vaqti",
    free: `Kuniga ${minutes(LIMITS.freeDailySeconds)} daqiqa`,
    premium: LIMITS.premiumAfterCapDailySeconds
      ? `Oyiga ${minutes(LIMITS.premiumMonthlyTotalSeconds)} daqiqa, keyin kuniga ${minutes(LIMITS.premiumAfterCapDailySeconds)} daqiqa`
      : `Oyiga ${minutes(LIMITS.premiumMonthlyTotalSeconds)} daqiqa`,
  },
  { label: "Sardor va Madina ovozi", free: "Bor", premium: "Bor" },
  {
    label: "Tabiiy ovoz",
    free: "Yöq",
    premium: `Oyiga ${minutes(LIMITS.premiumMonthlyNaturalSeconds)} daqiqa`,
  },
  { label: "Qöşimça daqiqa oliş", free: "Yöq", premium: "Bor" },
  { label: "Google orqali kiriş", free: "Şart emas", premium: "Kerak" },
];

const PAYMENT_STEPS = [
  {
    title: "Kengaytmada kiring",
    text: "Google hisobingiz bilan. Obuna şu hisobga yoziladi.",
  },
  {
    title: "Botda tarif tanlang",
    text: "Telegram bot karta raqami va summani körsatadi.",
  },
  {
    title: "Çekni yuboring",
    text: "Tasdiqlangaç, Premium yoqiladi va bot xabar beradi.",
  },
];

const FAQ: FaqItem[] = [
  {
    q: "Daqiqa qanday hisoblanadi?",
    a: "Faqat ovozlaştirilgan gaplar vaqti hisoblanadi. Jim joylar va siz körmagan qismlar hisobga kirmaydi.",
  },
  {
    q: "Tabiiy daqiqalar tugasa nima böladi?",
    a: "Dublyaj töxtamaydi, Sardor yoki Madina ovoziga ötadi. Keyingi oyda daqiqalar yangilanadi.",
  },
  {
    q: `Oylik ${minutes(LIMITS.premiumMonthlyTotalSeconds)} daqiqa tugasa-çi?`,
    a: LIMITS.premiumAfterCapDailySeconds
      ? `Sardor yoki Madina ovozi kuniga ${minutes(LIMITS.premiumAfterCapDailySeconds)} daqiqadan davom etadi. Yangi oyda hammasi yangilanadi. Paket daqiqalari bu hisobga kirmaydi.`
      : "Dublyaj keyingi oygaça töxtaydi. Paket daqiqalari bu hisobga kirmaydi, ulardan foydalaniş mumkin.",
  },
  {
    q: "Paket daqiqalari kuyib ketadimi?",
    a: "Yöq, ularning muddati yöq. Premium faol paytda işlatiladi.",
  },
  {
    q: "Pulni qaytarib oliş mumkinmi?",
    a: REFUND_RULE,
    link: { href: "/oferta#qaytarish", label: "Töliq qoida" },
  },
];

const CELL = "border-t border-line py-[18px] pr-4 md:py-6 text-left align-top";
const PACK_BUTTON = `${BUTTON_SOFT} min-h-[52px]! text-[17px]!`;

export default function PricingPage() {
  const buy = buyLink();
  const packs = [PRODUCTS.pack_30, PRODUCTS.pack_100];

  return (
    <SiteShell>
      <div className={`${WRAP} pt-6 md:pt-[clamp(28px,4vw,56px)]`}>
        <h1 className={`${H1} mb-8 md:mb-[clamp(36px,4.2vw,60px)]`}>
          Har kuni bepul.{" "}
          <span className="block text-lime">Tabiiy ovoz Premiumda.</span>
        </h1>
        <h2 className="sr-only">Tariflar</h2>
        <Plans />
      </div>

      <section className={SECTION}>
        <h2 className={`${H2} mb-6 md:mb-8`}>Bepul va Premium farqi</h2>
        <table className="w-full border-collapse text-[15px] md:text-xl">
          <thead>
            <tr>
              {["Imkoniyat", "Bepul", "Premium"].map((name, i) => (
                <th
                  key={name}
                  scope="col"
                  className={`pr-4 pb-4 text-left ${["font-semibold text-soft", "font-extrabold", "font-extrabold text-lime"][i]}`}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARISON.map((row) => (
              <tr key={row.label}>
                <th scope="row" className={`${CELL} font-semibold`}>
                  {row.label}
                </th>
                <td className={`${CELL} text-body`}>{row.free}</td>
                <td className={`${CELL} font-extrabold`}>{row.premium}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={SECTION}>
        <h2 className={H2}>Qöşimça tabiiy ovoz</h2>
        <p className="mt-3.5 mb-7 max-w-[60ch] text-body">
          Premium obunaçilar uçun. Daqiqalarning muddati yöq.
        </p>
        <div className="border-b border-line">
          {packs.map((pack) => (
            <div
              key={pack.id}
              className="flex flex-wrap items-center justify-between gap-x-9 gap-y-4 border-t border-line py-7"
            >
              <h3 className="text-[32px] leading-[1.1] font-black tracking-[-0.03em] whitespace-nowrap max-sm:w-full md:text-[44px]">
                {minutes(pack.extraNaturalSeconds)} daqiqa
              </h3>
              <p className="text-xl sm:ml-auto md:text-2xl">
                {formatUzs(pack.priceUzs)}
              </p>
              {buy.viaBot ? (
                <a
                  href={buy.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={PACK_BUTTON}
                >
                  Sotib oliş
                </a>
              ) : (
                <InstallButton className={PACK_BUTTON}>
                  Kengaytmada oliş
                </InstallButton>
              )}
            </div>
          ))}
        </div>
      </section>

      <WhiteBlock>
        <h2 className={`${H2} mb-7 md:mb-12`}>Tölov qanday ötadi</h2>
        <Steps items={PAYMENT_STEPS} />
      </WhiteBlock>

      <Faq items={FAQ} />
    </SiteShell>
  );
}
