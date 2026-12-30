import type { Metadata } from "next";
import { ContactList, LegalPage } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Maxfiylik siyosati",
  description:
    "Ovozchi qaysi ma’lumotlarni oladi, qayerda saqlaydi va kimga uzatadi.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Maxfiylik siyosati" updated="2026-yil 31-dekabr">
      <p>
        Ovozchi faqat siz video pleyeridagi <strong>Ovozchi</strong> tugmasini
        bosganingizda işlaydi. Kengaytma YouTube&apos;da, Coursera, Udemy, TED va
        Vimeo saytlarida esa faqat siz har biriga alohida ruxsat bersangiz işlaydi. Quyida qaysi ma’lumot nima uçun kerakligi va
        qança saqlanişi yozilgan.
      </p>

      <h2>1. Dublyaj uçun olinadigan ma’lumotlar</h2>
      <ul>
        <li>videoning ID raqami, sarlavhasi va joriy vaqti;</li>
        <li>
          videoning subtitr matni, subtitr bölmasa videodan qisqa audio parça;
        </li>
        <li>siz tanlagan ovoz turi.</li>
      </ul>
      <p>
        Bir xil gapni qayta-qayta tarjima qilmaslik uçun subtitrning asl matni,
        özbekça tarjimasi va tayyor audiosi bazamizda{" "}
        <strong>muddatsiz saqlanadi</strong>. Bu yozuvlarda kim tinglagani
        körsatilmaydi: ular hisobingizga, qurilmangizga yoki IP manzilingizga
        boğlanmagan.
      </p>

      <h2>2. Limit va statistika</h2>
      <ul>
        <li>
          Kengaytma yoki ilova örnatilganda tasodifiy ID yaratiladi. Unga kunlik
          sarflangan vaqt va Ovozchidan kengaytmada yoki ilovada
          foydalanganingiz boğlanadi.
        </li>
        <li>
          IP manzilingiz bazada oçiq körinişda emas, xeş (qaytarib bölmaydigan
          kod) körinişida saqlanadi. Sörovlar sonini çeklaş uçun u server
          xotirasida vaqtinça turadi.
        </li>
        <li>
          Anonim statistika yuritamiz: video ID, ovoz turi va jumlalar soni.
        </li>
        <li>
          Haftaning köp tinglangan videolarini aniqlaş uçun har bir videoni neça
          kişi tinglaganini sanaymiz. Kim tinglagani yozilmaydi: örniga har bir
          videoda boşqaça böladigan xeş saqlanadi va u bir haftadan keyin
          öçiriladi.
        </li>
        <li>
          Qayta körgan gaplaringiz uçun daqiqa yeçmaslik maqsadida ularning
          xeşini saqlaymiz. Matnning özi ham, video ID ham bu yozuvda turmaydi.
          Video bir yil oçilmasa, yozuv öçiriladi.
        </li>
        <li>
          Telefon ilovasida tarjima boşlanmasa, ilova xato sababini yuboradi:
          xato turi, video ID, ilova va Android versiyasi, telefon modeli. Ism,
          email, hisob, örnatiş ID va IP manzil bu hisobotga qöşilmaydi. Hisobot
          30 kundan keyin öçiriladi.
        </li>
        <li>
          Saytga taşriflar cookie işlatmaydigan Vercel Analytics orqali
          hisoblanadi.
        </li>
        <li>
          Telegram botimizga yozsangiz, çat raqamingiz, yozgan vaqtingiz va bot
          yuborgan havolani telefonda yoki kompyuterda oçganingiz saqlanadi.
          Bu bot foydalanuvçilarini sanaş uçun kerak.
        </li>
      </ul>

      <h2>3. Google orqali kirsangiz</h2>
      <p>
        Premium uçun kiriş kerak. Bunda e-poçta manzilingiz, Google hisobingiz
        ID si, ismingiz va profil rasmingiz havolasi saqlanadi. Ularga obuna
        muddati va daqiqalar qoldiği boğlanadi. Google parolingizni,
        kontaktlaringizni va xatlaringizni köra olmaymiz.
      </p>

      <h2>4. Tölov qilsangiz</h2>
      <ul>
        <li>
          buyurtma raqami, tarif, summa, holati va sanasi bazada saqlanadi;
        </li>
        <li>
          Telegram çat raqamingiz Ovozchi hisobingizga boğlanadi, şunda bot
          natijani yoza oladi;
        </li>
        <li>
          yuborgan çekingiz, Telegram ismingiz va e-poçtangiz tölovni
          tekşiradigan administratorning Telegram çatiga boradi va öşa yerda
          qoladi.
        </li>
      </ul>
      <p>Karta raqamingizni kiritişni söramaymiz.</p>

      <h2>5. Ma’lumotlar kimga uzatiladi</h2>
      <ul>
        <li>
          <strong>Google Gemini:</strong> matn yoki audio parçani tarjima qiliş;
        </li>
        <li>
          <strong>Groq (Whisper):</strong> subtitrsiz videoda nutqni matnga
          aylantiriş;
        </li>
        <li>
          <strong>Microsoft Edge TTS, ElevenLabs va VoiceLab:</strong> özbekça ovoz yaratiş;
        </li>
        <li>
          <strong>Supabase:</strong> baza va Google orqali kiriş;
        </li>
        <li>
          <strong>Vercel:</strong> sayt va server joylaşgan xizmat;
        </li>
        <li>
          <strong>Telegram:</strong> havola va tölov boti.
        </li>
      </ul>
      <p>
        Ma’lumotlaringizni sotmaymiz va reklama tarmoqlariga bermaymiz. Brauzer
        tarixi, YouTube hisobingiz, parollar va cookie fayllar yiğilmaydi.
      </p>

      <h2>6. Brauzerda saqlanadigan narsalar</h2>
      <p>
        Tanlangan ovoz va fon balandligi brauzer sozlamalarida, tasodifiy ID va
        kiriş ma’lumoti kengaytmaning öz xotirasida turadi. Kengaytmani öçirsangiz,
        ular ham öçadi. Saytda Telegram tugmasini bosganingiz bir marta sanalişi
        uçun brauzeringizda bitta belgi qoladi.
      </p>
      <ul>
        <li>
          <strong>storage</strong> ruxsati: sozlamalarni eslab qoliş;
        </li>
        <li>
          <strong>identity</strong> ruxsati: siz bosganingizda Google kiriş
          oynasini oçiş;
        </li>
        <li>
          <strong>youtube.com:</strong> pleyerga özbekça ovoz qöşiş;
        </li>
        <li>
          <strong>ovozchi.uz:</strong> dublyaj serveriga ulaniş.
        </li>
      </ul>

      <h2>7. Ma’lumotni öçiriş va savollar</h2>
      <p>
        Telefon ilovasida: Profil → «Hisobni öçiriş». Ilovasiz öçiriş yöli{" "}
        <a href="/hisobni-ochirish">bu sahifada</a> yozilgan. Tölangan
        buyurtmalarning tarifi, summasi va sanasi daromad hisobi uçun ismsiz
        saqlanadi. Tölov çekingiz tekşirilayotgan bölsa, hisob tekşiruvdan
        keyin öçiriladi. Savollar uçun:
      </p>
      <ContactList />

      <section lang="en">
        <h2>English summary</h2>
        <p>
          Ovozchi runs only after the user presses the Ovozchi button in the
          video player. The extension works on YouTube and, only after the user
          allows each site, on Coursera, Udemy, TED and Vimeo. It sends the video ID, title, playback position and the
          caption text (or a short audio segment when there are no captions) to
          our server to create Uzbek voice dubbing.
        </p>
        <p>
          The original caption text, its translation and the generated audio are
          stored without a time limit so the same sentence is not processed
          twice. These records are not linked to a user, device or IP address. A
          random install ID and a hashed IP address are stored with daily usage
          to apply limits. To count our users we also note whether that ID or
          account uses the extension or the Android app. We also keep anonymous usage counts (video ID, voice,
          number of sentences). To find the most listened videos of the week we
          count listeners per video using a hash that is different for every
          video, so it does not show who listened or what else they watched.
          These hashes are deleted once they are older than a week. If dubbing cannot start in the phone app, the app sends an error report (error type, video ID, app and Android version, phone model) without any name, email, account, install ID or IP address; reports are deleted after 30 days.
        </p>
        <p>
          If the user signs in with Google, we store their email address, Google
          account ID, name and profile picture link, together with subscription
          status. If the user pays, we store the order and their Telegram chat
          ID, and the receipt they send is forwarded to our administrator on
          Telegram.
        </p>
        <p>
          Processors: Google Gemini (translation), Groq Whisper
          (speech-to-text), Microsoft Edge TTS, ElevenLabs and VoiceLab (speech synthesis),
          Supabase (database and sign-in), Vercel (hosting and cookieless
          analytics) and Telegram (payment bot). We do not collect browsing
          history, passwords or cookies, and we never sell user data. To delete
          your account data, use Profile → «Hisobni öçiriş» in the mobile app or
          see <a href="/hisobni-ochirish">the account deletion page</a>. The plan,
          amount and dates of paid orders are kept without your identity.
          An account cannot be deleted while its payment is being checked.
        </p>
      </section>
    </LegalPage>
  );
}
