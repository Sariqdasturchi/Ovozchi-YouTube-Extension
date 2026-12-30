import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/api/guard";
import { denyUnlessAdmin } from "@/lib/api/admin";
import { supabaseInsert, supabaseSelect } from "@/lib/supabase/rest";

/**
 * Ilovada tarjima boshlanmasa, ilova sababini shu yerga yuboradi
 * (supabase/ilova-xato.sql). Ismsiz: hisob, o'rnatish ID va IP saqlanmaydi.
 *   POST {code, videoId?, detail?, appVersion?, versionCode?, store?, os?, osVersion?, model?}
 *   GET  (admin, Bearer ADMIN_TOKEN) -> oxirgi 7 kun: kodlar bo'yicha soni va oxirgi 50 ta
 */

const NO_STORE = { "Cache-Control": "no-store" };
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  // Boshqaruv belgilarini olib tashlaymiz, uzunlikni cheklaymiz.
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
  return text || null;
}

function pick<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  // Bitta telefon bir ishga tushirishda ko'pi bilan 20 ta yuboradi; IP saqlanmaydi.
  if (!checkRateLimit(`ilova-xato:${ip}`, 30, 10 * 60_000).ok) {
    return NextResponse.json({ ok: false }, { status: 429, headers: NO_STORE });
  }
  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > 4000) {
    return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });
  }
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });
  }

  const code = clean(body.code, 40);
  if (!code || !/^[A-Za-z0-9_.:-]+$/.test(code)) {
    return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });
  }
  const videoId = typeof body.videoId === "string" && VIDEO_ID_RE.test(body.videoId) ? body.videoId : null;
  const versionCode =
    typeof body.versionCode === "number" && Number.isInteger(body.versionCode) && body.versionCode >= 0 && body.versionCode < 1e6
      ? body.versionCode
      : null;

  const row = {
    code,
    video_id: videoId,
    detail: clean(body.detail, 300),
    app_version: clean(body.appVersion, 20),
    version_code: versionCode,
    store: pick(body.store, ["apk", "play"] as const),
    os: pick(body.os, ["android", "ios"] as const),
    os_version: clean(body.osVersion, 20),
    model: clean(body.model, 60),
  };

  console.warn("[ovozchi-app-error]", JSON.stringify(row));
  try {
    await supabaseInsert("app_errors", row);
  } catch (err) {
    // Jadval hali yaratilmagan bo'lsa ham hisobot Vercel jurnalida qoladi.
    console.warn("[ovozchi-app-error] store failed:", err);
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

interface AppErrorRow {
  created_at: string;
  code: string;
  video_id: string | null;
  detail: string | null;
  app_version: string | null;
  version_code: number | null;
  store: string | null;
  os: string | null;
  os_version: string | null;
  model: string | null;
}

export async function GET(request: NextRequest) {
  const denied = denyUnlessAdmin(request);
  if (denied) return denied;
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  try {
    const rows = await supabaseSelect<AppErrorRow>(
      "app_errors",
      `select=created_at,code,video_id,detail,app_version,version_code,store,os,os_version,model&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=1000`
    );
    const byCode: Record<string, number> = {};
    for (const r of rows) byCode[r.code] = (byCode[r.code] ?? 0) + 1;
    return NextResponse.json({ total: rows.length, byCode, latest: rows.slice(0, 50) }, { headers: NO_STORE });
  } catch (err) {
    console.error("[ovozchi-app-error] list failed:", err);
    return NextResponse.json(
      { error: "Bazadan öqib bölmadi. ilova-xato.sql işga tuşirilganmi?" },
      { status: 500, headers: NO_STORE }
    );
  }
}
