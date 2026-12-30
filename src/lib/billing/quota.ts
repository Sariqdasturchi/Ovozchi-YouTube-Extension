import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { ApiError, getClientIp } from "@/lib/api/guard";
import {
  getSupabaseServerConfig,
  checkAccessToken,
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
  /** Signed in, but the sign-in service is down: we cannot tell who it is. */
  authUnavailable?: boolean;
}

export type Plan = "free" | "premium";

export interface QuotaStatus {
  enforced: boolean;
  /** The database could not be read: dubbing goes on, but with Edge voices only. */
  degraded?: boolean;
  plan: Plan;
  /** Pro has plan "premium" too, because released clients know only that name. */
  tier?: "free" | "premium" | "pro";
  signedIn: boolean;
  email: string | null;
  premiumUntil: string | null;
  /** Natural (VoiceLab) seconds left: monthly allowance + packs. */
  naturalRemainingSec: number;
  naturalMonthlyLimitSec: number;
  naturalMonthlyUsedSec: number;
  extraSec: number;
  /** Edge seconds that can be used now: today's for "day", this month's for "month". */
  edgeRemainingTodaySec: number;
  edgeDailyLimitSec: number;
  /** What the Edge limit above counts. Old Premium buyers keep a daily limit. */
  edgePeriod: "day" | "month";
  /** Free plan only: this calendar month's total and what is left of it. */
  freeMonthlyLimitSec?: number;
  freeMonthlyLeftSec?: number;
  /** Monthly natural seconds left within the monthly total, without packs. */
  naturalMonthlyLeftSec: number;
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
  const { user, unavailable } = token ? await checkAccessToken(token) : { user: null };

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
    ...(unavailable && { authUnavailable: true }),
  };
}

/**
 * For dubbing: a paying person must not be counted as a free guest (and told
 * that the minutes are over) because sign-in is down. The client tries again.
 */
export function assertIdentityKnown(identity: Identity): void {
  if (!identity.authUnavailable) return;
  throw new ApiError(
    "UPSTREAM_ERROR",
    "Hisobni tekşirib bölmadi. Birozdan keyin qayta urinib köring.",
    503
  );
}

interface StatusRow {
  premium_until: string | null;
  /** Undefined until supabase/premium-79.sql has been run. */
  legacy_until?: string | null;
  month_used_seconds?: number;
  /** Both undefined until supabase/oylik-chegara.sql has been run. */
  after_cap_until?: string | null;
  free_month_seconds?: number;
  /** Undefined until supabase/pro.sql has been run. */
  pro_until?: string | null;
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
    edgePeriod: "day",
    naturalMonthlyLeftSec: 0,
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
  return statusFromRow(identity, row);
}

