import { H3 } from "@/components/site/styles";

const TITLE = `${H3} mt-[30px] mb-2 md:mt-12 md:text-[28px] lg:text-[34px]`;
const TEXT = "max-w-[420px] text-[#3c3c42]";

/** Oq blokdagi ikki xususiyat: tezlik va reklama. */
export function Details() {
  return (
    <div className="grid items-end gap-[52px] md:grid-cols-2 md:gap-20">
      <div>
        <p
          aria-hidden="true"
          className="text-[190px] leading-[0.8] font-black tracking-[-0.035em] md:text-[clamp(200px,20.8vw,300px)]"
        >
          2x
        </p>
        <h3 className={TITLE}>Tezlikka moslaşadi</h3>
        <p className={TEXT}>Videoni tezlatsangiz, ovoz ham birga tezlaşadi.</p>
      </div>
      <div>
        <div
          aria-hidden="true"
          className="flex h-24 gap-1.5 text-[15px] font-extrabold *:grid *:place-items-center *:rounded-3xl md:h-[150px] lg:text-lg"
        >
          <span className="flex-[3] bg-ground text-white">Dublyaj</span>
          <span className="flex-[2] border-2 border-ground">Reklama</span>
          <span className="flex-[3] bg-ground text-white">Davomi</span>
        </div>
        <h3 className={TITLE}>Reklamada jim turadi</h3>
        <p className={TEXT}>Reklama tugagaç, dublyaj öşa joydan davom etadi.</p>
      </div>
    </div>
  );
}
