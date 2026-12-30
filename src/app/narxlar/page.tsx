import type { Metadata } from "next";
import { buyLink } from "@/components/pricing/buy-link";
import { Plans } from "@/components/pricing/plans";
import { Faq, type FaqItem } from "@/components/site/faq";
import { SiteShell } from "@/components/site/shell";
import { Steps } from "@/components/site/steps";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_SOFT, H1, H2, SECTION, WRAP } from "@/components/site/styles";
import { WhiteBlock } from "@/components/site/white-block";
import { getPlanCards } from "@/lib/billing/plan-cards";
import { LIMITS, NATURAL_BONUS, PRO, PRODUCTS, formatUzs } from "@/lib/billing/plans";
import { REFUND_RULE } from "@/lib/billing/refund";

const minutes = (seconds: number) => Math.round(seconds / 60);

export const metadata: Metadata = {
  title: "Narxlar",
  description:
    `Ovozchi tariflari: kuniga ${minutes(LIMITS.freeDailySeconds)}, oyiga ${minutes(LIMITS.freeMonthlySeconds)} daqiqa bepul, Premium obunada oyiga ${minutes(LIMITS.premiumMonthlyNaturalSeconds)} daqiqa tabiiy özbek ovozi va qöşimça daqiqa paketlari. Pro tez orada.`,
  alternates: { canonical: "/narxlar" },
};

const freeDaily = minutes(LIMITS.freeDailySeconds);
const freeMonthly = minutes(LIMITS.freeMonthlySeconds);
const natural = minutes(LIMITS.premiumMonthlyNaturalSeconds);
const total = minutes(LIMITS.premiumMonthlyTotalSeconds);

// Ustunlar: Bepul, Premium, Pro. Har bir daqiqa yonida muddati turadi.
const COMPARISON: { label: string; cells: [string, string, string] }[] = [
  {
    label: "Narxi",
    cells: [
      formatUzs(0),
      `Oyiga ${formatUzs(PRODUCTS.premium_month.priceUzs)}`,
      `Oyiga ${formatUzs(PRO.priceUzs)}`,
    ],
  },
  {
    label: "Tabiiy ovoz",
    cells: [
      "Yöq",
      `Oyiga ${natural} daqiqa`,
      `Oyiga ${minutes(PRO.monthlyNaturalSeconds)} daqiqa`,
    ],
  },
  {
    label: "Jami dublyaj",
    cells: [
      `Kuniga ${freeDaily}, oyiga ${freeMonthly} daqiqa`,
      `Oyiga ${total} daqiqa`,
      `Oyiga ${minutes(PRO.monthlyTotalSeconds)} daqiqa`,
    ],
  },
  { label: "Sardor va Madina ovozi", cells: ["Bor", "Bor", "Bor"] },
  {
    label: "Öz ovozingiz bilan dublyaj",
    cells: ["Yöq", "Yöq", "Tez orada"],
  },
  { label: "Google orqali kiriş", cells: ["Şart emas", "Kerak", "Kerak"] },
];

const COLUMNS = [
  { name: "Bepul", className: "" },
  { name: "Premium", className: "text-lime" },
  { name: "Pro", className: "" },
];

const PAYMENT_STEPS = [
  {
    title: "Kengaytmada kiring",
    text: "Google hisobingiz bilan. Obuna şu hisobga yoziladi.",
  },
  {
    title: "Botda tarif tanlang",
    text: "Oylik, yillik yoki qöşimça daqiqa. Bot karta raqami va summani körsatadi.",
  },
  {
    title: "Çekni yuboring",
    text: "Tasdiqlangaç, Premium yoqiladi va bot xabar beradi.",
  },
];

