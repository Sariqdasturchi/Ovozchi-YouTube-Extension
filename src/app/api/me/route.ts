import { NextRequest, NextResponse } from "next/server";
import {
  ApiError,
  checkRateLimit,
  corsHeaders,
  getClientIp,
  handleRouteError,
  isOriginAllowed,
  RateLimitError,
} from "@/lib/api/guard";
import { getQuotaStatus, resolveIdentity } from "@/lib/billing/quota";
import { LIMITS } from "@/lib/billing/plans";
import { deleteUserAccount, getUserFromAccessToken } from "@/lib/supabase/rest";

/**
 * GET: current plan and remaining minutes, for the extension popup and the app.
 * DELETE: removes the signed-in user's own account (Google Play requires it).
 */

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request, "GET, OPTIONS"),
  });
}

export async function GET(request: NextRequest) {
  try {
    if (!isOriginAllowed(request.headers.get("origin"))) {
      throw new ApiError("FORBIDDEN_ORIGIN", "Ruxsat etilmagan manba.", 403);
    }
    const identity = await resolveIdentity(request);
    const status = await getQuotaStatus(identity);
    return NextResponse.json(
      {
        ...status,
        // Infinity is not valid JSON: report unlimited as null.
        naturalRemainingSec: status.enforced ? status.naturalRemainingSec : null,
        edgeRemainingTodaySec: status.enforced ? status.edgeRemainingTodaySec : null,
        limits: LIMITS,
      },
      {
        headers: {
          ...corsHeaders(request, "GET, OPTIONS"),
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    return handleRouteError(request, err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!isOriginAllowed(request.headers.get("origin"))) {
      throw new ApiError("FORBIDDEN_ORIGIN", "Ruxsat etilmagan manba.", 403);
    }
    const rate = checkRateLimit(`delete-me:${getClientIp(request)}`, 10, 60_000);
    if (!rate.ok) throw new RateLimitError(rate.retryAfterSec);

    const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") || "")?.[1];
    const user = token ? await getUserFromAccessToken(token) : null;
    if (!token || !user) {
      throw new ApiError("BAD_REQUEST", "Hisobni öçiriş uçun qaytadan kiring.", 401);
    }
    const result = await deleteUserAccount(user.id, token).catch((err) => {
      console.error("[ovozchi-account] delete failed:", err);
      throw new ApiError(
        "UPSTREAM_ERROR",
        "Hisobni öçirib bölmadi. Birozdan keyin qayta urinib köring.",
        502
      );
    });
    if (result === "payment_pending") {
      throw new ApiError(
        "PAYMENT_PENDING",
        "Töloviz hali tekşirilmoqda. Tasdiqlangandan keyin hisobni öçiring.",
        409
      );
    }
    return NextResponse.json(
      { ok: true },
      { headers: { ...corsHeaders(request, "GET, OPTIONS"), "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleRouteError(request, err);
  }
}
