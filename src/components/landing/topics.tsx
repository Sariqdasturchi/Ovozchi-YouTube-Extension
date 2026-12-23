import { Scene } from "@/components/scene/scene";
import type { SceneName } from "@/components/scene/shared";
import { LIGHT } from "@/components/site/styles";

const CARD = "relative overflow-hidden rounded-[30px] md:rounded-[40px]";

function TopicCard({
  scene,
  title,
  text,
}: {
  scene: SceneName;
  title: string;
  text: string;
}) {
  return (
    <article className={`${CARD} h-[350px] bg-panel md:h-[clamp(420px,39vw,560px)]`}>
      <Scene name={scene} still={`${scene}.webp`} />
      <div className="absolute inset-0 bg-linear-to-t from-ground/90 to-transparent to-52%" />
      <div className="absolute inset-x-7 bottom-6">
        <h3 className="text-[34px] leading-[1.1] font-black tracking-[-0.03em]">
          {title}
        </h3>
        <p className="mt-2 text-[17px] text-[#e4e4e7]">{text}</p>
      </div>
    </article>
  );
}

export function Topics() {
  return (
    <div className="grid gap-3 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
      <TopicCard
        scene="mountain"
        title="Sayohat"
        text="Dunyo şaharlari va toğlari"
      />
      <TopicCard scene="ball" title="Sport" text="Şarhlar va intervyular" />
      <article
        className={`${CARD} ${LIGHT} flex min-h-[300px] flex-col justify-between gap-8 bg-lime p-7 md:max-lg:col-span-2`}
      >
        <h3 className="text-[46px] leading-[0.98] font-black tracking-[-0.035em] md:text-[clamp(46px,4.2vw,60px)]">
          Keyin kinolar ham
        </h3>
        <p>
          Hozir YouTube videolari: yangilik, hujjatli film, sayohat, sport va
          darslar. Kinolar keyingi rejamizda.
        </p>
      </article>
    </div>
  );
}
