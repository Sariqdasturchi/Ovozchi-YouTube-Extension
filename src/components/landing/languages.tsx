import { Scene } from "@/components/scene/scene";
import { WRAP } from "@/components/site/styles";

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

export function Languages() {
  return (
    <section className="mt-[84px] md:mt-[clamp(88px,9.7vw,140px)]">
      <div className="relative h-[390px] overflow-hidden md:h-[clamp(480px,50vw,720px)]">
        <Scene
          name="lanterns"
          still="lanterns.webp"
          stillMobile="lanterns-mobil.webp"
          alt="Fonuslar osilgan tungi bozor"
        />
        <div className="absolute inset-0 bg-linear-to-t from-ground from-4% to-transparent to-56%" />
        <div className="absolute inset-x-0 bottom-2.5 md:bottom-5">
          <h2
            className={`${WRAP} text-[clamp(42px,13vw,64px)] leading-[0.98] font-black tracking-[-0.035em] md:text-[clamp(64px,7.2vw,104px)]`}
          >
            Faqat inglizça emas
          </h2>
        </div>
      </div>
      <ul className={`${WRAP} pt-6 md:pt-9`}>
        {TRANSLATIONS.map((item) => (
          <li
            key={item.lang}
            className="grid items-baseline gap-1.5 border-t border-[#55555b] py-[18px] md:grid-cols-[110px_1fr_1fr] md:gap-8 md:py-6 lg:grid-cols-[150px_1fr_1fr]"
          >
            <span className="text-[17px] font-extrabold text-lime">
              {item.name}
            </span>
            <span lang={item.lang} className="text-base text-soft md:text-lg">
              {item.text}
            </span>
            <span className="text-[21px] leading-[1.3] font-extrabold tracking-[-0.02em] md:text-[25px]">
              {item.uz}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