function statusFromRow(identity: Identity, row: StatusRow): QuotaStatus {
  const premium =
    Boolean(identity.userId) &&
    Boolean(row.premium_until) &&
    new Date(row.premium_until as string).getTime() > Date.now();

  if (premium) {
    const pro = Boolean(row.pro_until) && new Date(row.pro_until as string).getTime() > Date.now();
    const totalLimit = pro ? LIMITS.proMonthlyTotalSeconds : LIMITS.premiumMonthlyTotalSeconds;
    // Premium bought before the monthly total keeps its daily limit until the
    // paid period ends (also when the database has no monthly counter yet).
    const legacy =
      row.month_used_seconds === undefined ||
      (!pro &&
        Boolean(row.legacy_until) &&
        new Date(row.legacy_until as string).getTime() > Date.now());
    const totalLeft = legacy
      ? Number.MAX_SAFE_INTEGER
      : Math.max(0, totalLimit - (row.month_used_seconds ?? 0));
    const naturalLimit = pro
      ? LIMITS.proMonthlyNaturalSeconds
      : LIMITS.premiumMonthlyNaturalSeconds;
    const monthlyLeft = Math.min(
      totalLeft,
      Math.max(0, naturalLimit - row.natural_used_seconds)
    );
    const today = row.edge_today + row.natural_today;
    // Dubbing stops at the monthly total. Those who bought when it still went on
    // with a small daily allowance keep that until their paid period ends.
    const goesOn =
      row.after_cap_until === undefined ||
      (!pro &&
        Boolean(row.after_cap_until) &&
        new Date(row.after_cap_until as string).getTime() > Date.now());
    const edge = legacy
      ? {
          left: LIMITS.legacyPremiumDailyEdgeSeconds - row.edge_today,
          limit: LIMITS.legacyPremiumDailyEdgeSeconds,
          period: "day" as const,
        }
      : totalLeft > 0 || !goesOn
        ? {
            left: totalLeft,
            limit: totalLimit,
            period: "month" as const,
          }
        : {
            left: LIMITS.premiumAfterCapDailySeconds - today,
            limit: LIMITS.premiumAfterCapDailySeconds,
            period: "day" as const,
          };
    return {
      enforced: true,
      plan: "premium",
      ...(row.pro_until !== undefined && { tier: pro ? ("pro" as const) : ("premium" as const) }),
      signedIn: true,
      email: identity.email,
      premiumUntil: row.premium_until,
      naturalRemainingSec: monthlyLeft + Math.max(0, row.extra_seconds),
      naturalMonthlyLimitSec: naturalLimit,
      naturalMonthlyUsedSec: row.natural_used_seconds,
      extraSec: Math.max(0, row.extra_seconds),
      edgeRemainingTodaySec: Math.max(0, edge.left),
      edgeDailyLimitSec: edge.limit,
      edgePeriod: edge.period,
      naturalMonthlyLeftSec: monthlyLeft,
    };
  }

  // Old extension versions (no install id) are counted by IP only: many people
  // may share it, so the monthly limit of one person does not apply.
  const ipOnly = identity.subject === identity.ipSubject;
  const ownLimit = ipOnly ? LIMITS.ipDailySeconds : LIMITS.freeDailySeconds;
  const monthLeft =
    ipOnly || row.free_month_seconds === undefined
      ? undefined
      : Math.max(0, LIMITS.freeMonthlySeconds - row.free_month_seconds);
  const ownLeft = ownLimit - row.edge_today - row.natural_today;
  const ipLeft = LIMITS.ipDailySeconds - row.ip_today;
  return {
    enforced: true,
    plan: "free",
    ...(row.pro_until !== undefined && { tier: "free" as const }),
    signedIn: Boolean(identity.userId),
    email: identity.email,
    premiumUntil: row.premium_until,
    naturalRemainingSec: 0,
    naturalMonthlyLimitSec: 0,
    naturalMonthlyUsedSec: 0,
    extraSec: Math.max(0, row.extra_seconds),
    edgeRemainingTodaySec: Math.max(0, Math.min(ownLeft, ipLeft, monthLeft ?? ownLeft)),
    edgeDailyLimitSec: LIMITS.freeDailySeconds,
    edgePeriod: "day",
    ...(monthLeft !== undefined && {
      freeMonthlyLimitSec: LIMITS.freeMonthlySeconds,
      freeMonthlyLeftSec: monthLeft,
    }),
    naturalMonthlyLeftSec: 0,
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

const MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];

/** The month after the current one in Tashkent (UTC+5, no summer time). */
function nextMonthName(now = Date.now()): string {
  return MONTHS[(new Date(now + 5 * 3_600_000).getUTCMonth() + 1) % 12];
}

/** Shown with LIMIT_REACHED (402). */
export function limitMessage(status: QuotaStatus): string {
  if (status.plan !== "premium") {
    if (status.freeMonthlyLeftSec === 0) {
      const month = Math.round(LIMITS.freeMonthlySeconds / 60);
      return `Bu oygi bepul ${month} daqiqa tugadi. 1-${nextMonthName()}da yangilanadi. Premium bilan köproq tinglang.`;
    }
    const free = Math.round(LIMITS.freeDailySeconds / 60);
    return `Bugungi bepul ${free} daqiqa tugadi. Premium bilan köproq tinglang.`;
  }
  return status.edgePeriod === "month"
    ? "Bu oygi daqiqalar tugadi. Keyingi oyda yangilanadi."
    : "Bugungi limit tugadi. Ertaga yana davom eting.";
}

export interface SpentSeconds {
  edgeSec: number;
  naturalSec: number;
}

/** Seconds taken before the work starts; `taken` is what the database returns. */
export interface Reservation {
  edge: number;
  natural: number;
  taken: Record<string, unknown>;
}

const wholeSeconds = (spent: SpentSeconds) => ({
  edge: Math.ceil(Math.max(0, spent.edgeSec)),
  natural: Math.ceil(Math.max(0, spent.naturalSec)),
});

/** The IP subject to count this person's use on, or null. */
function countedIp(identity: Identity, status: QuotaStatus): string | null {
  // The IP cap is for free use only; premium minutes do not fill it.
  // When the subject already is the IP, do not count it twice.
  return status.plan === "premium" || identity.subject === identity.ipSubject
    ? null
    : identity.ipSubject;
}

/**
 * Takes the seconds before the paid work, so parallel requests cannot all use
 * the same last minute. With `refused` nothing is taken and `status` is the
 * state the request lost to. Never throws: without supabase/xavfsizlik.sql
 * the seconds are recorded afterwards, as before.
 */
export async function reserveQuota(
  identity: Identity,
  status: QuotaStatus,
  spent: SpentSeconds
): Promise<{ refused: false; reservation: Reservation | null } | { refused: true; status: QuotaStatus }> {
  const { edge, natural } = wholeSeconds(spent);
  if (!status.enforced || (!edge && !natural)) return { refused: false, reservation: null };
  const ip = countedIp(identity, status);
  let out: { status: StatusRow; taken: Record<string, unknown> };
  try {
    out = await supabaseRpc("ovozchi_take", {
      p_user: identity.userId,
      p_subject: identity.subject,
      p_ip_subject: identity.ipSubject,
      p_count_ip: ip !== null,
      p_edge_seconds: edge,
      p_natural_seconds: natural,
      p_monthly_natural: monthlyNatural(status),
    });
  } catch (err) {
    console.warn("[ovozchi-quota] reserve failed:", err);
    return { refused: false, reservation: null };
  }
  const reservation = { edge, natural, taken: out.taken };
  const before = statusFromRow(identity, out.status);
  const allowed =
    (!natural || (before.plan === "premium" && before.naturalRemainingSec > 0)) &&
    (!edge || before.edgeRemainingTodaySec > 0);
  if (allowed) return { refused: false, reservation };
  await giveBack(identity, status, reservation);
  return { refused: true, status: before };
}

async function giveBack(
  identity: Identity,
  status: QuotaStatus,
  reservation: Reservation
): Promise<boolean> {
  try {
    await supabaseRpc("ovozchi_give_back", {
      p_user: identity.userId,
      p_subject: identity.subject,
      p_ip_subject: countedIp(identity, status),
      p_edge_seconds: reservation.edge,
      p_natural_seconds: reservation.natural,
      p_taken: reservation.taken,
    });
    return true;
  } catch (err) {
    console.warn("[ovozchi-quota] give back failed:", err);
    return false;
  }
}

/** Replaces the reservation with what was really spent. Never throws. */
export async function settleQuota(
  identity: Identity,
  status: QuotaStatus,
  reservation: Reservation | null,
  spent: SpentSeconds
): Promise<void> {
  if (reservation) {
    const { edge, natural } = wholeSeconds(spent);
    if (edge === reservation.edge && natural === reservation.natural) return;
    // If this fails the person has already paid: do not charge again.
    if (!(await giveBack(identity, status, reservation))) return;
  }
  await consumeQuota(identity, status, spent);
}

/**
 * When the monthly total is nearly used up, less than the full natural
 * allowance is left: the rest must come from the packs.
 */
const monthlyNatural = (status: QuotaStatus) =>
  status.naturalMonthlyUsedSec + status.naturalMonthlyLeftSec;

/** Records spent seconds after the response is sent. Never throws. */
async function consumeQuota(
  identity: Identity,
  status: QuotaStatus,
  spent: SpentSeconds
): Promise<void> {
  if (!isQuotaEnforced()) return;
  const { edge, natural } = wholeSeconds(spent);
  if (!edge && !natural) return;
  try {
    await supabaseRpc("ovozchi_consume", {
      p_user: identity.userId,
      p_subject: identity.subject,
      p_ip_subject: countedIp(identity, status),
      p_edge_seconds: edge,
      p_natural_seconds: natural,
      p_monthly_natural: monthlyNatural(status),
    });
  } catch (err) {
    console.warn("[ovozchi-quota] consume failed:", err);
  }
}

/** Short summary sent back with each dub response, for the extension UI. */
export function quotaSummary(status: QuotaStatus, spentEdge = 0, spentNatural = 0) {
  if (!status.enforced) return { enforced: false as const };
  // The monthly total counts natural voice too, except pack minutes.
  const spentTotal =
    status.edgePeriod === "month"
      ? spentEdge + Math.min(spentNatural, status.naturalMonthlyLeftSec)
      : spentEdge;
  return {
    enforced: true as const,
    plan: status.plan,
    naturalRemainingSec: Math.max(0, status.naturalRemainingSec - spentNatural),
    edgeRemainingTodaySec: Math.max(0, status.edgeRemainingTodaySec - spentTotal),
  };
}

