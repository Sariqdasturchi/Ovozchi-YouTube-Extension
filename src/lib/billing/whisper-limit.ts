import { checkRateLimit } from "@/lib/api/guard";
import type { Identity, QuotaStatus } from "@/lib/billing/quota";
import { isQuotaEnforced } from "@/lib/billing/quota";
import { supabaseRpc } from "@/lib/supabase/rest";

/**
 * Daily number of videos without captions that may be transcribed. Whisper
 * reads the whole video, however little of it is dubbed. Past the limit the
 * extension goes on in live audio mode.
 */
const FREE_PER_DAY = 10;
const PREMIUM_PER_DAY = 30;
const IP_PER_DAY = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function takeTranscription(
  identity: Identity,
  quota: QuotaStatus
): Promise<boolean> {
  if (!isQuotaEnforced()) return true;
  const limit = quota.plan === "premium" ? PREMIUM_PER_DAY : FREE_PER_DAY;
  try {
    return await supabaseRpc<boolean>("ovozchi_whisper_take", {
      p_subject: identity.subject,
      p_ip_subject: identity.ipSubject,
      p_limit: limit,
      p_ip_limit: IP_PER_DAY,
    });
  } catch (err) {
    // Database down, or supabase/xavfsizlik.sql not run yet: count in memory.
    console.warn("[ovozchi-whisper] limit check failed:", err);
    return (
      checkRateLimit(`whisper:${identity.subject}`, limit, DAY_MS).ok &&
      checkRateLimit(`whisper-ip:${identity.ipSubject}`, IP_PER_DAY, DAY_MS).ok
    );
  }
}