function faqItems(bonusOpen: boolean): FaqItem[] {
  const bonus = minutes(NATURAL_BONUS.monthlySeconds);
  return [
    {
      q: "Tabiiy ovoz kuniga beriladimi yoki oyiga?",
      a: `Oyiga. Premiumda bir oyga ${natural} daqiqa beriladi va u har oy yangilanadi. Masalan, obunani 5-yanvarda olsangiz, keyingi ${natural} daqiqa 5-fevralda qöşiladi.`,
    },
    {
      q: "Daqiqa qanday hisoblanadi?",
      a: "Faqat ovozlaştirilgan gaplar vaqti hisoblanadi. Jim joylar va siz körmagan qismlar hisobga kirmaydi.",
    },
    {
      q: "Videoni qayta körsam, daqiqa yana ketadimi?",
      a: "Yöq. Bir marta eşitgan gapingizni öşa ovozda qayta tinglasangiz, daqiqa sarflanmaydi. Ovozni almaştirsangiz yoki video subtitrsiz bölsa, daqiqa odatdagidek hisoblanadi.",
    },
    {
      q: "Bepul daqiqalar qanday yangilanadi?",
      a: `Kuniga ${freeDaily} daqiqa, bir oyda jami ${freeMonthly} daqiqa. Kunlik daqiqa har kuni yarim tunda, oylik daqiqa har oyning 1-kunida yangilanadi. Bir oyda ${freeMonthly} daqiqani işlatib bölsangiz, keyingi oygaça kutasiz yoki Premium olasiz.`,
    },
    {
      q: `Oylik ${natural} daqiqa tabiiy ovoz tugasa nima böladi?`,
      a: `Dublyaj töxtamaydi, Sardor yoki Madina ovoziga ötadi. Bu oylik jami ${total} daqiqa içida davom etadi. Yana tabiiy ovoz kerak bölsa, botda qöşimça ${minutes(PRODUCTS.pack_30.extraNaturalSeconds)} yoki ${minutes(PRODUCTS.pack_100.extraNaturalSeconds)} daqiqa sotib olasiz.`,
    },
    {
      q: `Oylik jami ${total} daqiqa tugasa-çi?`,
      a: `Dublyaj yangi oylik davr boşlanguniça töxtaydi, keyin yana ${total} daqiqa beriladi. Paket daqiqalari bu hisobga kirmaydi, ulardan tabiiy ovozda foydalaniş mumkin.`,
    },
    ...(bonusOpen
      ? [
          {
            q: `${bonus} daqiqalik bonus kimga beriladi?`,
            a: `Premiumni birinçi bölib olgan ${NATURAL_BONUS.buyers} kişiga. Ularga dastlabki ${NATURAL_BONUS.months} oy tabiiy ovoz oyiga ${natural} emas, ${bonus} daqiqadan beriladi. Tölov tasdiqlangaç, bonus özi qöşiladi. ${NATURAL_BONUS.months} oydan keyin yana oyiga ${natural} daqiqa böladi.`,
          },
        ]
      : []),
    {
      q: "Yillik obunada daqiqalar köproqmi?",
      a: `Yöq, daqiqalar har oy bir xil beriladi: ${natural} daqiqa tabiiy ovoz, jami ${total} daqiqa. Yillikning foydasi narxda: 12 oy uçun 10 oylik pul tölaysiz.`,
    },
    {
      q: "Pro qaçon oçiladi?",
      a: "Aniq sana hali yöq. Öz ovozingiz bilan dublyaj imkoniyati tayyor bölgaç, Pro sotuvga çiqadi. Hozirça uni sotib olib bölmaydi.",
    },
    {
      q: "Paket daqiqalari kuyib ketadimi?",
      a: "Yöq, ularning muddati yöq. Premium faol paytda işlatiladi.",
    },
    {
      q: "Obuna özi uzayib, pul yeçiladimi?",
      a: "Yöq. Muddat tugasa, hisob Bepul tarifga ötadi. Davom ettirmoqçi bölsangiz, botda qayta tölaysiz.",
    },
    {
      q: "Pulni qaytarib oliş mumkinmi?",
      a: REFUND_RULE,
      link: { href: "/oferta#qaytarish", label: "Töliq qoida" },
    },
  ];
}

