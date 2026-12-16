import { NextRequest, NextResponse } from "next/server";
import { corsHeaders, handleRouteError, isOriginAllowed, ApiError } from "@/lib/api/guard";
import { getQuotaStatus, resolveIdentity } from "@/lib/billing/quota";
import { LIMITS } from "@/lib/billing/plans";

/** Current plan and remaining minutes, for the extension popup. */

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
