import { NextRequest, NextResponse } from "next/server";
import { denyUnlessAdmin } from "@/lib/api/admin";
import { cleanTitle, getAdminVideos, setPopular, VIDEO_ID_RE } from "@/lib/popular";

/**
 * Haftaning ko'p tinglangan videolari (faqat admin, Bearer ADMIN_TOKEN).
 *   GET                                   -> {videos}
 *   POST {id, action, titleUz?}  action: "approve" | "hide"
 */

export const maxDuration = 60;
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const denied = denyUnlessAdmin(request);
  if (denied) return denied;
  try {
    return NextResponse.json({ videos: await getAdminVideos() }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin] popular list failed:", err);
    return NextResponse.json(
      { error: "Bazadan öqib bölmadi. mashhur-videolar.sql işga tuşirilganmi?" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const denied = denyUnlessAdmin(request);
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = String(body?.id ?? "");
  const action = String(body?.action ?? "");
  const titleUz = typeof body?.titleUz === "string" ? cleanTitle(body.titleUz) : "";
  if (!VIDEO_ID_RE.test(id) || !["approve", "hide"].includes(action)) {
    return NextResponse.json({ error: "Sörov notöğri." }, { status: 400 });
  }
  if (action === "approve" && !titleUz) {
    return NextResponse.json({ error: "Avval özbekça nomini yozing." }, { status: 400 });
  }
  try {
    await setPopular(id, {
      titleUz: titleUz || null,
      status: action === "approve" ? "approved" : "hidden",
    });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin] popular update failed:", err);
    return NextResponse.json({ error: "Bazaga yozib bölmadi." }, { status: 500 });
  }
}
