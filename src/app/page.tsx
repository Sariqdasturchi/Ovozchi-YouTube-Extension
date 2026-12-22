import Link from "next/link";
import { FeatureCards } from "@/components/landing/feature-cards";
import { MobileStickyBar } from "@/components/landing/mobile-sticky-bar";
import { VoiceStage } from "@/components/landing/voice-stage";
import { Plans } from "@/components/pricing/plans";
import { Faq, type FaqItem } from "@/components/site/faq";
import { InstallButton } from "@/components/site/install-button";
import { SiteShell } from "@/components/site/shell";
import { Steps } from "@/components/site/steps";
import { BUTTON_PRIMARY, H2, WRAP } from "@/components/site/styles";
import {
  CHROME_WEB_STORE_URL,
  CONTACT,
  IS_STORE_LIVE,
  SITE_NAME,
  SITE_URL,
} from "@/lib/constants";

const FAQ: FaqItem[] = [
  {
    q: "Bepul va Premium ovozi nimasi bilan farq qiladi?",
    a: "Bepul tarifda Sardor va Madina ovozi işlaydi. Premiumda jonli nutqqa yaqinroq ovoz qöşiladi. Uçalasini yuqorida eşitib soliştiriş mumkin.",
  },
  {
    q: "Qaysi brauzerlarda işlaydi?",
    a: "Kompyuterdagi Chrome, Edge, Brave, Arc va Opera brauzerlarida.",
  },
  {
    q: "Telefonda işlaydimi?",
    a: "Hozirça yöq, mobil ilova tayyorlanmoqda. Hozir kompyuter brauzeridan foydalaning.",
    firstOnMobile: true,
  },
  {
    q: "Qaysi videolarda yaxşi natija beradi?",
    a: "Bitta odam gapiradigan yangilik, sayohat, hujjatli film va darslarda ovoz eng aniq çiqadi.",
  },
  {
    q: "Kino körsa böladimi?",
    a: "Ovozchi hozir faqat YouTube videolarida işlaydi. Kinolar keyingi rejamizda.",
  },
  {
    q: "Dasturlaş darslarida atamalar buzilmaydimi?",
    a: "Yöq. API, React, Docker kabi sözlar asl holiça qoladi va töğri talaffuz qilinadi.",
  },
  {
    q: "Ovozchi qaysi ma’lumotlarimni oladi?",
    a: "Kengaytma faqat siz Ovozchi tugmasini bosganingizda işlaydi. Serverga video raqami, sarlavhasi va subtitr matni yuboriladi. Subtitr bölmasa, videodan qisqa audio parça olinadi.",
    link: { href: "/privacy", label: "Maxfiylik siyosati" },
  },
];

const DESKTOP_STEPS = [
  {
    title: "Chrome’ga qöşing",
    text: "Chrome Web Store’da bitta tugma bosiladi.",
  },
  {
    title: "YouTube’da video oçing",
    text: "Pleyerda Ovozchi tugmasi özi paydo böladi.",
  },
  {
    title: "Tugmani bosing",
    text: "Video özbekça ovoz bilan davom etadi.",
  },
];

const MOBILE_STEPS = [
  {
    title: "Havolani özingizga yuboring",
    text: "Telegram’dagi «Saqlangan xabarlar» eng qulayi.",
  },
  { title: "Kompyuterda oçing", text: "Ovozchini Chrome’ga qöşing." },
  {
    title: "YouTube’da tugmani bosing",
    text: "Video özbekça ovoz bilan davom etadi.",
  },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/ovozchi-logo-512.png`,
        width: 512,
        height: 512,
      },
      sameAs: [
        CONTACT.telegramUrl,
        ...(IS_STORE_LIVE ? [CHROME_WEB_STORE_URL] : []),
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: "uz",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      applicationCategory: "BrowserApplication",
      operatingSystem: "Chrome, Edge, Brave, Arc",
      url: SITE_URL,
      image: `${SITE_URL}/ovozchi-logo-512.png`,
      inLanguage: "uz",
      publisher: { "@id": `${SITE_URL}/#organization` },
      description:
        "Xorijiy YouTube videolarini, yangilik, hujjatli film, sayohat va darslarni, siz körayotgan paytda özbek tilida ovozlaştiradigan bepul Chrome kengaytmasi.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "UZS",
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ],
};

const SECTION = `${WRAP} pt-[72px] md:pt-[clamp(72px,9vw,128px)]`;
const SECTION_TITLE = `${H2} mb-6 md:mb-[clamp(28px,4vw,48px)]`;

export default function HomePage() {
  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />

      <div className="mx-auto w-full max-w-[1240px] pt-5 md:px-8 md:pt-[clamp(28px,4vw,56px)] lg:px-10">
        <div className="mb-7 flex flex-col gap-5 px-5 md:mb-[clamp(32px,4vw,52px)] md:px-0 lg:flex-row lg:items-end lg:justify-between lg:gap-14">
          <h1 className="text-[clamp(40px,11.8vw,60px)] leading-none font-bold tracking-[-0.05em] md:text-[clamp(56px,6.3vw,88px)] lg:flex-[1_1_620px]">
            Xorijiy videolarni özbekça tinglang
          </h1>
          <div
            id="yuklab-olish"
            className="flex scroll-mt-8 flex-col items-start gap-5 lg:flex-[0_1_380px]"
          >
            <p className="text-[17px] leading-normal text-body md:text-[19px]">
              Yangiliklar, sayohat, hujjatli filmlar, darslar. Ovozchi YouTube
              videosini siz körayotgan paytda özbekça ovozlaştiradi. Har kuni 30
              daqiqa bepul.
            </p>
            <InstallButton className={`${BUTTON_PRIMARY} min-h-[58px]!`}>
              Chrome’ga bepul qöşiş
            </InstallButton>
            <p className="-mt-2 text-[15px] text-soft md:hidden">
              Ovozchi kompyuter brauzerida işlaydi. Havolani özingizga yuborib
              qöying.
            </p>
          </div>
        </div>
        <div className="px-2.5 md:px-0">
          <VoiceStage />
        </div>
      </div>

      <section id="imkoniyatlar" className={SECTION}>
        <h2 className={`${SECTION_TITLE} max-w-[760px]`}>
          Subtitr öqimasdan tomoşa qiling
        </h2>
        <FeatureCards />
      </section>

      <section id="qanday-ishlaydi" className={SECTION}>
        <h2 className={SECTION_TITLE}>Örnatiş uç qadam</h2>
        <Steps items={DESKTOP_STEPS} className="max-md:hidden" />
        <Steps items={MOBILE_STEPS} className="md:hidden" />
      </section>

      <section className="mt-[72px] bg-tint md:mt-[clamp(72px,9vw,128px)]">
        <div className={`${WRAP} py-14 md:py-[clamp(56px,7vw,96px)]`}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 md:mb-9">
            <h2 className={H2}>Bepul boşlang</h2>
            <Link
              href="/narxlar"
              className="inline-flex min-h-11 items-center font-semibold text-leaf underline underline-offset-4"
            >
              Tariflarni soliştiriş
            </Link>
          </div>
          <Plans />
        </div>
      </section>

      <Faq items={FAQ} />
      <MobileStickyBar />
    </SiteShell>
  );
}
