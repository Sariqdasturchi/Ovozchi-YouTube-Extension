const CARD = "flex flex-col rounded-[20px] p-[22px] md:rounded-[28px] md:p-[clamp(24px,3vw,40px)]";
const TITLE =
  "text-[21px] leading-[1.2] font-semibold tracking-[-0.02em] md:text-[26px]";

function Term({ children }: { children: string }) {
  return (
    <mark className="rounded-md bg-mint px-1.5 text-forest">{children}</mark>
  );
}

export function FeatureCards() {
  return (
    <div className="grid gap-3.5 md:gap-5 lg:grid-cols-2">
      <article className={`${CARD} justify-between gap-8 bg-white lg:row-span-2`}>
        <div className="flex flex-col gap-[18px]">
          <p lang="en" className="text-[17px] text-soft md:text-xl">
            The frontend sends a request to the API.
          </p>
          <p className="text-[27px] leading-[1.35] font-semibold tracking-[-0.03em] md:text-[clamp(30px,3.3vw,44px)]">
            <Term>Frontend</Term> <Term>API</Term>’ga sörov yuboradi.
          </p>
        </div>
        <div>
          <h3 className={TITLE}>Atamalar öz holiça qoladi</h3>
          <p className="mt-2.5 max-w-[46ch] text-body">
            API, React, Docker kabi sözlar zörma-zöraki tarjima qilinmaydi va
            töğri talaffuz qilinadi.
          </p>
        </div>
      </article>

      <article className={`${CARD} gap-[22px] bg-pale`}>
        <p className="flex items-baseline gap-[18px] leading-none font-bold tracking-[-0.04em]">
          <span className="text-[26px] text-[#45604D]">1x</span>
          <span className="text-[40px] text-[#2C6B3D]">1.5x</span>
          <span className="text-[60px] text-forest">2x</span>
        </p>
        <div>
          <h3 className={TITLE}>Tezlikka moslaşadi</h3>
          <p className="mt-2.5 text-[#2F4637]">
            Videoni tezlatsangiz, ovoz ham birga tezlaşadi.
          </p>
        </div>
      </article>

      <article className={`${CARD} gap-[22px] bg-white`}>
        <div
          aria-hidden="true"
          className="flex gap-1.5 text-sm font-medium *:grid *:h-11 *:place-items-center *:rounded-lg"
        >
          <span className="flex-[3] bg-leaf text-white">Dublyaj</span>
          <span className="flex-[2] bg-[#E6E9E4] text-body">Reklama</span>
          <span className="flex-[3] bg-leaf text-white">Davomi</span>
        </div>
        <div>
          <h3 className={TITLE}>Reklamada jim turadi</h3>
          <p className="mt-2.5 text-body">
            Reklama tugagaç, dublyaj öşa joydan davom etadi.
          </p>
        </div>
      </article>
    </div>
  );
}
