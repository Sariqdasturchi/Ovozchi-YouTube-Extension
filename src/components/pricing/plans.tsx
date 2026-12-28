import { CalendarSync, Hourglass } from "lucide-react";
import Link from "next/link";
import { buyLink } from "@/components/pricing/buy-link";
import { Features } from "@/components/pricing/features";
import { PRICE, PremiumPrice } from "@/components/pricing/premium-price";
import { Scene } from "@/components/scene/scene";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_DARK, BUTTON_SOFT, BUTTON_WHITE, LIGHT } from "@/components/site/styles";
import { getPlanCards } from "@/lib/billing/plan-cards";
import { PRODUCTS, PROMO, formatUzs } from "@/lib/billing/plans";

const CARD =
  "flex min-w-0 flex-col gap-[26px] rounded-[30px] p-6 md:rounded-[44px] md:p-[clamp(26px,2.3vw,36px)]";

/** Tugma ustidagi izoh qutisi: Bepul va Pro kartalarida bir xil turadi. */
const NOTE = "rounded-[20px] p-4 text-base leading-snug";

/** Kartalar ostidagi izoh. Ilova uchun shu matn: plan-cards.ts, MINUTES_NOTE. */
const MINUTE_RULES = [
  {
    Icon: CalendarSync,
    title: "Oylik daqiqalar har oy yangilanadi",
    text: "Oy obuna boşlangan kundan hisoblanadi.",
  },
  {
    Icon: Hourglass,
    title: "Işlatilmagani keyingi oyga ötmaydi",
    text: "Alohida sotib olingan daqiqalar esa kuymaydi.",
  },
];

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
        <p className={`${NOTE} bg-panel-hover`}>
          <strong className="font-extrabold">Telefonda ham bepul.</strong>
          <Link href="/ilova" className="mt-1 block w-fit underline underline-offset-4 hover:text-lime">
            Android ilovani oling
          </Link>
        </p>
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
          features={premium.features}
          yearlyFeatures={premium.yearlyFeatures ?? premium.features}
          monthly={formatUzs(PRODUCTS.premium_month.priceUzs)}
          yearly={formatUzs(year)}
          yearlyPerMonth={formatUzs(Math.round(year / 12 / 100) * 100)}
          promo={
            premium.firstMonthPriceUzs
              ? { price: formatUzs(premium.firstMonthPriceUzs), buyers: PROMO.buyers }
              : null
          }
        />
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

      <section className={`${CARD} inset-ring-2 inset-ring-line max-xl:order-2`}>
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
        <p className={`${NOTE} bg-panel`}>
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

      <ul className="order-3 grid gap-5 rounded-[30px] bg-panel p-6 md:grid-cols-2 md:gap-8 md:rounded-[36px] md:px-[clamp(26px,2.3vw,36px)] md:py-7 xl:col-span-3">
        {MINUTE_RULES.map(({ Icon, title, text }) => (
          <li key={title} className="flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-panel-hover text-lime">
              <Icon aria-hidden="true" className="size-6" />
            </span>
            <div>
              <p className="leading-snug font-extrabold">{title}</p>
              <p className="mt-1 text-base leading-snug text-body">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