const CELL = "text-left align-top md:border-t md:border-line md:py-6 md:pr-4";
const PACK_BUTTON = `${BUTTON_SOFT} md:justify-self-end min-h-[52px]! text-[17px]!`;

export default async function PricingPage() {
  const { premium } = await getPlanCards();
  const buy = buyLink();
  const packs = [PRODUCTS.pack_30, PRODUCTS.pack_100];

  return (
    <SiteShell>
      <div className={`${WRAP} pt-6 md:pt-[clamp(28px,4vw,56px)]`}>
        <h1 className={`${H1} mb-8 md:mb-[clamp(36px,4.2vw,60px)]`}>
          Bepul boşlang.{" "}
          <span className="block text-lime">Tabiiy ovoz Premiumda.</span>
        </h1>
        <h2 className="sr-only">Tariflar</h2>
        <Plans />
      </div>

      <section className={SECTION}>
        <h2 className={`${H2} mb-6 md:mb-8`}>Tariflar farqi</h2>
        {/* Telefonda qator nomi alohida satrda, tagida uchta ustun. */}
        <table
          role="table"
          className="w-full border-collapse text-[15px] max-md:block md:table-fixed md:text-xl"
        >
          <thead role="rowgroup" className="max-md:block">
            <tr role="row" className="max-md:grid max-md:grid-cols-3 max-md:gap-x-3">
              <th
                role="columnheader"
                scope="col"
                className="pb-4 text-left align-top font-semibold text-soft max-md:sr-only"
              >
                Imkoniyat
              </th>
              {COLUMNS.map((col) => (
                <th
                  key={col.name}
                  role="columnheader"
                  scope="col"
                  className={`pb-4 text-left align-top text-lg font-extrabold md:pr-4 md:text-xl ${col.className}`}
                >
                  {col.name}
                  {col.name === "Pro" && (
                    <span className="block text-sm font-semibold text-soft md:text-base">
                      Tez orada
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="max-md:block">
            {COMPARISON.map((row) => (
              <tr
                key={row.label}
                role="row"
                className="max-md:grid max-md:grid-cols-3 max-md:gap-x-3 max-md:gap-y-1.5 max-md:border-t max-md:border-line max-md:py-4"
              >
                <th
                  role="rowheader"
                  scope="row"
                  className={`${CELL} font-semibold max-md:col-span-3 max-md:text-soft`}
                >
                  {row.label}
                </th>
                {row.cells.map((cell, i) => (
                  <td
                    key={COLUMNS[i].name}
                    role="cell"
                    className={`${CELL} ${i === 1 ? "font-extrabold" : "text-body"}`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={SECTION}>
        <h2 className={H2}>Qöşimça tabiiy ovoz</h2>
        <p className="mt-3.5 mb-7 max-w-[60ch] text-body">
          Faol Premium obunaçilar uçun. Oylik daqiqalardan taşqari beriladi, oy
          oxirida kuymaydi.
        </p>
        <div className="border-b border-line">
          {packs.map((pack) => (
            <div
              key={pack.id}
              className="flex flex-wrap items-center justify-between gap-x-9 gap-y-4 border-t border-line py-7 md:grid md:grid-cols-4 md:gap-x-0"
            >
              <h3 className="text-[32px] leading-[1.1] font-black tracking-[-0.03em] whitespace-nowrap max-sm:w-full md:text-[44px]">
                {minutes(pack.extraNaturalSeconds)} daqiqa
              </h3>
              <p className="text-xl sm:max-md:ml-auto md:col-start-3 md:text-2xl">
                {formatUzs(pack.priceUzs)}
                <span className="block text-base text-soft">
                  bir marta, muddatsiz
                </span>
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

      <Faq items={faqItems(Boolean(premium.bonusNote))} />
    </SiteShell>
  );
}
