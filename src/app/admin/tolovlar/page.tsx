import type { Metadata } from "next";
import { AdminPayments } from "./admin-payments";

export const metadata: Metadata = {
  title: "Tölovlar (admin)",
  robots: { index: false, follow: false },
};

export default function AdminPaymentsPage() {
  return (
    <div className="min-h-screen px-4 py-10 text-base">
      <main className="mx-auto w-full max-w-3xl">
        <h1 className="text-3xl font-black tracking-[-0.03em]">Qölda tölovlar</h1>
        <p className="mt-2 text-sm text-soft">
          Pul kartangizga yoki hamyoningizga tuşganini tekşiring, keyin buyurtmani
          tasdiqlang. Premium foydalanuvçiga darhol beriladi.
        </p>
        <AdminPayments />
      </main>
    </div>
  );
}
