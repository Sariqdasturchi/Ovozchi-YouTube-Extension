import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Nunito } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import "./globals.css";

// Harf uchlari yumaloq: logotipdagi ustunchalar bilan bir xil.
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "latin-ext"],
});

/**
 * Sahifa hamma uchun bir xil va oldindan tayyor. Android'dagi tugmalar
 * sakramasligi uchun qurilma sahifa chizilishidan oldin aniqlanadi.
 */
const DEVICE_SCRIPT = `(function(u,d){if(/Android/i.test(u)){d.android="";if(/; wv\\)|Instagram|FBAN|FBAV|FB_IAB/.test(u))d.inapp=""}})(navigator.userAgent,document.documentElement.dataset)`;

const TITLE = "Ovozchi — YouTube videolarini real vaqtda özbek tilida tinglang";
const DESCRIPTION =
  "Xorijiy YouTube videolarini, yangilik, hujjatli film, sayohat va darslarni, siz körayotgan paytda özbek tilida ovozlaştiradigan bepul Chrome kengaytmasi.";

export const viewport: Viewport = {
  themeColor: "#0B0B0C",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "technology",
  keywords: [
    "Ovozchi",
    "YouTube özbekça dublyaj",
    "YouTube videolarni özbek tiliga tarjima qiliş",
    "AI dublyaj özbek tilida",
    "real vaqtda video tarjima",
    "YouTube Chrome extension özbek",
    "xorijiy videolar özbek tilida",
    "xorijiy yangiliklar özbek tilida",
    "hujjatli filmlar özbek tilida",
    "dasturlaş darslari özbek tilida",
    "ovozli tarjimon YouTube",
    "uzbek voice dubbing",
    // Eski yozuvda qidiradiganlar uchun (o', g', sh, ch)
    "YouTube o'zbekcha dublyaj",
    "YouTube videolarni o'zbek tiliga tarjima qilish",
    "AI dublyaj o'zbek tilida",
    "xorijiy videolar o'zbek tilida",
    "hujjatli filmlar o'zbek tilida",
    "dasturlash darslari o'zbek tilida",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "uz_UZ",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google:
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
      "2c1hV2r923cszBwuc2CQ7LMWgV6ocL3RprzmGAwooBY",
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION || undefined,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="uz"
      suppressHydrationWarning
      className={`${nunito.variable} h-full antialiased motion-safe:scroll-smooth`}
    >
      <body
        suppressHydrationWarning
        className="flex min-h-full flex-col text-[17px] leading-normal font-medium selection:bg-lime selection:text-ground md:text-lg"
      >
        <script dangerouslySetInnerHTML={{ __html: DEVICE_SCRIPT }} />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
