import { Check } from "lucide-react";
import { buyLink } from "@/components/pricing/buy-link";
import { PremiumPrice } from "@/components/pricing/premium-price";
import { Scene } from "@/components/scene/scene";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_DARK, BUTTON_WHITE, LIGHT } from "@/components/site/styles";
import { LIMITS, PRODUCTS, PROMO, formatUzs } from "@/lib/billing/plans";
import { isPromoOpenCached } from "@/lib/billing/price";

const minutes = (seconds: number) => Math.round(seconds / 60);

const FREE = [
  `Har kuni ${minutes(LIMITS.freeDailySeconds)} daqiqa`,
  "Sardor va Madina ovozi",
  "Röyxatdan ötmasdan",
];

const PREMIUM = [
  `Oyiga ${minutes(LIMITS.premiumMonthlyNaturalSeconds)} daqiqa tabiiy ovoz`,
  `Sardor va Madina bilan birga jami ${minutes(LIMITS.premiumMonthlyTotalSeconds)} daqiqa`,
  ...(LIMITS.premiumAfterCapDailySeconds
    ? [`Tugasa ham kuniga ${minutes(LIMITS.premiumAfterCapDailySeconds)} daqiqa davom etadi`]
    : []),
  "Istalgan kompyuterda, Google orqali kiriş bilan",
];

const PREMIUM_BUTTON = `${BUTTON_DARK} relative md:self-start`;

const CARD =
  "flex min-w-0 flex-col gap-[26px] rounded-[30px] p-6 md:rounded-[44px] md:p-[clamp(28px,2.8vw,40px)]";

function Features({
  items,
  className = "",
}: {
  items: string[];
  className?: string;
}) {
  return (
    <ul className={`flex flex-1 flex-col gap-3 ${className}`}>
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className="mt-0.5 size-[22px] shrink-0"
          />
          {item}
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
    <div className="grid gap-3 md:gap-5 xl:grid-cols-[1fr_1.7fr]">
      <section className={`${CARD} bg-panel max-xl:order-last`}>
        <h3 className="text-2xl font-extrabold">Bepul</h3>
        <p className="text-[52px] leading-none font-black tracking-[-0.035em] whitespace-nowrap md:text-[64px]">
          0 söm
        </p>
        <Features items={FREE} />
        <InstallButton className={BUTTON_WHITE}>Chrome’ga qöşiş</InstallButton>
      </section>

      <section
        className={`${CARD} ${LIGHT} relative overflow-clip bg-lime max-md:pt-[240px]`}
      >
        <Scene
          name="voice"
          still="voice-premium.webp"
          className="absolute top-[-20px] right-[-10px] h-[270px] w-[340px] md:top-auto md:right-[-64px] md:bottom-[-26px] md:h-[370px] md:w-[360px]"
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
        <Features items={PREMIUM} className="relative md:max-w-[400px]" />
        {buy.viaBot ? (
          <a
            href={buy.href}
            target="_blank"
            rel="noopener noreferrer"
            className={PREMIUM_BUTTON}
          >
            Telegram orqali oliş
          </a>
        ) : (
          <InstallButton className={PREMIUM_BUTTON}>
            Kengaytmada sotib oliş
          </InstallButton>
        )}
      </section>
    </div>
  );
}
