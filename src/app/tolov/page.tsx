import { Suspense } from "react";
import type { Metadata } from "next";
import { MessagePage } from "@/components/site/message-page";
import { BUTTON_PRIMARY } from "@/components/site/styles";
import { CONTACT } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Tölov",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ order?: string | string[] }>;

async function OrderNumber({ searchParams }: { searchParams: SearchParams }) {
  const { order } = await searchParams;
  if (typeof order !== "string" || !/^\d{1,12}$/.test(order)) return null;
  return (
    <p className="rounded-[12px] bg-tint px-4 py-2.5 font-semibold text-ink">
      Buyurtma raqami: {order}
    </p>
  );
}

/**
 * Payme / Click to'lovdan keyin shu sahifaga qaytaradi. Sahifa kim kirganini
 * bilmaydi, shuning uchun to'lov o'tganini tasdiqlamaydi: holat kengaytmada.
 */
export default function PaymentReturnPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <MessagePage title="Tölov holatini tekşiring">
      <p className="max-w-[52ch] text-[19px]">
        Kengaytma oynasini oçing. Tölov tasdiqlangan bölsa, Premium yoki
        daqiqalar u yerda körinadi.
      </p>
      <Suspense fallback={null}>
        <OrderNumber searchParams={searchParams} />
      </Suspense>
      <p className="max-w-[52ch]">
        Körinmasa, buyurtma raqami bilan bizga yozing yoki{" "}
        <a
          href={CONTACT.phoneHref}
          className="whitespace-nowrap text-leaf underline underline-offset-4"
        >
          {CONTACT.phoneLabel}
        </a>{" "}
        raqamiga qönğiroq qiling.
      </p>
      <a
        href={CONTACT.telegramUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={BUTTON_PRIMARY}
      >
        Telegram’da yoziş
      </a>
    </MessagePage>
  );
}
