import type { Metadata } from "next";
import { buyLink } from "@/components/pricing/buy-link";
import { Plans } from "@/components/pricing/plans";
import { Faq, type FaqItem } from "@/components/site/faq";
import { SiteShell } from "@/components/site/shell";
import { Steps } from "@/components/site/steps";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_SOFT, H2, WRAP } from "@/components/site/styles";
import { LIMITS, PRODUCTS, formatUzs } from "@/lib/billing/plans";
import { REFUND_RULE } from "@/lib/billing/refund";

export const metadata: Metadata = {
  title: "Narxlar",
  description:
    "Ovozchi tariflari: har kuni 30 daqiqa bepul, Premium obunada oyiga 60 daqiqa tabiiy özbek ovozi va qöşimça daqiqa paketlari.",
  alternates: { canonical: "/narxlar" },
};

const minutes = (seconds: number) => Math.round(seconds / 60);

const COMPARISON = [
  {
    label: "Kunlik vaqt",
    free: `${minutes(LIMITS.freeDailySeconds)} daqiqa`,
    premium: `${minutes(LIMITS.premiumDailyEdgeSeconds)} daqiqagaça`,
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
    q: "Paket daqiqalari kuyib ketadimi?",
    a: "Yöq, ularning muddati yöq. Premium faol paytda işlatiladi.",
  },
  {
    q: "Pulni qaytarib oliş mumkinmi?",
    a: REFUND_RULE,
    link: { href: "/oferta#qaytarish", label: "Töliq qoida" },
  },
];

const SECTION = `${WRAP} pt-16 md:pt-[clamp(64px,8vw,104px)]`;
const CELL = "border-t border-line py-[18px] pr-4 text-left align-top";
const PACK_BUTTON = `${BUTTON_SOFT} min-h-12! max-sm:w-full`;

export default function PricingPage() {
  const buy = buyLink();
  const packs = [PRODUCTS.pack_30, PRODUCTS.pack_100];

  return (
    <SiteShell>
      <div className={`${WRAP} pt-5 md:pt-[clamp(28px,4vw,56px)]`}>
        <h1 className="text-[clamp(36px,10.4vw,54px)] leading-[1.02] font-bold tracking-[-0.05em] md:text-[clamp(48px,5.4vw,76px)]">
          Har kuni bepul.
          <br />
          Tabiiy ovoz Premiumda.
        </h1>
        <p className="mt-[18px] mb-8 max-w-[56ch] text-[17px] text-body md:mb-10 md:text-[19px]">
          Avval bepul tinglab köring. Jonliroq ovoz kerak bölsa, Premiumga
          ötasiz.
        </p>
        <h2 className="sr-only">Tariflar</h2>
        <Plans />
      </div>

      <section className={SECTION}>
        <h2 className={`${H2} mb-6 md:mb-8`}>Tariflar farqi</h2>
        <table className="w-full border-collapse text-[15px] md:text-lg">
          <thead>
            <tr>
              {["Imkoniyat", "Bepul", "Premium"].map((name, i) => (
                <th
                  key={name}
                  scope="col"
                  className={`pr-4 pb-4 text-left ${["font-medium text-soft", "font-semibold", "font-semibold text-leaf"][i]}`}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARISON.map((row) => (
              <tr key={row.label}>
                <th scope="row" className={`${CELL} font-medium`}>
                  {row.label}
                </th>
                <td className={`${CELL} text-body`}>{row.free}</td>
                <td className={`${CELL} font-semibold`}>{row.premium}</td>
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
        <div className="grid gap-4 md:gap-5 lg:grid-cols-2">
          {packs.map((pack) => (
            <div
              key={pack.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white px-6 py-6 md:px-7"
            >
              <div>
                <h3 className="text-[30px] leading-[1.1] font-bold tracking-[-0.03em] whitespace-nowrap">
                  {minutes(pack.extraNaturalSeconds)} daqiqa
                </h3>
                <p className="mt-1.5 text-body">{formatUzs(pack.priceUzs)}</p>
              </div>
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

      <section className={SECTION}>
        <h2 className={`${H2} mb-7 md:mb-9`}>Tölov qanday ötadi</h2>
        <Steps items={PAYMENT_STEPS} />
      </section>

      <Faq items={FAQ} />
    </SiteShell>
  );
}
