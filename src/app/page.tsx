import { Navbar } from "@/components/landing/navbar";
import { HeroSection } from "@/components/landing/hero-section";
import { FeaturesSection } from "@/components/landing/features-section";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";
import { DownloadCtaSection } from "@/components/landing/download-cta-section";
import { FaqSection } from "@/components/landing/faq-section";
import { Footer } from "@/components/landing/footer";
import { MobilePricingTeaser, MobileTelegramSoon } from "@/components/landing/mobile-extras";
import { MobileStickyBar } from "@/components/landing/mobile-sticky-bar";
import { SendToDesktopSheet } from "@/components/landing/send-to-desktop";
import { SITE_NAME, SITE_URL } from "@/lib/constants";

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      applicationCategory: "BrowserApplication",
      operatingSystem: "Chrome, Edge, Brave, Arc",
      url: SITE_URL,
      inLanguage: "uz",
      description:
        "Xorijiy YouTube darsliklari, dasturlash kurslari va ma’ruzalarni real vaqtda tabiiy o‘zbek ovozida dublyaj qiluvchi bepul Chrome kengaytmasi.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Ovozchi kengaytmasidan foydalanish bepulmi?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Ha. Bepul tarifda Edge ovozi bilan kuniga 30 daqiqa tinglash mumkin, ro‘yxatdan o‘tish shart emas. Tabiiy VoiceLab ovozi Premium obunada: oyiga 59 000 so‘m, 60 daqiqa. Batafsil: ovozchi.uz/narxlar.",
          },
        },
        {
          "@type": "Question",
          name: "Qaysi brauzerlarni qo‘llab-quvvatlaydi?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Google Chrome, Microsoft Edge, Brave, Arc va Opera kabi Chromium asosidagi barcha kompyuter brauzerlarida ishlaydi.",
          },
        },
        {
          "@type": "Question",
          name: "1.5x yoki 2x tezlikda ko‘rsam, ovoz ortda qolib ketmaydimi?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yo‘q. Ovozchi Web Audio API orqali dublyaj tezligini YouTube pleyerining joriy tezligiga avtomatik moslab boradi.",
          },
        },
      ],
    },
  ],
};

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <FeaturesSection />
        <HowItWorksSection />
        <MobilePricingTeaser />
        <MobileTelegramSoon />
        <DownloadCtaSection />
        <FaqSection />
      </main>
      <Footer />
      <MobileStickyBar />
      <SendToDesktopSheet />
    </div>
  );
}
