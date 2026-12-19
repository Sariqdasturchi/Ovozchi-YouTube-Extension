import { NextRequest, NextResponse } from "next/server";
import {
  ApiError,
  corsHeaders,
  guardJsonRequest,
  handleRouteError,
} from "@/lib/api/guard";
import { supabaseRpc } from "@/lib/supabase/rest";
import { resolveIdentity } from "@/lib/billing/quota";
import { notifyManualClaim } from "@/lib/telegram/admin-bot";

/**
 * Xaridor kartaga o'tkazgach "To'ladim"ni bosadi. Ixtiyoriy chek rasmi
 * (data:image/...;base64) saqlanmaydi, to'g'ridan-to'g'ri adminning
 * Telegramiga yuboriladi.
 */

const MAX_RECEIPT_BYTES = 1_500_000;

type ClaimInfo = {
  id: number;
  product: string;
  status: string;
  amountUzs: number;
  payAmountUzs: number | null;
  email: string | null;
};

function decodeReceipt(value: unknown): { bytes: Buffer; type: string } | null {
  if (typeof value !== "string" || !value) return null;
  const m = value.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new ApiError("BAD_REQUEST", "Chek rasm (JPG, PNG yoki WEBP) bo'lishi kerak.", 400);
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_RECEIPT_BYTES) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "Chek rasmi juda katta.", 413);
  }
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const png = bytes.subarray(0, 4).toString("hex") === "89504e47";
  const webp = bytes.subarray(8, 12).toString("ascii") === "WEBP";
  if (!jpeg && !png && !webp) {
    throw new ApiError("BAD_REQUEST", "Chek rasmi o'qilmadi.", 400);
  }
  return { bytes, type: m[1] };
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request, "POST, OPTIONS"),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await guardJsonRequest<{ orderId?: unknown; receipt?: unknown }>(request, {
      routeKey: "billing-manual-claim",
      maxBodyBytes: 2_100_000,
      ratePerMinute: 6,
    });
    const orderId = Number(body.orderId);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      throw new ApiError("BAD_REQUEST", "Buyurtma raqami noto'g'ri.", 400);
    }
    const receipt = decodeReceipt(body.receipt);

    const identity = await resolveIdentity(request);
    if (!identity.userId) {
      throw new ApiError("BAD_REQUEST", "Google orqali kiring.", 401);
    }
    const info = await supabaseRpc<ClaimInfo | null>("ovozchi_manual_claim", {
      p_user: identity.userId,
      p_order: orderId,
    });
    if (!info) throw new ApiError("BAD_REQUEST", "Buyurtma topilmadi.", 404);

    let notified = false;
    if (info.status === "pending") {
      notified = await notifyManualClaim({
        orderId: info.id,
        payAmountUzs: info.payAmountUzs ?? info.amountUzs,
        product: info.product,
        email: info.email,
        receipt,
      });
    }
    return NextResponse.json(
      { ok: true, status: info.status, notified },
      { headers: { ...corsHeaders(request, "POST, OPTIONS"), "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleRouteError(request, err);
  }
}
