import { after, NextRequest, NextResponse } from "next/server";
import { INSTALL_HREF, SITE_URL } from "@/lib/constants";
import { markOpened } from "@/lib/telegram/bot-stats";

/** Bot yuborgan havola: qayerda ochilganini sanab, Chrome do'koniga o'tkazadi. */

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const PHONE = /Mobi|Android|iPhone|iPad|iPod/i;
const ROBOT = /bot\b|crawl|spider|preview|facebookexternalhit/i;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const agent = request.headers.get("user-agent") || "";
  if (request.method === "GET" && UUID.test(token) && agent && !ROBOT.test(agent)) {
    after(() => markOpened(token, !PHONE.test(agent)));
  }
  return NextResponse.redirect(new URL(INSTALL_HREF, SITE_URL), {
    status: 302,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
