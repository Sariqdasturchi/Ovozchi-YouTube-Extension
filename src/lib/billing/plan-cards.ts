import { LIMITS, NATURAL_BONUS, PRO, PRODUCTS, PROMO, formatUzs } from "@/lib/billing/plans";
import { isBonusOpenCached, isPromoOpenCached } from "@/lib/billing/price";

/**
 * Tarif kartalari matni: sayt (components/pricing/plans.tsx) va mobil ilova
 * (/api/tariflar) uchun yagona manba. Har bir daqiqa yonida muddati turadi:
 * kuniga yoki oyiga.
 */

export interface PlanFeature {
  title: string;
  note?: string;
}

export interface PlanCard {
  id: "free" | "premium" | "pro";
  name: string;
  priceUzs: number;
  /** Narx ostidagi yozuv. */
  periodLabel: string;
  /** Birinchi oy narxi; aksiya tugagan bo'lsa yo'q. */
  firstMonthPriceUzs?: number;
  firstMonthNote?: string;
  yearlyPriceUzs?: number;
  naturalMinPerMonth: number;
  totalMinPerMonth: number;
  minPerDay?: number;
  /** Tabiiy ovoz bonusi; joy tugagan bo'lsa yo'q. */
  bonusNote?: string;
  available: boolean;
  badge?: string;
  unavailableReason?: string;
  features: PlanFeature[];
  /** Yillik to'lov tanlanganda: yonida yillik jami daqiqa ham turadi. */
  yearlyFeatures?: PlanFeature[];
}

export const MINUTES_NOTE =
  "Oylik daqiqalar obuna boşlangan kundan hisoblanadi va har oy yangilanadi. Işlatilmagan daqiqalar keyingi oyga ötmaydi.";

const minutes = (seconds: number) => Math.round(seconds / 60);

/** "yiliga 6 000": oylik daqiqaning 12 oylik jami. */
const perYear = (monthly: number) =>
  `yiliga ${(monthly * 12).toLocaleString("en-US").replace(/,/g, " ")}`;

const PREMIUM_TOTAL_NOTE =
  "Tabiiy ovoz şuning içida, qolgani Sardor va Madina ovozida. Tugasa, dublyaj yangi oygaça töxtaydi.";

const TOTAL_NOTE = "Tabiiy ovoz şuning içida, qolgani Sardor va Madina ovozida.";

export async function getPlanCards(): Promise<{
  free: PlanCard;
  premium: PlanCard;
  pro: PlanCard;
}> {
  const [promoOpen, bonusOpen] = await Promise.all([
    isPromoOpenCached(),
    isBonusOpenCached(),
  ]);
  const daily = minutes(LIMITS.freeDailySeconds);
  const monthly = minutes(LIMITS.freeMonthlySeconds);
  const natural = minutes(LIMITS.premiumMonthlyNaturalSeconds);
  const total = minutes(LIMITS.premiumMonthlyTotalSeconds);
  const proNatural = minutes(PRO.monthlyNaturalSeconds);
  const proTotal = minutes(PRO.monthlyTotalSeconds);

  const bonusNote = bonusOpen
    ? `Bonus: birinçi ${NATURAL_BONUS.buyers} xaridorga dastlabki ${NATURAL_BONUS.months} oy oyiga ${minutes(NATURAL_BONUS.monthlySeconds)} daqiqa.`
    : undefined;
  const packs = [PRODUCTS.pack_30, PRODUCTS.pack_100]
    .map((p) => `${minutes(p.extraNaturalSeconds)} daqiqa ${formatUzs(p.priceUzs)}`)
    .join(", ");
  const packFeature: PlanFeature = {
    title: "Tabiiy ovoz tugasa: qöşimça daqiqa olasiz",
    note: `${packs}. Muddati yöq, oy oxirida kuymaydi.`,
  };

  return {
    free: {
      id: "free",
      name: "Bepul",
      priceUzs: 0,
      periodLabel: "tölov kerak emas",
      naturalMinPerMonth: 0,
      totalMinPerMonth: monthly,
      minPerDay: daily,
      available: true,
      features: [
        {
          title: `Dublyaj: kuniga ${daily}, oyiga ${monthly} daqiqa`,
          note: "Kunlik daqiqa yarim tunda, oylik daqiqa har oyning 1-kunida yangilanadi.",
        },
        { title: "Oddiy ovoz: Sardor va Madina" },
        { title: "Röyxatdan ötmasdan" },
      ],
    },
    premium: {
      id: "premium",
      name: "Premium",
      priceUzs: PRODUCTS.premium_month.priceUzs,
      periodLabel: "oyiga",
      ...(promoOpen && {
        firstMonthPriceUzs: PROMO.priceUzs,
        firstMonthNote: `Birinçi ${PROMO.buyers} xaridorga`,
      }),
      yearlyPriceUzs: PRODUCTS.premium_year.priceUzs,
      naturalMinPerMonth: natural,
      totalMinPerMonth: total,
      bonusNote,
      available: true,
      features: [
        { title: `Tabiiy ovoz: oyiga ${natural} daqiqa`, note: bonusNote },
        packFeature,
        { title: `Jami dublyaj: oyiga ${total} daqiqa`, note: PREMIUM_TOTAL_NOTE },
      ],
      yearlyFeatures: [
        {
          title: `Tabiiy ovoz: oyiga ${natural} daqiqa (${perYear(natural)})`,
          note: bonusNote,
        },
        packFeature,
        {
          title: `Jami dublyaj: oyiga ${total} daqiqa (${perYear(total)})`,
          note: PREMIUM_TOTAL_NOTE,
        },
        {
          title: "Daqiqalar har oy bölib beriladi",
          note: "Yillik jami daqiqani birdan işlatib bölmaydi.",
        },
      ],
    },
    pro: {
      id: "pro",
      name: "Pro",
      priceUzs: PRO.priceUzs,
      periodLabel: "oyiga",
      naturalMinPerMonth: proNatural,
      totalMinPerMonth: proTotal,
      available: false,
      badge: "Tez orada",
      unavailableReason:
        "Öz ovozingiz bilan dublyaj imkoniyatini tayyorlayapmiz. U bitgaç, Pro sotuvga çiqadi.",
      features: [
        { title: `Tabiiy ovoz: oyiga ${proNatural} daqiqa` },
        { title: `Jami dublyaj: oyiga ${proTotal} daqiqa`, note: TOTAL_NOTE },
        {
          title: "Öz ovozingiz bilan dublyaj",
          note: "Videolar sizning ovozingizda özbekça gapiradi.",
        },
      ],
    },
  };
}
