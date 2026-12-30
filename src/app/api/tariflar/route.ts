import { NextResponse } from "next/server";
import { MINUTES_NOTE, getPlanCards, type PlanCard } from "@/lib/billing/plan-cards";

/** Hozirgi APK Pro'ni sotolmaydi: "Nega hali yopiq?" ostida shu matn chiqadi. */
const inAppPro = (pro: PlanCard): PlanCard => ({
  ...pro,
  available: false,
  badge: "Saytda",
  unavailableReason: "Ilovada hali sotilmaydi. Uni ovozchi.uz/narxlar sahifasidan olasiz.",
});

/** Tariflar mobil ilova uchun: raqam o'zgarsa, yangi APK kerak bo'lmaydi. */
export async function GET() {
  const { free, premium, pro } = await getPlanCards();
  return NextResponse.json(
    { plans: [free, premium, inAppPro(pro)], note: MINUTES_NOTE },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
  );
}
