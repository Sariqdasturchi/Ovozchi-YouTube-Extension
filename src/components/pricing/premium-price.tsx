"use client";

import { useState } from "react";

/** Premium sarlavhasi va narxi: oylik / yillik almashtirgich bilan. */
export function PremiumPrice({
  monthly,
  yearly,
  yearlyPerMonth,
  promo,
}: {
  monthly: string;
  yearly: string;
  yearlyPerMonth: string;
  /** Birinchi xaridorlar uchun birinchi oy narxi; aksiya tugagan bo'lsa null. */
  promo: { price: string; buyers: number } | null;
}) {
  const [year, setYear] = useState(false);
  const tab = (active: boolean) =>
    `min-h-[50px] flex-1 rounded-full px-3 text-base font-extrabold whitespace-nowrap transition-colors md:px-5 ${
      active ? "bg-ground text-white" : "hover:bg-ground/10"
    }`;

  return (
    <>
      <h3 className="relative text-2xl font-extrabold">Premium</h3>
      <div aria-live="polite" className="relative">
        <p className="text-[clamp(44px,14vw,56px)] leading-none font-black tracking-[-0.035em] whitespace-nowrap md:text-[clamp(56px,5.8vw,84px)]">
          {year ? yearly : (promo?.price ?? monthly)}
        </p>
        <p className="mt-2.5">
          {year
            ? `yiliga, oyiga taxminan ${yearlyPerMonth}`
            : promo
              ? `birinçi oy, keyin oyiga ${monthly}`
              : "oyiga"}
        </p>
        {promo && !year && (
          <p className="mt-3 w-fit rounded-full bg-ground px-4 py-1.5 text-base font-extrabold text-white">
            Birinçi {promo.buyers} xaridorga
          </p>
        )}
      </div>
      <div
        role="group"
        aria-label="Tölov davri"
        className="relative flex gap-1 rounded-full border-2 border-ground p-[5px] md:max-w-[374px]"
      >
        <button
          type="button"
          aria-pressed={!year}
          onClick={() => setYear(false)}
          className={tab(!year)}
        >
          Oylik
        </button>
        <button
          type="button"
          aria-pressed={year}
          onClick={() => setYear(true)}
          className={tab(year)}
        >
          Yillik, 2 oy bepul
        </button>
      </div>
    </>
  );
}
