import { Check } from "lucide-react";
import { buyLink } from "@/components/pricing/buy-link";
import { PremiumPrice } from "@/components/pricing/premium-price";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_SOFT, BUTTON_WHITE } from "@/components/site/styles";
import { LIMITS, PRODUCTS, formatUzs } from "@/lib/billing/plans";

const minutes = (seconds: number) => Math.round(seconds / 60);

const FREE = [
  `Har kuni ${minutes(LIMITS.freeDailySeconds)} daqiqa`,
  "Sardor va Madina ovozi",
  "Röyxatdan ötmasdan",
];

const PREMIUM = [
  `Oyiga ${minutes(LIMITS.premiumMonthlyNaturalSeconds)} daqiqa tabiiy ovoz`,
  `Undan keyin Sardor yoki Madina ovozi, kuniga ${minutes(LIMITS.premiumDailyEdgeSeconds)} daqiqagaça`,
  "Istalgan kompyuterda, Google orqali kiriş bilan",
];

const CARD =
  "flex min-w-0 flex-col gap-[22px] rounded-3xl p-6 md:p-[clamp(24px,3vw,40px)]";

function Features({ items, iconClass }: { items: string[]; iconClass: string }) {
  return (
    <ul className="flex flex-1 flex-col gap-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Check
            aria-hidden="true"
            strokeWidth={2.5}
            className={`mt-1 size-5 shrink-0 ${iconClass}`}
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function Plans() {
  const buy = buyLink();
  const year = PRODUCTS.premium_year.priceUzs;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.35fr]">
      <section className={`${CARD} bg-white max-lg:order-last`}>
        <h3 className="text-[22px] font-semibold">Bepul</h3>
        <div>
          <p className="text-[40px] leading-[1.05] font-bold tracking-[-0.04em] whitespace-nowrap md:text-[52px]">
            0 söm
          </p>
          <p className="mt-2 text-soft">har doim</p>
        </div>
        <Features items={FREE} iconClass="text-leaf" />
        <InstallButton className={BUTTON_SOFT}>Chrome’ga qöşiş</InstallButton>
      </section>

      <section className={`${CARD} bg-leaf text-white`}>
        <PremiumPrice
          monthly={formatUzs(PRODUCTS.premium_month.priceUzs)}
          yearly={formatUzs(year)}
          yearlyPerMonth={formatUzs(Math.round(year / 12 / 100) * 100)}
        />
        <Features items={PREMIUM} iconClass="text-mint" />
        {buy.viaBot ? (
          <a
            href={buy.href}
            target="_blank"
            rel="noopener noreferrer"
            className={BUTTON_WHITE}
          >
            Telegram orqali oliş
          </a>
        ) : (
          <InstallButton className={BUTTON_WHITE}>
            Kengaytmada sotib oliş
          </InstallButton>
        )}
      </section>
    </div>
  );
}
