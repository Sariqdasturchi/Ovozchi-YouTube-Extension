import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { getClientIp } from "@/lib/api/guard";
import {
  getSupabaseServerConfig,
  getUserFromAccessToken,
  supabaseRpc,
} from "@/lib/supabase/rest";
import type { VoiceOption } from "@/lib/dubbing/tts";
import { LIMITS } from "@/lib/billing/plans";

/**
 * Who is asking, and how many minutes they have left.
 *
 * - Signed in (Google via Supabase Auth): limits follow the user, on any device.
 * - Anonymous: the extension's install id (X-Ovozchi-Install) plus a per-IP
 *   cap, so reinstalling the extension does not reset the daily limit.
 * Without Supabase (local development) or with QUOTA_ENFORCE=off nothing is
 * limited.
 */

export interface Identity {
  userId: string | null;
  email: string | null;
  installId: string | null;
  /** usage_daily subject for this person: u:<id> | i:<install> | ip:<hash>. */
  subject: string;
  /** usage_daily subject for the IP (hashed). */
  ipSubject: string;
}

export type Plan = "free" | "premium";

export interface QuotaStatus {
  enforced: boolean;
  /** The database could not be read: dubbing goes on, but with Edge voices only. */
  degraded?: boolean;
  plan: Plan;
  signedIn: boolean;
  email: string | null;
  premiumUntil: string | null;
  /** Natural (VoiceLab) seconds left: monthly allowance + packs. */
  naturalRemainingSec: number;
  naturalMonthlyLimitSec: number;
  naturalMonthlyUsedSec: number;
  extraSec: number;
  /** Edge seconds left today (Asia/Tashkent day). */
  edgeRemainingTodaySec: number;
  edgeDailyLimitSec: number;
}

const INSTALL_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isQuotaEnforced(): boolean {
  if ((process.env.QUOTA_ENFORCE || "").trim().toLowerCase() === "off") {
    return false;
  }
  return Boolean(getSupabaseServerConfig());
}

function hashIp(ip: string): string {
  const salt =
    process.env.IP_HASH_SALT?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "ovozchi";
  return createHash("sha256").update(`${salt}|${ip}`).digest("hex").slice(0, 32);
}

export async function resolveIdentity(request: NextRequest): Promise<Identity> {
  const auth = request.headers.get("authorization") || "";
  const token = auth.toLowerCase().startsWith("bearer ")
    ? auth.slice(7).trim()
    : "";
  const user = token ? await getUserFromAccessToken(token) : null;

  const rawInstall = (request.headers.get("x-ovozchi-install") || "").trim();
  const installId = INSTALL_ID_RE.test(rawInstall) ? rawInstall.toLowerCase() : null;
  const ipSubject = `ip:${hashIp(getClientIp(request))}`;

  return {
    userId: user?.id ?? null,
    email: user?.email ?? null,
    installId,
    // Old extension versions send no install id: only the IP cap applies.
    subject: user ? `u:${user.id}` : installId ? `i:${installId}` : ipSubject,
    ipSubject,
  };
}

interface StatusRow {
  premium_until: string | null;
  natural_period_start: string | null;
  natural_used_seconds: number;
  extra_seconds: number;
  edge_today: number;
  natural_today: number;
  ip_today: number;
}

function unlimitedStatus(identity: Identity): QuotaStatus {
  return {
    enforced: false,
    plan: "free",
    signedIn: Boolean(identity.userId),
    email: identity.email,
    premiumUntil: null,
    naturalRemainingSec: Number.MAX_SAFE_INTEGER,
    naturalMonthlyLimitSec: 0,
    naturalMonthlyUsedSec: 0,
    extraSec: 0,
    edgeRemainingTodaySec: Number.MAX_SAFE_INTEGER,
    edgeDailyLimitSec: 0,
  };
}

