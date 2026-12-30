import Link from "next/link";
import { Details } from "@/components/landing/details";
import { Languages } from "@/components/landing/languages";
import { MobileStickyBar } from "@/components/landing/mobile-sticky-bar";
import { CopyLinkButton } from "@/components/landing/send-to-desktop";
import { Topics } from "@/components/landing/topics";
import { UserCount } from "@/components/landing/user-count";
import { VoiceStage } from "@/components/landing/voice-stage";
import { Plans } from "@/components/pricing/plans";
import { Scene } from "@/components/scene/scene";
import { AppDownload } from "@/components/site/app-download";
import { Faq, type FaqItem } from "@/components/site/faq";
import { InstallButton, PhoneButton, TelegramButton } from "@/components/site/install-button";
import { SiteShell } from "@/components/site/shell";
import { Steps } from "@/components/site/steps";
import {
  BUTTON_PRIMARY,
  H1,
  H2,
  SECTION,
  WRAP,
} from "@/components/site/styles";
import { WhiteBlock } from "@/components/site/white-block";
import { ANDROID_APP } from "@/lib/android-app";
import { LIMITS } from "@/lib/billing/plans";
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
    a: "Ha, Android telefonlar uçun ilova bor. iPhone uçun ilova hali yöq, hozirça kompyuterda işlatasiz.",
    link: { href: "/ilova", label: "Android ilova" },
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
    title: "Havolani Telegram’da oling",
    text: "Botda «Start»ni bosing, havola şu yerga keladi.",
  },
  { title: "Kompyuterda oçing", text: "Ovozchini Chrome’ga qöşing." },
  {
    title: "YouTube’da tugmani bosing",
    text: "Video özbekça ovoz bilan davom etadi.",
  },
];

const ANDROID_STEPS = [
  { title: "Ilovani yuklab oling", text: "Rasmiy fayl şu saytda turadi." },
  {
    title: "Örnating",
    text: "Telefon ruxsat söraydi, bu Play Market’dan taşqaridagi ilovalarda odatiy hol.",
  },
  { title: "Videoni tanlang", text: "U özbekça ovoz bilan davom etadi." },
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

const SECTION_TITLE = `${H2} mb-7 md:mb-12`;

export default function HomePage() {
  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />

      {/* Globus sarlavha satri ostidan boshlanadi: header uning ustida turadi. */}
      <section className="relative -mt-[76px] min-h-[844px] overflow-hidden pt-[76px] md:-mt-[92px] md:min-h-[clamp(720px,62.5vw,1000px)] md:pt-[92px]">
        <Scene
          name="globe"
          still="globe.webp"
          stillMobile="globe-mobil.webp"
          alt="Tungi Yer koinotdan, şahar çiroqlari yonib turibdi"
          eager
          interactive
          className="absolute inset-0 max-md:translate-y-[48px] md:translate-y-[130px] xl:translate-y-6"
        />
        <div
          className={`${WRAP} pointer-events-none relative pt-[26px] md:pt-[clamp(28px,3.6vw,52px)] [&_a]:pointer-events-auto [&_button]:pointer-events-auto`}
        >
          <h1 className={`${H1} max-w-[980px]`}>
            Xorijiy videolarni <span className="text-lime">özbekça</span>{" "}
            tinglang
          </h1>
          <p className="mt-5 mb-[26px] max-w-[340px] text-[#e4e4e7] md:mt-8 md:mb-[34px] md:max-w-[460px] md:text-[19px]">
            Ovozchi YouTube videosini siz körayotgan paytda özbekça
            ovozlaştiradi. Kuniga{" "}
            {LIMITS.freeDailySeconds / 60}, oyiga {LIMITS.freeMonthlySeconds / 60}{" "}
            daqiqa bepul.
          </p>
          <div id="yuklab-olish" className="scroll-mt-8">
            <InstallButton className={BUTTON_PRIMARY}>
              Chrome’ga bepul qöşiş
            </InstallButton>
            <div className="flex flex-col items-center md:hidden">
              <p className="mt-3.5 max-w-[320px] text-center text-[15px] leading-[21px] text-balance text-[#e4e4e7] not-android:hidden">
                Bepul, {ANDROID_APP.size}. Kompyuterda ham işlaydi:
              </p>
              <TelegramButton className="min-h-11 gap-2 px-4 text-[15px] font-bold not-android:hidden inline-flex items-center" />
              <p className="android:hidden mt-3.5 max-w-[320px] text-center text-[15px] leading-[21px] text-balance text-[#e4e4e7]">
                Ovozchi kompyuterda işlaydi. Havolani Telegram’da olib,
                kompyuterda oçasiz.
              </p>
              <div className="android:hidden">
                <CopyLinkButton />
              </div>
            </div>
          </div>
        </div>
      </section>

      <UserCount />

      <section
        id="ovozlar"
        className={`${WRAP} scroll-mt-6 pt-[72px] md:pt-[clamp(80px,8.3vw,120px)]`}
      >
        <h2 className={SECTION_TITLE}>Bosing va eşiting</h2>
        <VoiceStage />
      </section>

      <Languages />

      <section id="imkoniyatlar" className={SECTION}>
        <h2 className={SECTION_TITLE}>Istagan mavzuda</h2>
        <Topics />
      </section>

      <WhiteBlock>
        <Details />
        <section
          id="qanday-ishlaydi"
          className="scroll-mt-6 pt-[76px] md:pt-[clamp(88px,9vw,130px)]"
        >
          <h2 className={SECTION_TITLE}>Örnatiş uç qadam</h2>
          <Steps items={DESKTOP_STEPS} className="max-md:hidden" />
          <Steps items={MOBILE_STEPS} className="android:hidden md:hidden" />
          <Steps items={ANDROID_STEPS} className="not-android:hidden md:hidden" />
        </section>
      </WhiteBlock>

      <section className={SECTION}>
        <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 md:mb-12">
          <h2 className={H2}>Bepul boşlang</h2>
          <Link
            href="/narxlar"
            className="inline-flex min-h-11 items-center font-bold text-lime underline underline-offset-4"
          >
            Tariflarni soliştiriş
          </Link>
        </div>
        <Plans />
      </section>

      <section id="ilova" className={`${SECTION} scroll-mt-6`}>
        <div className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-10 md:rounded-[44px] md:bg-panel md:p-[clamp(32px,4vw,60px)]">
          <div>
            <h2 className={`${H2} mb-5`}>Android telefonda ham</h2>
            <p className="max-w-[460px] text-body max-lg:mb-7">
              Ovozchi ilovasi YouTube videolarini telefonda ham özbekça ovozlaştiradi.
            </p>
          </div>
          <div className="lg:justify-self-end">
            <AppDownload />
          </div>
        </div>
      </section>

      <Faq items={FAQ} />
      <MobileStickyBar>
        <PhoneButton className={`${BUTTON_PRIMARY} w-full`} />
      </MobileStickyBar>
    </SiteShell>
  );
}
