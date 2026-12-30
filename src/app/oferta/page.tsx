import type { Metadata } from "next";
import Link from "next/link";
import { ContactList, LegalPage } from "@/components/site/legal";
import { LIMITS, PRODUCTS, PROMO, formatUzs, type ProductId } from "@/lib/billing/plans";
import { REFUND_RULE } from "@/lib/billing/refund";

export const metadata: Metadata = {
  title: "Ommaviy oferta",
  description:
    "Ovozchi xizmatidan foydalaniş şartlari, tölov tartibi va pulni qaytariş qoidasi.",
  alternates: { canonical: "/oferta" },
};

const minutes = (seconds: number) => Math.round(seconds / 60);

function Price({ id }: { id: ProductId }) {
  return (
    <span className="whitespace-nowrap">
      {formatUzs(PRODUCTS[id].priceUzs)}
    </span>
  );
}

export default function OfferPage() {
  return (
    <LegalPage title="Ommaviy oferta" updated="2026-yil 27-dekabr">
      <p>
        Bu hujjat Ovozchi xizmatidan foydalaniş va pullik tariflarni sotib oliş
        şartlarini belgilaydi. Tölov qilsangiz, şu şartlarga rozi bölgan
        hisoblanasiz.
      </p>

      <h2>1. Xizmat nima beradi</h2>
      <p>
        Ovozchi YouTube videolarini özbek tiliga avtomatik tarjima qilib,
        ovozlaştiradigan brauzer kengaytmasi. Tarjima va ovozni sun’iy intellekt
        yaratadi, şuning uçun xatolar böliş mumkin.
      </p>

      <h2>2. Tariflar va narxlar</h2>
      <ul>
        <li>
          <strong>Bepul:</strong> kuniga {minutes(LIMITS.freeDailySeconds)}{" "}
          daqiqa, bir kalendar oyda jami {minutes(LIMITS.freeMonthlySeconds)}{" "}
          daqiqa, Sardor va Madina ovozi.
        </li>
        <li>
          <strong>Premium:</strong>{" "}
          <Price id="premium_month" /> oyiga yoki{" "}
          <Price id="premium_year" /> yiliga. Oyiga{" "}
          {minutes(LIMITS.premiumMonthlyNaturalSeconds)} daqiqa tabiiy ovoz,
          Sardor va Madina ovozi bilan birga jami{" "}
          {minutes(LIMITS.premiumMonthlyTotalSeconds)} daqiqa.
          Bu tugasa, dublyaj yangi oylik davr boşlanguniça töxtaydi. Bu şartdan
          oldin tölaganlar uçun sotib olgan paytdagi şart tölangan muddat
          tugaguniça saqlanadi.
        </li>
        <li>
          <strong>Pro:</strong> <Price id="pro_month" /> oyiga. Oyiga{" "}
          {minutes(LIMITS.proMonthlyNaturalSeconds)} daqiqa tabiiy ovoz, Sardor
          va Madina ovozi bilan birga jami {minutes(LIMITS.proMonthlyTotalSeconds)}{" "}
          daqiqa. Premium vaqtida olinsa, Pro darhol boşlanadi, Premiumning
          qolgan kunlari undan keyin davom etadi.
        </li>
        <li>
          <strong>Aksiya:</strong> oylik Premiumni birinçi {PROMO.buyers}{" "}
          xaridor birinçi oy uçun{" "}
          <span className="whitespace-nowrap">{formatUzs(PROMO.priceUzs)}</span>
          ga oladi. Har kimga bir marta, keyingi oylar odatdagi narxda.
        </li>
        <li>
          <strong>Qöşimça paketlar:</strong> 30 daqiqa{" "}
          <Price id="pack_30" />, 100 daqiqa{" "}
          <Price id="pack_100" />. Muddati yöq, Premium yoki Pro
          faol paytda işlatiladi.
        </li>
      </ul>
      <p>
        Narx özgarsa, u faqat keyingi tölovlarga tegişli böladi. Tölangan muddat
        eski narxda davom etadi. 2026-yil 24-dekabrgaça sotib olingan Premiumda
        muddat tugaguniça eski şart qoladi: Sardor va Madina ovozi kuniga{" "}
        {minutes(LIMITS.legacyPremiumDailyEdgeSeconds)} daqiqagaça.
      </p>

      <h2>3. Tölov va xizmatni yoqiş</h2>
      <p>
        Tölov Telegram bot orqali amalga oşiriladi: tarifni tanlaysiz, bot
        körsatgan kartaga pul ötkazasiz va çekni yuborasiz. Çek qölda
        tekşiriladi. Tasdiqlangaç, Premium yoki daqiqalar Google hisobingizga
        qöşiladi va bot xabar beradi.
      </p>
      <p>
        Obuna avtomatik uzaymaydi. Muddat tugasa, hisob bepul tarifga ötadi va
        kartangizdan pul yeçilmaydi.
      </p>

      <h2 id="qaytarish">4. Pulni qaytariş</h2>
      <p>{REFUND_RULE}</p>
      <p>
        Qaytariş uçun buyurtma raqami yoki tölov çekini pastdagi manzillardan
        biriga yuboring. Pul tölov qilingan kartaga qaytariladi, tegişli
        Premium yoki daqiqalar esa hisobdan olib taşlanadi.
      </p>

      <h2>5. Foydalaniş qoidalari</h2>
      <ul>
        <li>Bitta obuna bitta kişi uçun. Hisobni sotiş mumkin emas.</li>
        <li>
          Limitlarni aylanib ötiş yoki serverga avtomatik sörov yuboriş
          mumkin emas.
        </li>
        <li>
          Videolarning mualliflik huquqi ularning egalarida qoladi. Dublyaj
          şaxsiy tomoşa uçun.
        </li>
      </ul>

      <h2>6. Çeklovlar</h2>
      <p>
        Xizmat YouTube va boşqa uçinçi tomon xizmatlariga boğliq. Ular
        işlamay qolsa, dublyaj vaqtinça töxtaşi mumkin. Tarjimadagi xato uçun
        muhim qaror qabul qilişdan oldin asl manbani tekşiring.
      </p>

      <h2>7. Şaxsiy ma’lumotlar</h2>
      <p>
        Qaysi ma’lumotlar yiğilişi va qayerda saqlanişi{" "}
        <Link href="/privacy">Maxfiylik siyosatida</Link> yozilgan.
      </p>

      <h2>8. Aloqa</h2>
      <p>Savol, şikoyat va qaytariş sörovlari uçun:</p>
      <ContactList />
    </LegalPage>
  );
}
