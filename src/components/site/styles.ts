/** Bir necha sahifada takrorlanadigan sinflar. */
export const WRAP = "mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12";

/** Bosh va narxlar sahifasidagi eng katta sarlavha. */
export const H1 =
  "font-black tracking-[-0.035em] text-balance leading-[0.98] text-[clamp(42px,14vw,72px)] md:text-[clamp(72px,8vw,116px)]";

export const H2 =
  "text-[clamp(34px,10.8vw,48px)] leading-[1.04] font-black tracking-[-0.035em] md:text-[clamp(48px,5vw,72px)]";

export const H3 =
  "text-[25px] leading-[1.12] font-black tracking-[-0.03em] md:text-[30px]";

export const SECTION = `${WRAP} pt-[84px] md:pt-[clamp(88px,9.7vw,140px)]`;

/** Oq va laym bloklar: ichida fokus halqasi qora bo'ladi. */
export const LIGHT = "on-light text-ground";

const BUTTON =
  "inline-flex min-h-[60px] items-center justify-center rounded-full px-[30px] text-center text-lg leading-tight font-extrabold transition-colors";

export const BUTTON_PRIMARY = `${BUTTON} bg-lime text-ground hover:bg-lime-hover`;
export const BUTTON_WHITE = `${BUTTON} bg-white text-ground hover:bg-lime`;
export const BUTTON_SOFT = `${BUTTON} bg-panel text-white hover:bg-panel-hover`;
export const BUTTON_DARK = `${BUTTON} bg-ground text-white hover:bg-panel-hover`;
