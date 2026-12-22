import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Geologica, Unbounded } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import "./globals.css";

const geologica = Geologica({
  variable: "--font-geologica",
  subsets: ["latin", "latin-ext"],
});

// Faqat "Ovozchi" yozuvi uchun.
const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  weight: "600",
});

const TITLE = "Ovozchi — YouTube videolarini real vaqtda özbek tilida tinglang";
const DESCRIPTION =
  "Xorijiy YouTube videolarini, yangilik, hujjatli film, sayohat va darslarni, siz körayotgan paytda özbek tilida ovozlaştiradigan bepul Chrome kengaytmasi.";

export const viewport: Viewport = {
  themeColor: "#F4F7F1",
  colorScheme: "light",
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
      className={`${geologica.variable} ${unbounded.variable} h-full antialiased motion-safe:scroll-smooth`}
    >
      <body
        suppressHydrationWarning
        className="flex min-h-full flex-col text-[17px] leading-[1.55] selection:bg-leaf selection:text-white"
      >
        {children}
        <Analytics />
      </body>
    </html>
  );
}
