import type { Metadata } from "next";
import { AdminPayments } from "./admin-payments";

export const metadata: Metadata = {
  title: "Tölovlar (admin)",
  robots: { index: false, follow: false },
};

export default function AdminPaymentsPage() {
  return (
    <div className="dark min-h-screen bg-[#09090B] text-base [color-scheme:dark] px-4 py-10 text-[#FAFAFA]">
      <main className="mx-auto w-full max-w-3xl">
        <h1 className="text-2xl font-semibold">Qölda tölovlar</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Pul kartangizga yoki hamyoningizga tuşganini tekşiring, keyin buyurtmani
          tasdiqlang. Premium foydalanuvçiga darhol beriladi.
        </p>
        <AdminPayments />
      </main>
    </div>
  );
}
