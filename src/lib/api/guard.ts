import { NextRequest, NextResponse } from "next/server";

/**
 * Shared API protection for public Ovozchi endpoints:
 * - CORS limited to the Chrome extension (and our own site)
 * - Per-IP rate limiting (best-effort, per server instance)
 * - Request body size limits
 * - Error responses with stable `code` values and no upstream details
 */

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "PAYLOAD_TOO_LARGE"
  | "FORBIDDEN_ORIGIN"
  | "RATE_LIMITED"
  | "LIMIT_REACHED"
  | "PAYMENTS_NOT_READY"
  | "NO_CAPTIONS"
  | "TRANSLATION_FAILED"
  | "TTS_FAILED"
  | "UPSTREAM_ERROR"
  | "INTERNAL_ERROR";

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly status = 500
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getAllowedExtensionIds(): string[] {
  return (process.env.ALLOWED_EXTENSION_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

function getSiteOrigin(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
}

/**
 * Returns true when the request may use the API.
 * - No Origin header (server-to-server, curl): allowed, rate limit still applies.
 * - chrome-extension:// origin: allowed when ALLOWED_EXTENSION_IDS is empty
 *   or contains the extension id.
 * - Our own site origin and localhost in development: allowed.
 * - Any other website: rejected, so random pages cannot spend our API keys.
 */
export function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return true;

  if (origin.startsWith("chrome-extension://")) {
    const ids = getAllowedExtensionIds();
    if (!ids.length) return true;
    return ids.includes(origin.slice("chrome-extension://".length));
  }

  const site = getSiteOrigin();
  if (site && origin === site) return true;
  if (
    process.env.NODE_ENV !== "production" &&
    /^http:\/\/localhost(:\d+)?$/.test(origin)
  ) {
    return true;
  }
  return false;
}

export function corsHeaders(
  request: NextRequest,
  methods = "POST, OPTIONS"
): Record<string, string> {
  const origin = request.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Ovozchi-Install",
    Vary: "Origin",
  };
  if (origin && isOriginAllowed(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

// --- Rate limiting (fixed window, in-memory) ---
// Note: on serverless each instance has its own counters, so this is a
// best-effort guard. A shared store (e.g. Upstash Redis) makes it global.

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();

  if (rateBuckets.size > 5000) {
    for (const [k, bucket] of rateBuckets) {
      if (bucket.resetAt <= now) rateBuckets.delete(k);
    }
  }

  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { ok: true, retryAfterSec: 0 };
}

export function errorResponse(
  request: NextRequest,
  error: unknown,
  extraHeaders: Record<string, string> = {}
): NextResponse {
  const headers = { ...corsHeaders(request), ...extraHeaders };

  if (error instanceof ApiError) {
    console.warn(
      `[ovozchi-api] ${request.method} ${request.nextUrl.pathname} -> ${error.status} ${error.code}: ${error.message}`
    );
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status, headers }
    );
  }

  console.error("[ovozchi-api] unexpected error:", error);
  return NextResponse.json(
    {
      error: "Dublyaj jarayonida kutilmagan xatolik yuz berdi.",
      code: "INTERNAL_ERROR",
    },
    { status: 500, headers }
  );
}

/**
 * Runs origin check, rate limit and body size check, then parses JSON.
 * Throws ApiError on any failure.
 */
export async function guardJsonRequest<T>(
  request: NextRequest,
  options: {
    routeKey: string;
    maxBodyBytes: number;
    ratePerMinute: number;
  }
): Promise<T> {
  if (!isOriginAllowed(request.headers.get("origin"))) {
    throw new ApiError("FORBIDDEN_ORIGIN", "Ruxsat etilmagan manba.", 403);
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(
    `${options.routeKey}:${ip}`,
    options.ratePerMinute,
    60_000
  );
  if (!rate.ok) {
    throw new RateLimitError(rate.retryAfterSec);
  }

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > options.maxBodyBytes) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "So'rov hajmi juda katta.", 413);
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw) > options.maxBodyBytes) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "So'rov hajmi juda katta.", 413);
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new ApiError("BAD_REQUEST", "So'rov JSON formatida emas.", 400);
  }
}

export class RateLimitError extends ApiError {
  constructor(public readonly retryAfterSec: number) {
    super(
      "RATE_LIMITED",
      "Juda ko'p so'rov yuborildi. Birozdan keyin qayta urinib ko'ring.",
      429
    );
  }
}

export function handleRouteError(
  request: NextRequest,
  error: unknown
): NextResponse {
  if (error instanceof RateLimitError) {
    return errorResponse(request, error, {
      "Retry-After": String(error.retryAfterSec),
    });
  }
  return errorResponse(request, error);
}

/** Runs a promise with a timeout; rejects with the given error on timeout. */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  onTimeout: () => Error
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(onTimeout()), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
