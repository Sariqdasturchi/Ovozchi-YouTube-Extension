import { LIGHT, WRAP } from "@/components/site/styles";

/** Qora sahifa orasidagi burchaklari yumaloq oq bo'lak. */
export function WhiteBlock({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${LIGHT} mt-[84px] rounded-[34px] bg-white md:mt-[clamp(88px,9.7vw,140px)] md:rounded-[56px]`}
    >
      <div className={`${WRAP} py-[60px] md:py-[clamp(72px,7.6vw,110px)]`}>
        {children}
      </div>
    </div>
  );
}
