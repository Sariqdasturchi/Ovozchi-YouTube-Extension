"use client";

import { useState } from "react";

/** Telefonda Premium narxi: oylik / yillik almashtirgich bilan. */
export function PremiumPriceMobile({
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
    `h-10 rounded-full text-sm font-semibold transition-colors ${
      active ? "bg-[#309B42] text-white" : "text-zinc-400"
    }`;

  return (
    <div className="md:hidden">
      <div
        role="group"
        aria-label="To‘lov davri"
        className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-white/[0.08] bg-white/[0.05] p-1"
      >
        <button type="button" aria-pressed={!year} onClick={() => setYear(false)} className={tab(!year)}>
          Oylik
        </button>
        <button type="button" aria-pressed={year} onClick={() => setYear(true)} className={tab(year)}>
          Yillik · 2 oy bepul
        </button>
      </div>
      <p className="mt-4 font-display text-[34px] leading-tight font-semibold whitespace-nowrap text-white">
        {year ? yearly : monthly}
      </p>
      <p className="mt-1 text-[13px] text-zinc-400">
        {year ? `yiliga · oyiga ~${yearlyPerMonth}` : "oyiga"}
      </p>
    </div>
  );
}