export async function getQuotaStatus(identity: Identity): Promise<QuotaStatus> {
  if (!isQuotaEnforced()) return unlimitedStatus(identity);

  let row: StatusRow;
  try {
    row = await supabaseRpc<StatusRow>("ovozchi_status", {
      p_user: identity.userId,
      p_subject: identity.subject,
      p_ip_subject: identity.ipSubject,
    });
  } catch (err) {
    // A database hiccup must not stop dubbing for everyone, but it must not
    // hand out paid VoiceLab minutes either: Premium cannot be checked now.
    console.warn("[ovozchi-quota] status failed:", err);
    return { ...unlimitedStatus(identity), degraded: true, naturalRemainingSec: 0 };
  }

  const premium =
    Boolean(identity.userId) &&
    Boolean(row.premium_until) &&
    new Date(row.premium_until as string).getTime() > Date.now();

  if (premium) {
    const monthlyLeft = Math.max(
      0,
      LIMITS.premiumMonthlyNaturalSeconds - row.natural_used_seconds
    );
    return {
      enforced: true,
      plan: "premium",
      signedIn: true,
      email: identity.email,
      premiumUntil: row.premium_until,
      naturalRemainingSec: monthlyLeft + Math.max(0, row.extra_seconds),
      naturalMonthlyLimitSec: LIMITS.premiumMonthlyNaturalSeconds,
      naturalMonthlyUsedSec: row.natural_used_seconds,
      extraSec: Math.max(0, row.extra_seconds),
      edgeRemainingTodaySec: Math.max(
        0,
        LIMITS.premiumDailyEdgeSeconds - row.edge_today
      ),
      edgeDailyLimitSec: LIMITS.premiumDailyEdgeSeconds,
    };
  }

  // Old extension versions (no install id) are counted by IP only.
  const ownLimit =
    identity.subject === identity.ipSubject
      ? LIMITS.ipDailySeconds
      : LIMITS.freeDailySeconds;
  const ownLeft = ownLimit - row.edge_today - row.natural_today;
  const ipLeft = LIMITS.ipDailySeconds - row.ip_today;
  return {
    enforced: true,
    plan: "free",
    signedIn: Boolean(identity.userId),
    email: identity.email,
    premiumUntil: row.premium_until,
    naturalRemainingSec: 0,
    naturalMonthlyLimitSec: 0,
    naturalMonthlyUsedSec: 0,
    extraSec: Math.max(0, row.extra_seconds),
    edgeRemainingTodaySec: Math.max(0, Math.min(ownLeft, ipLeft)),
    edgeDailyLimitSec: LIMITS.freeDailySeconds,
  };
}

/**
 * Picks the voice this request may use. Natural voices need Premium with
 * minutes left; otherwise the same gender's Edge voice is used.
 * Returns null when no minutes are left at all.
 */
export function pickAllowedVoice(
  requested: VoiceOption,
  status: QuotaStatus,
  naturalAvailable: boolean
): VoiceOption | null {
  const female = requested.endsWith("female");
  const wantsNatural = requested.startsWith("voicelab");
  if (
    wantsNatural &&
    naturalAvailable &&
    !status.degraded &&
    (!status.enforced || (status.plan === "premium" && status.naturalRemainingSec > 0))
  ) {
    return requested;
  }
  if (status.enforced && status.edgeRemainingTodaySec <= 0) return null;
  return female ? "edge-female" : "edge-male";
}

/** Records spent seconds after the response is sent. Never throws. */
export async function consumeQuota(
  identity: Identity,
  status: QuotaStatus,
  spent: { edgeSec: number; naturalSec: number }
): Promise<void> {
  if (!isQuotaEnforced()) return;
  const edge = Math.ceil(Math.max(0, spent.edgeSec));
  const natural = Math.ceil(Math.max(0, spent.naturalSec));
  if (!edge && !natural) return;
  try {
    await supabaseRpc("ovozchi_consume", {
      p_user: identity.userId,
      p_subject: identity.subject,
      // The IP cap is for free use only; premium minutes do not fill it.
      // When the subject already is the IP, do not count it twice.
      p_ip_subject:
        status.plan === "premium" || identity.subject === identity.ipSubject
          ? null
          : identity.ipSubject,
      p_edge_seconds: edge,
      p_natural_seconds: natural,
      p_monthly_natural: LIMITS.premiumMonthlyNaturalSeconds,
    });
  } catch (err) {
    console.warn("[ovozchi-quota] consume failed:", err);
  }
}

/** Short summary sent back with each dub response, for the extension UI. */
export function quotaSummary(status: QuotaStatus, spentEdge = 0, spentNatural = 0) {
  if (!status.enforced) return { enforced: false as const };
  return {
    enforced: true as const,
    plan: status.plan,
    naturalRemainingSec: Math.max(0, status.naturalRemainingSec - spentNatural),
    edgeRemainingTodaySec: Math.max(0, status.edgeRemainingTodaySec - spentEdge),
  };
}

