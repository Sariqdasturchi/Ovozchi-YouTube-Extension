import { Check } from "lucide-react";
import { buyLink } from "@/components/pricing/buy-link";
import { PremiumPrice } from "@/components/pricing/premium-price";
import { Scene } from "@/components/scene/scene";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_DARK, BUTTON_SOFT, BUTTON_WHITE, LIGHT } from "@/components/site/styles";
import { MINUTES_NOTE, getPlanCards, type PlanFeature } from "@/lib/billing/plan-cards";
import { PRODUCTS, PROMO, formatUzs } from "@/lib/billing/plans";

const CARD =
  "flex min-w-0 flex-col gap-[26px] rounded-[30px] p-6 md:rounded-[44px] md:p-[clamp(26px,2.3vw,36px)]";

const PRICE =
  "text-[clamp(40px,12.6vw,50px)] leading-none font-black tracking-[-0.035em] whitespace-nowrap md:text-[clamp(46px,3.7vw,54px)]";

function Features({ items }: { items: PlanFeature[] }) {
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
  const { free, premium, pro } = await getPlanCards();
  const year = PRODUCTS.premium_year.priceUzs;

  return (
    <div className="grid gap-3 md:gap-5 xl:grid-cols-[1fr_1.2fr_1fr]">
      <section className={`${CARD} bg-panel max-xl:order-1`}>
        <h3 className="text-2xl font-extrabold">{free.name}</h3>
        <div>
          <p className={PRICE}>{formatUzs(free.priceUzs)}</p>
          <p className="mt-2.5">{free.periodLabel}</p>
        </div>
        <Features items={free.features} />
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
            premium.firstMonthPriceUzs
              ? { price: formatUzs(premium.firstMonthPriceUzs), buyers: PROMO.buyers }
              : null
          }
        />
        <Features items={premium.features} />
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
          <h3 className="text-2xl font-extrabold">{pro.name}</h3>
          <p className="-my-1.5 rounded-full bg-panel px-4 py-1.5 text-base font-extrabold text-lime">
            {pro.badge}
          </p>
        </div>
        <div>
          <p className={PRICE}>{formatUzs(pro.priceUzs)}</p>
          <p className="mt-2.5">{pro.periodLabel}</p>
        </div>
        <Features items={pro.features} />
        <p className="rounded-[20px] bg-panel p-4 text-base leading-snug">
          <strong className="font-extrabold">Nega hali yopiq?</strong>{" "}
          {pro.unavailableReason}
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
        {MINUTES_NOTE}
      </p>
    </div>
  );
}
