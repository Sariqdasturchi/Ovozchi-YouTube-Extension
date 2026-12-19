import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";

export const metadata: Metadata = {
  title: "To‘lov",
  robots: { index: false, follow: false },
};

async function OrderNumber({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order } = await searchParams;
  if (!/^\d{1,12}$/.test(order || "")) return null;
  return <p className="mt-4 text-xs text-zinc-500">Buyurtma raqami: #{order}</p>;
}

/** Payme / Click to'lovdan keyin shu sahifaga qaytaradi. */
export default function PaymentReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090B] px-4 text-[#FAFAFA]">
      <main className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-white/[0.02] p-8 text-center">
        <div className="flex justify-center">
          <OvozchiLogo size={44} animated={false} />
        </div>
        <CheckCircle2 className="mx-auto mt-6 size-10 text-[#43B856]" />
        <h1 className="mt-4 font-display text-2xl font-semibold text-white">
          Rahmat!
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          To‘lov tasdiqlangach Premium yoki daqiqalar hisobingizga bir necha
          soniyada qo‘shiladi. Kengaytma oynasini ochib, tarifingizni
          tekshiring.
        </p>
        <Suspense fallback={null}>
          <OrderNumber searchParams={searchParams} />
        </Suspense>
        <p className="mt-4 text-xs text-zinc-500">
          Muammo bo‘lsa, buyurtma raqami bilan bizga yozing.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex h-11 items-center justify-center rounded-full bg-[#309B42] px-6 text-sm font-semibold text-white hover:bg-[#43B856]"
        >
          Bosh sahifa
        </Link>
      </main>
    </div>
  );
}
