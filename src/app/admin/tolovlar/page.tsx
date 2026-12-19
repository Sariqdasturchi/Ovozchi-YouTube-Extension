import type { Metadata } from "next";
import { AdminPayments } from "./admin-payments";

export const metadata: Metadata = {
  title: "To‘lovlar (admin)",
  robots: { index: false, follow: false },
};

export default function AdminPaymentsPage() {
  return (
    <div className="min-h-screen bg-[#09090B] px-4 py-10 text-[#FAFAFA]">
      <main className="mx-auto w-full max-w-3xl">
        <h1 className="font-display text-2xl font-semibold">Qo‘lda to‘lovlar</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Pul kartangizga yoki hamyoningizga tushganini tekshiring, keyin buyurtmani
          tasdiqlang. Premium foydalanuvchiga darhol beriladi.
        </p>
        <AdminPayments />
      </main>
    </div>
  );
}
