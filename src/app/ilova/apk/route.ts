import { after, NextRequest, NextResponse } from "next/server";
import { ANDROID_APP } from "@/lib/android-app";
import { countDownload } from "@/lib/telegram/bot-stats";

/** Ilova faylining doimiy manzili: sanaydi va fayl turgan joyga o'tkazadi. */

const ROBOT = /bot\b|crawl|spider|preview|facebookexternalhit/i;

export async function GET(request: NextRequest) {
  const agent = request.headers.get("user-agent") || "";
  if (request.method === "GET" && agent && !ROBOT.test(agent)) after(countDownload);
  return NextResponse.redirect(ANDROID_APP.fileUrl, {
    status: 302,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
