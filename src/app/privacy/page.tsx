import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";

export const metadata: Metadata = {
  title: "Maxfiylik siyosati",
  description:
    "Ovozchi Chrome kengaytmasi va veb-platformasining maxfiylik siyosati hamda foydalanuvchi ma’lumotlarini himoya qilish qoidalari.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA]">
      <header className="border-b border-white/[0.07] bg-[#09090B]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <OvozchiLogo size={30} animated={false} />
            <span className="font-display text-base font-semibold tracking-tight text-white">
              Ovozchi
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            Bosh sahifaga qaytish
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-xs font-medium tracking-widest text-[#43B856] uppercase">
          Privacy Policy
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Maxfiylik siyosati
        </h1>
        <p className="mt-3 text-sm text-zinc-400">
          Oxirgi yangilanish: 2026-yil 16-dekabr
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-zinc-300">
          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              1. Qaysi ma’lumotlar qayta ishlanadi?
            </h2>
            <p>
              Ovozchi Chrome kengaytmasi faqat siz YouTube pleyeridagi{" "}
              <strong className="text-white">Ovozchi</strong> tugmasini
              bosganingizda faollashadi. Dublyaj yaratish uchun quyidagi
              minimal texnik ma’lumotlar serverimizga yuboriladi:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>
                Siz tomosha qilayotgan YouTube videosining ID raqami, sarlavhasi
                va joriy vaqt belgisi (timestamp);
              </li>
              <li>
                Videodagi subtitr matni yoki (subtitr bo‘lmaganda) qisqa
                audio parcha — faqat uni o‘zbek tiliga tarjima qilish va
                ovoz sintez qilish uchun;
              </li>
              <li>
                Siz tanlagan ovoz turi va fon ovozi (ducking) sozlamasi —
                brauzeringizning{" "}
                <code className="text-zinc-200">chrome.storage.sync</code>{" "}
                xotirasida mahalliy saqlanadi.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              2. Ma’lumotlar qaysi xizmatlarga uzatiladi?
            </h2>
            <p>
              Dublyaj yaratish uchun serverimiz yuqoridagi ma’lumotlarni
              quyidagi xizmatlarga yuboradi. Ular faqat tarjima va ovoz yaratish
              uchun ishlatiladi:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>Google Gemini — matn yoki audio parchani tarjima qilish;</li>
              <li>
                Groq (Whisper) — subtitri yo‘q videolarda nutqni matnga
                aylantirish;
              </li>
              <li>Microsoft Edge TTS yoki VoiceLab — o‘zbekcha ovoz yaratish.</li>
            </ul>
            <p>
              Serverimiz ma’lumotlarni faqat qisqa muddat xotirada (kesh)
              saqlaydi va so‘rovlarni cheklash (rate limit) uchun IP
              manzilingizdan vaqtincha foydalanadi.
            </p>
            <p>
              Xizmatni yaxshilash uchun anonim statistika yuritamiz: qaysi
              video (YouTube ID), qaysi ovoz va nechta jumla dublyaj
              qilingani. Unda IP manzil, brauzer ma’lumoti yoki subtitr matni
              saqlanmaydi. Sayt tashriflari esa cookie ishlatmaydigan Vercel
              Analytics orqali umumiy holda hisoblanadi.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              3. Tarif limiti va Google orqali kirish
            </h2>
            <p>
              Bepul tarif limitini hisoblash uchun kengaytma o‘rnatilganda
              tasodifiy anonim ID yaratiladi. Har bir so‘rov bilan shu ID
              yuboriladi. Serverda IP manzilingiz ochiq holda emas, faqat
              tuzli xesh ko‘rinishida saqlanadi. Bunga kunlik sarflangan
              daqiqalar soni bog‘lanadi.
            </p>
            <p>
              Premium uchun Google orqali kirsangiz, Supabase Auth xizmatida
              e-pochta manzilingiz va Google hisobingiz ID si saqlanadi. Bu
              obuna va daqiqa qoldig‘ini sizga bog‘lash uchun kerak. Biz
              Google parolingizni, kontaktlaringizni yoki boshqa
              ma’lumotlaringizni olmaymiz.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              4. Nimalar yig‘ilmaydi?
            </h2>
            <p>
              Ovozchi brauzer tarixingizni, YouTube akkaunt
              ma’lumotlaringizni, parollarni, cookie fayllarni yoki shaxsiy
              xabarlaringizni yig‘maydi va saqlamaydi. Ma’lumotlar
              reklama tarmoqlariga yoki uchinchi tomon brokerlariga sotilmaydi.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              5. Ruxsatlar (Chrome permissions)
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>
                <strong className="text-zinc-200">storage</strong> — tanlangan
                ovoz va fon balandligi sozlamalarini eslab qolish uchun;
              </li>
              <li>
                <strong className="text-zinc-200">identity</strong> — faqat siz
                «Google bilan kirish» tugmasini bosganingizda kirish oynasini
                ochish uchun;
              </li>
              <li>
                <strong className="text-zinc-200">youtube.com</strong> — video
                pleyerga sinxron o‘zbekcha audio qatlamini qo‘shish
                uchun;
              </li>
              <li>
                <strong className="text-zinc-200">ovozchi.uz</strong> — dublyaj
                yaratuvchi Ovozchi serveriga ulanish uchun.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-2">
            <h2 className="font-display text-base font-medium text-white">
              English Summary (Chrome Web Store Compliance)
            </h2>
            <p className="text-xs leading-relaxed text-zinc-400">
              Ovozchi only runs on YouTube when explicitly activated by the
              user. It sends only the active video ID, title, playback position,
              and caption/audio segment to Ovozchi’s backend strictly to
              generate real-time Uzbek voice dubbing. To do so, this data is
              processed by Google Gemini (translation), Groq Whisper
              (speech-to-text for videos without captions) and Microsoft Edge
              TTS or VoiceLab (speech synthesis). The server keeps data only
              in a short-lived in-memory cache and uses the IP address
              temporarily for rate limiting. User preferences (voice
              selection and background volume) are stored locally via{" "}
              <code>chrome.storage.sync</code>. Ovozchi does not collect
              browsing history, personal credentials, or personally identifiable
              information, and never sells user data to third parties.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
