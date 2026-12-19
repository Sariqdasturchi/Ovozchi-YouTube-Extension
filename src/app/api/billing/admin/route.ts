import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/api/guard";
import { supabaseRpc } from "@/lib/supabase/rest";
import { siteUrl } from "@/lib/billing/payments";
import { notifyBuyer, telegramConfig, tg, webhookSecret } from "@/lib/telegram/admin-bot";

/**
 * Qo'lda to'lovlarni boshqarish (faqat admin).
 *   GET  ?status=pending|paid|cancelled|all  -> buyurtmalar ro'yxati
 *   POST {orderId, action: "confirm"|"cancel", note?}
 *   POST {action: "setup-telegram"} -> bot webhook'ini ulaydi va sinov xabari yuboradi
 * Sarlavha: Authorization: Bearer <ADMIN_TOKEN> (kamida 24 belgi).
 */

function authorized(request: NextRequest): NextResponse | null {
  const expected = process.env.ADMIN_TOKEN?.trim() || "";
  if (expected.length < 24) {
    return NextResponse.json({ error: "ADMIN_TOKEN sozlanmagan." }, { status: 501 });
  }
  const ip = getClientIp(request);
  if (!checkRateLimit(`admin:${ip}`, 30, 60_000).ok) {
    return NextResponse.json({ error: "Juda ko'p urinish." }, { status: 429 });
  }
  const given = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Kalit noto'g'ri." }, { status: 401 });
  }
  return null;
}

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const denied = authorized(request);
  if (denied) return denied;
  const status = request.nextUrl.searchParams.get("status") || "pending";
  if (!["pending", "paid", "cancelled", "all"].includes(status)) {
    return NextResponse.json({ error: "Noto'g'ri holat." }, { status: 400 });
  }
  try {
    const orders = await supabaseRpc<unknown[]>("ovozchi_manual_list", {
      p_status: status === "all" ? null : status,
    });
    return NextResponse.json({ orders }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin] list failed:", err);
    return NextResponse.json({ error: "Bazadan o'qib bo'lmadi." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = authorized(request);
  if (denied) return denied;
  let body: { orderId?: unknown; action?: unknown; note?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const action = String(body.action || "");
  if (action === "setup-telegram") return setupTelegram();
  const orderId = Number(body.orderId);
  if (!Number.isSafeInteger(orderId) || orderId <= 0 || !["confirm", "cancel"].includes(action)) {
    return NextResponse.json({ error: "So'rov noto'g'ri." }, { status: 400 });
  }
  const note = typeof body.note === "string" ? body.note.slice(0, 120) : null;
  try {
    const out = await supabaseRpc<{
      ok: boolean;
      message: string;
      chatId?: number | null;
      product?: string;
    }>("ovozchi_manual_set", {
      p_order: orderId,
      p_action: action,
      p_note: note,
    });
    await notifyBuyer(out, action as "confirm" | "cancel", orderId);
    return NextResponse.json(out, { status: out.ok ? 200 : 409, headers: NO_STORE });
  } catch (err) {
    console.error("[admin] update failed:", err);
    return NextResponse.json({ error: "Bazaga yozib bo'lmadi." }, { status: 500 });
  }
}

async function setupTelegram() {
  const config = telegramConfig();
  const secret = webhookSecret();
  if (!config || !secret) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID va TELEGRAM_WEBHOOK_SECRET (kamida 24 belgi) kerak.",
      },
      { status: 400 }
    );
  }
  const hook = await tg("setWebhook", {
    url: `${siteUrl()}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ["callback_query", "message"],
    drop_pending_updates: true,
  });
  if (!hook.ok) {
    return NextResponse.json(
      { ok: false, message: `Webhook ulanmadi: ${hook.description || "xato"}` },
      { status: 502 }
    );
  }
  const test = await tg("sendMessage", {
    chat_id: config.chatId,
    text: "✅ Ovozchi to'lov boti ulandi. Yangi to'lovlar shu yerga keladi.",
  });
  return NextResponse.json({
    ok: test.ok,
    message: test.ok
      ? "Bot ulandi, Telegram'ga sinov xabari yuborildi."
      : `Webhook ulandi, lekin xabar yuborilmadi: ${test.description || ""}. Botga /start yozganmisiz?`,
  });
}
