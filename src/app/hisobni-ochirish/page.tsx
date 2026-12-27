import type { Metadata } from "next";
import { ContactList, LegalPage } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Hisobni öçiriş",
  description: "Ovozchi hisobingizni va unga boğlangan ma’lumotlarni qanday öçirasiz.",
  alternates: { canonical: "/hisobni-ochirish" },
};

export default function DeleteAccountPage() {
  return (
    <LegalPage title="Hisobni öçiriş" updated="2026-yil 25-dekabr">
      <h2>Telefon ilovasida</h2>
      <ul>
        <li>Ovozchi ilovasini oçing va Profilga kiring.</li>
        <li>«Hisobni öçiriş»ni bosing va tasdiqlang.</li>
      </ul>
      <p>Hisob darhol öçadi va uni qaytarib bölmaydi.</p>
      <p>
        Tölov çekini yuborgan bölsangiz, u tekşirilguniça hisob öçmaydi.
        Tasdiqlangandan keyin qayta urinib köring.
      </p>

      <h2>Ilovasiz</h2>
      <p>
        Ovozchiga kirgan e-poçtangizdan bizga «Hisobimni öçiring» deb yozing:
      </p>
      <ContactList />

      <h2>Nimalar öçadi</h2>
      <ul>
        <li>e-poçta manzilingiz, ismingiz va profil rasmingiz havolasi;</li>
        <li>Premium muddati va qolgan daqiqalar;</li>
        <li>
          tölanmagan buyurtmalar va Telegram çatingizning hisobga boğlanişi;
        </li>
        <li>kunlik sarf hisobi.</li>
      </ul>

      <h2>Nimalar qoladi</h2>
      <ul>
        <li>
          tölangan buyurtmaning raqami, tarifi, summasi, holati va sanalari.
          Ular daromad hisobi uçun kerak. Hisobingiz, Telegram raqamingiz va
          izohlar ulardan olib taşlanadi;
        </li>
        <li>
          tölov çekini yuborgan bölsangiz, u administratorning Telegram çatida
          qoladi. Uni ham öçiriş uçun bizga yozing;
        </li>
        <li>
          Telegram botimizga yozgan bölsangiz, çat raqamingiz bot hisobida qoladi;
        </li>
        <li>kimga tegişli ekani yozilmagan umumiy statistika.</li>
      </ul>

      <section lang="en">
        <h2>Delete your account</h2>
        <p>
          In the Ovozchi app open Profile, tap «Hisobni öçiriş» and confirm. The
          account is deleted at once and cannot be restored. While a payment receipt
          you sent is being checked, the account cannot be deleted. Without the app,
          write to us from the email you signed in with, using the contacts
          above. We delete your email, name, profile picture link, subscription,
          remaining minutes, unpaid orders, the Telegram link and daily usage.
          For paid orders we keep only the order number, plan, amount, status and
          dates, with your account and Telegram ID removed. A payment receipt you sent stays in our administrator’s Telegram chat until you
          ask us to remove it, and your chat ID stays in the bot’s user count.
        </p>
      </section>
    </LegalPage>
  );
}
