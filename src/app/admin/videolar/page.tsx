import type { Metadata } from "next";
import { AdminVideos } from "./admin-videos";

export const metadata: Metadata = {
  title: "Videolar (admin)",
  robots: { index: false, follow: false },
};

export default function AdminVideosPage() {
  return (
    <div className="min-h-screen px-4 py-10 text-base">
      <main className="mx-auto w-full max-w-3xl">
        <h1 className="text-3xl font-black tracking-[-0.03em]">Haftaning videolari</h1>
        <p className="mt-2 text-sm text-soft">
          Oxirgi 7 kunda eng köp odam tinglagan videolar. Ilovada faqat siz
          tasdiqlaganlari çiqadi, özgariş 10 daqiqagaça körinadi.
        </p>
        <AdminVideos />
      </main>
    </div>
  );
}
