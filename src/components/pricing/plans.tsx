import { Check } from "lucide-react";
import { buyLink } from "@/components/pricing/buy-link";
import { PremiumPrice } from "@/components/pricing/premium-price";
import { Scene } from "@/components/scene/scene";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_DARK, BUTTON_SOFT, BUTTON_WHITE, LIGHT } from "@/components/site/styles";
import { LIMITS, PLANNED, PRODUCTS, PROMO, formatUzs } from "@/lib/billing/plans";
import { isPromoOpenCached } from "@/lib/billing/price";

const minutes = (seconds: number) => Math.round(seconds / 60);

type Feature = { title: string; note?: string };

const freeDaily = minutes(LIMITS.freeDailySeconds);
const natural = minutes(LIMITS.premiumMonthlyNaturalSeconds);
const total = minutes(LIMITS.premiumMonthlyTotalSeconds);
const afterCap = minutes(LIMITS.premiumAfterCapDailySeconds);
const { bonus, pro } = PLANNED;

// Har bir daqiqa yonida muddati turadi: kuniga yoki oyiga.
const FREE: Feature[] = [
  {
    title: `Dublyaj: kuniga ${freeDaily} daqiqa`,
    note: "Har kuni yarim tunda yangilanadi.",
  },
  { title: "Oddiy ovoz: Sardor va Madina" },
  { title: "Röyxatdan ötmasdan" },
];

const PREMIUM: Feature[] = [
  {
    title: `Tabiiy ovoz: oyiga ${natural} daqiqa`,
    note: `Bonus: birinçi ${bonus.buyers} xaridorga dastlabki ${bonus.months} oy oyiga ${bonus.naturalMinutes} daqiqa.`,
  },
  {
    title: `Jami dublyaj: oyiga ${total} daqiqa`,
    note: "Tabiiy ovoz şuning içida, qolgani Sardor va Madina ovozida.",
  },
  {
    title: `${total} daqiqa tugasa: kuniga ${afterCap} daqiqa`,
    note: "Yangi oygaça Sardor yoki Madina ovozida davom etadi.",
  },
];

const PRO: Feature[] = [
  { title: `Tabiiy ovoz: oyiga ${pro.naturalMinutes} daqiqa` },
  {
    title: `Jami dublyaj: oyiga ${pro.totalMinutes} daqiqa`,
    note: "Tabiiy ovoz şuning içida, qolgani Sardor va Madina ovozida.",
  },
  {
    title: "Öz ovozingiz bilan dublyaj",
    note: "Videolar sizning ovozingizda özbekça gapiradi.",
  },
];

const CARD =
  "flex min-w-0 flex-col gap-[26px] rounded-[30px] p-6 md:rounded-[44px] md:p-[clamp(26px,2.3vw,36px)]";

const PRICE =
  "text-[clamp(40px,12.6vw,50px)] leading-none font-black tracking-[-0.035em] whitespace-nowrap md:text-[clamp(46px,3.7vw,54px)]";

function Features({ items }: { items: Feature[] }) {
  return (
    <ul className="relative flex flex-1 flex-col gap-4">
      {items.map((item) => (
        <li key={item.title} className="flex gap-3">
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className="mt-0.5 size-[22px] shrink-0"
          />
          <div>
            <p className="font-extrabold">{item.title}</p>
            {item.note && (
              <p className="mt-1 text-base leading-snug opacity-80">{item.note}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export async function Plans() {
  const buy = buyLink();
  const promo = await isPromoOpenCached();
  const year = PRODUCTS.premium_year.priceUzs;

  return (
    <div className="grid gap-3 md:gap-5 xl:grid-cols-[1fr_1.2fr_1fr]">
      <section className={`${CARD} bg-panel max-xl:order-1`}>
        <h3 className="text-2xl font-extrabold">Bepul</h3>
        <div>
          <p className={PRICE}>0 söm</p>
          <p className="mt-2.5">tölov kerak emas</p>
        </div>
        <Features items={FREE} />
        <InstallButton className={BUTTON_WHITE}>Chrome’ga qöşiş</InstallButton>
      </section>

      <section
        className={`${CARD} ${LIGHT} relative overflow-clip bg-lime max-md:pt-[240px]`}
      >
        <Scene
          name="voice"
          still="voice-premium.webp"
          className="absolute top-[-20px] right-[-10px] h-[270px] w-[340px] md:top-[-6px] md:right-[2px] md:h-[140px] md:w-[180px]"
          stillClassName="object-contain"
        />
        <PremiumPrice
          monthly={formatUzs(PRODUCTS.premium_month.priceUzs)}
          yearly={formatUzs(year)}
          yearlyPerMonth={formatUzs(Math.round(year / 12 / 100) * 100)}
          promo={
            promo
              ? { price: formatUzs(PROMO.priceUzs), buyers: PROMO.buyers }
              : null
          }
        />
        <Features items={PREMIUM} />
        {buy.viaBot ? (
          <a
            href={buy.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BUTTON_DARK} relative`}
          >
            Telegram orqali oliş
          </a>
        ) : (
          <InstallButton className={`${BUTTON_DARK} relative`}>
            Kengaytmada sotib oliş
          </InstallButton>
        )}
      </section>

      <section className={`${CARD} border-2 border-line max-xl:order-2`}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-2xl font-extrabold">Pro</h3>
          <p className="-my-1.5 rounded-full bg-panel px-4 py-1.5 text-base font-extrabold text-lime">
            Tez orada
          </p>
        </div>
        <div>
          <p className={PRICE}>{formatUzs(pro.priceUzs)}</p>
          <p className="mt-2.5">oyiga</p>
        </div>
        <Features items={PRO} />
        <p className="rounded-[20px] bg-panel p-4 text-base leading-snug">
          <strong className="font-extrabold">Nega hali yopiq?</strong> Öz ovozingiz
          bilan dublyaj imkoniyatini tayyorlayapmiz. U bitgaç, Pro sotuvga çiqadi.
        </p>
        <button
          type="button"
          disabled
          className={`${BUTTON_SOFT} cursor-not-allowed text-body! hover:bg-panel!`}
        >
          Hozirça sotuvda emas
        </button>
      </section>

      <p className="order-3 mt-2 text-base text-body xl:col-span-3">
        Oylik daqiqalar obuna boşlangan kundan hisoblanadi va har oy yangilanadi.
        Işlatilmagan daqiqalar keyingi oyga ötmaydi.
      </p>
    </div>
  );
}
