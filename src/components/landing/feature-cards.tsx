const CARD = "flex flex-col rounded-[20px] p-[22px] md:rounded-[28px] md:p-[clamp(24px,3vw,40px)]";
const TITLE =
  "text-[21px] leading-[1.2] font-semibold tracking-[-0.02em] md:text-[26px]";

/** Ovozchining o'zi qilgan tarjimalar. */
const TRANSLATIONS = [
  {
    lang: "ko",
    name: "Koreysça",
    text: "오늘은 친구와 함께 서울에서 가장 유명한 시장에 가 볼 거예요.",
    uz: "Bugun döstim bilan Seulning eng maşhur bozoriga boramiz.",
  },
  {
    lang: "de",
    name: "Nemisça",
    text: "Der Wolf jagt nur selten allein, denn im Rudel hat er bessere Chancen.",
    uz: "Böri yolğiz kamdan-kam ov qiladi, çunki tödada uning imkoniyati yaxşiroq böladi.",
  },
  {
    lang: "ru",
    name: "Rusça",
    text: "Центральный банк снизил ключевую ставку впервые за два года.",
    uz: "Markaziy bank ikki yil içida ilk bor asosiy stavkani tuşirdi.",
  },
];

export function FeatureCards() {
  return (
    <div className="grid gap-3.5 md:gap-5 lg:grid-cols-2">
      <article className={`${CARD} justify-between gap-8 bg-white lg:row-span-2`}>
        <ul className="flex flex-col gap-5">
          {TRANSLATIONS.map((item) => (
            <li key={item.lang} className="flex flex-col gap-1">
              <p className="text-[15px] text-soft">
                <span className="font-semibold text-leaf">{item.name}:</span>{" "}
                <span lang={item.lang}>{item.text}</span>
              </p>
              <p className="text-[19px] leading-[1.3] font-semibold tracking-[-0.02em] md:text-[22px]">
                {item.uz}
              </p>
            </li>
          ))}
        </ul>
        <div>
          <h3 className={TITLE}>Faqat inglizça emas</h3>
          <p className="mt-2.5 max-w-[46ch] text-body">
            Koreys, nemis, rus va boşqa tillardagi videolarni ham özbekça
            tinglaysiz.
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
