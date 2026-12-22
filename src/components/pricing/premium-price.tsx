"use client";

import { useState } from "react";

/** Premium sarlavhasi va narxi: oylik / yillik almashtirgich bilan. */
export function PremiumPrice({
  monthly,
  yearly,
  yearlyPerMonth,
}: {
  monthly: string;
  yearly: string;
  yearlyPerMonth: string;
}) {
  const [year, setYear] = useState(false);
  const tab = (active: boolean) =>
    `min-h-11 flex-1 rounded-[10px] px-3.5 text-[15px] font-semibold whitespace-nowrap ${
      active ? "bg-white text-forest" : "text-white hover:bg-white/10"
    }`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3.5">
        <h3 className="text-[22px] font-semibold">Premium</h3>
        <div
          role="group"
          aria-label="Tölov davri"
          className="flex gap-1 rounded-[14px] bg-leaf-dark p-1 max-sm:w-full"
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
      </div>
      <div aria-live="polite">
        <p className="text-[40px] leading-[1.05] font-bold tracking-[-0.04em] whitespace-nowrap md:text-[52px]">
          {year ? yearly : monthly}
        </p>
        <p className="mt-2">
          {year ? `yiliga, oyiga taxminan ${yearlyPerMonth}` : "oyiga"}
        </p>
      </div>
    </>
  );
}
