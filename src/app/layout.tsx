import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Unbounded } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import "./globals.css";

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const TITLE = "Ovozchi — YouTube videolarini real vaqtda o‘zbek tilida tinglang";
const DESCRIPTION =
  "Xorijiy YouTube darsliklari, dasturlash kurslari va ma’ruzalarni real vaqtda tabiiy o‘zbek ovozida sinxron dublyaj qiluvchi bepul Chrome kengaytmasi.";

export const viewport: Viewport = {
  themeColor: "#309B42",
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
    "YouTube o'zbekcha dublyaj",
    "YouTube videolarni o'zbek tiliga tarjima qilish",
    "AI dublyaj o'zbek tilida",
    "real vaqtda video tarjima",
    "YouTube Chrome extension o'zbek",
    "dasturlash darslari o'zbek tilida",
    "ovozli tarjimon YouTube",
    "uzbek voice dubbing",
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
      className={`dark ${unbounded.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} h-full scroll-smooth antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-[#09090B] text-[#FAFAFA] selection:bg-[#309B42] selection:text-white"
      >
        {children}
        <Analytics />
      </body>
    </html>
  );
}
