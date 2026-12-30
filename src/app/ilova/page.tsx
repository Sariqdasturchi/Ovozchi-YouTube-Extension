import type { Metadata } from "next";
import { AppDownload } from "@/components/site/app-download";
import { SiteShell } from "@/components/site/shell";
import { Steps } from "@/components/site/steps";
import { H1, H2, SECTION, WRAP } from "@/components/site/styles";
import { WhiteBlock } from "@/components/site/white-block";
import { ANDROID_APP } from "@/lib/android-app";
import { LIMITS } from "@/lib/billing/plans";
import { CONTACT } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Android ilova",
  description:
    "Ovozchining Android ilovasini yuklab oling: xorijiy YouTube videolarini telefonda özbekça tinglang.",
  alternates: { canonical: "/ilova" },
};

const STEPS = [
  {
    title: "Yuklab oling",
    text: "Brauzer «Fayl zararli bölişi mumkin» deb söraşi mumkin. Play Market’dan taşqaridagi har qanday ilovada şunday çiqadi.",
  },
  {
    title: "Faylni oçing",
    text: "Telefon brauzerga ilova örnatişga ruxsat söraydi. Sozlamada ruxsatni yoqing va orqaga qayting.",
  },
  {
    title: "«Örnatiş»ni bosing",
    text: "Ilova oçiladi. Videoni tanlang, u özbekça gapiradi.",
  },
];

const ANSWERS = [
  {
    title: "Nega Play Market’da emas?",
    text: "Ilovani Play Market’ga tayyorlayapmiz. Ungaça rasmiy fayl şu sahifada turadi.",
  },
  {
    title: "Bu fayl xavfsizmi?",
    text: "Faylni Ovozchi jamoasi özi tayyorlagan. Uni faqat ovozchi.uz saytidan yoki rasmiy Telegram kanalimizdan oling.",
  },
  {
    title: "Yuklanmayaptimi?",
    text: "Sahifani Instagram yoki Telegram içida oçgan bölsangiz, uni Chrome brauzerida oçib qayta bosing.",
  },
];

export default function AppPage() {
  return (
    <SiteShell>
      <section className={`${WRAP} pt-[26px] md:pt-[clamp(28px,3.6vw,52px)]`}>
        <h1 className={`${H1} max-w-[980px]`}>
          Ovozchi <span className="text-lime">telefoningizda</span>
        </h1>
        <p className="mt-5 mb-[26px] max-w-[460px] text-[#e4e4e7] md:mt-8 md:mb-[34px] md:text-[19px]">
          Android ilovada YouTube videolarini özbekça tinglang. Kuniga{" "}
          {LIMITS.freeDailySeconds / 60}, oyiga {LIMITS.freeMonthlySeconds / 60}{" "}
          daqiqa bepul.
        </p>
        <AppDownload />
      </section>

      <WhiteBlock>
        <h2 className={`${H2} mb-7 md:mb-12`}>Qanday örnatiladi</h2>
        <Steps items={STEPS} />
      </WhiteBlock>

      <section className={`${SECTION} pb-[84px] md:pb-[clamp(88px,9.7vw,140px)]`}>
        <dl className="grid gap-9 md:grid-cols-3 md:gap-6">
          {ANSWERS.map((item) => (
            <div key={item.title}>
              <dt className="text-[22px] leading-tight font-extrabold tracking-[-0.02em]">
                {item.title}
              </dt>
              <dd className="mt-2.5 text-body">{item.text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-soft">
          Versiya {ANDROID_APP.version}. Savol bölsa:{" "}
          <a
            href={CONTACT.telegramUrl}
            className="text-lime underline underline-offset-4"
          >
            {CONTACT.telegramLabel}
          </a>
        </p>
      </section>
    </SiteShell>
  );
}
