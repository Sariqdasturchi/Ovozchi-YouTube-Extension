import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";

export const metadata: Metadata = {
  title: "Maxfiylik siyosati",
  description:
    "Ovozchi Chrome kengaytmasi va veb-platformasining maxfiylik siyosati hamda foydalanuvçi ma’lumotlarini himoya qiliş qoidalari.",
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
            Boş sahifaga qaytiş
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
          Oxirgi yangilaniş: 2026-yil 16-dekabr
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-zinc-300">
          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              1. Qaysi ma’lumotlar qayta işlanadi?
            </h2>
            <p>
              Ovozchi Chrome kengaytmasi faqat siz YouTube pleyeridagi{" "}
              <strong className="text-white">Ovozchi</strong> tugmasini
              bosganingizda faollaşadi. Dublyaj yaratiş uçun quyidagi
              minimal texnik ma’lumotlar serverimizga yuboriladi:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>
                Siz tomoşa qilayotgan YouTube videosining ID raqami, sarlavhasi
                va joriy vaqt belgisi (timestamp);
              </li>
              <li>
                Videodagi subtitr matni yoki (subtitr bölmaganda) qisqa
                audio parça — faqat uni özbek tiliga tarjima qiliş va
                ovoz sintez qiliş uçun;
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
              Dublyaj yaratiş uçun serverimiz yuqoridagi ma’lumotlarni
              quyidagi xizmatlarga yuboradi. Ular faqat tarjima va ovoz yaratiş
              uçun işlatiladi:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>Google Gemini — matn yoki audio parçani tarjima qiliş;</li>
              <li>
                Groq (Whisper) — subtitri yöq videolarda nutqni matnga
                aylantiriş;
              </li>
              <li>Microsoft Edge TTS yoki VoiceLab — özbekça ovoz yaratiş.</li>
            </ul>
            <p>
              Serverimiz ma’lumotlarni faqat qisqa muddat xotirada (keş)
              saqlaydi va sörovlarni çeklaş (rate limit) uçun IP
              manzilingizdan vaqtinça foydalanadi.
            </p>
            <p>
              Xizmatni yaxşilaş uçun anonim statistika yuritamiz: qaysi
              video (YouTube ID), qaysi ovoz va neçta jumla dublyaj
              qilingani. Unda IP manzil, brauzer ma’lumoti yoki subtitr matni
              saqlanmaydi. Sayt taşriflari esa cookie işlatmaydigan Vercel
              Analytics orqali umumiy holda hisoblanadi.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              3. Tarif limiti va Google orqali kiriş
            </h2>
            <p>
              Bepul tarif limitini hisoblaş uçun kengaytma örnatilganda
              tasodifiy anonim ID yaratiladi. Har bir sörov bilan şu ID
              yuboriladi. Serverda IP manzilingiz oçiq holda emas, faqat
              tuzli xeş körinişida saqlanadi. Bunga kunlik sarflangan
              daqiqalar soni boğlanadi.
            </p>
            <p>
              Premium uçun Google orqali kirsangiz, Supabase Auth xizmatida
              e-poçta manzilingiz va Google hisobingiz ID si saqlanadi. Bu
              obuna va daqiqa qoldiğini sizga boğlaş uçun kerak. Biz
              Google parolingizni, kontaktlaringizni yoki boşqa
              ma’lumotlaringizni olmaymiz.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              4. Nimalar yiğilmaydi?
            </h2>
            <p>
              Ovozchi brauzer tarixingizni, YouTube akkaunt
              ma’lumotlaringizni, parollarni, cookie fayllarni yoki şaxsiy
              xabarlaringizni yiğmaydi va saqlamaydi. Ma’lumotlar
              reklama tarmoqlariga yoki uçinçi tomon brokerlariga sotilmaydi.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-lg font-medium text-white">
              5. Ruxsatlar (Chrome permissions)
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>
                <strong className="text-zinc-200">storage</strong> — tanlangan
                ovoz va fon balandligi sozlamalarini eslab qoliş uçun;
              </li>
              <li>
                <strong className="text-zinc-200">identity</strong> — faqat siz
                «Google bilan kiriş» tugmasini bosganingizda kiriş oynasini
                oçiş uçun;
              </li>
              <li>
                <strong className="text-zinc-200">youtube.com</strong> — video
                pleyerga sinxron özbekça audio qatlamini qöşiş
                uçun;
              </li>
              <li>
                <strong className="text-zinc-200">ovozchi.uz</strong> — dublyaj
                yaratuvçi Ovozchi serveriga ulaniş uçun.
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
