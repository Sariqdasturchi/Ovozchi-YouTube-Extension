import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/site/message-page";
import { BUTTON_PRIMARY, BUTTON_SOFT } from "@/components/site/styles";

export const metadata: Metadata = { title: "Sahifa topilmadi" };

export default function NotFound() {
  return (
    <MessagePage title="Bu sahifa topilmadi">
      <p className="max-w-[48ch] text-[19px]">
        Havola eskirgan yoki manzil notöğri yozilgan böliş mumkin.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className={BUTTON_PRIMARY}>
          Boş sahifa
        </Link>
        <Link href="/narxlar" className={BUTTON_SOFT}>
          Narxlar
        </Link>
      </div>
    </MessagePage>
  );
}
