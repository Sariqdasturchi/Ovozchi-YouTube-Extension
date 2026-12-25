import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/api/guard";

/** Admin so'rovini ADMIN_TOKEN bilan tekshiradi. null: ruxsat bor. */
export function denyUnlessAdmin(request: NextRequest): NextResponse | null {
  const expected = process.env.ADMIN_TOKEN?.trim() || "";
  if (expected.length < 24) {
    return NextResponse.json({ error: "ADMIN_TOKEN sozlanmagan." }, { status: 501 });
  }
  const ip = getClientIp(request);
  if (!checkRateLimit(`admin:${ip}`, 30, 60_000).ok) {
    return NextResponse.json({ error: "Juda köp uriniş." }, { status: 429 });
  }
  const given = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Kalit notöğri." }, { status: 401 });
  }
  return null;
}
