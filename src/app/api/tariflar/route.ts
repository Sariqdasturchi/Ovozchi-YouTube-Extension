import { NextResponse } from "next/server";
import { MINUTES_NOTE, getPlanCards } from "@/lib/billing/plan-cards";

/** Tariflar mobil ilova uchun: raqam o'zgarsa, yangi APK kerak bo'lmaydi. */
export async function GET() {
  const { free, premium, pro } = await getPlanCards();
  return NextResponse.json(
    { plans: [free, premium, pro], note: MINUTES_NOTE },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
  );
}
