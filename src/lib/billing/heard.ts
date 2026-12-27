import { createHash, createHmac } from "node:crypto";
import { isQuotaEnforced } from "@/lib/billing/quota";
import { getSupabaseServerConfig, supabaseRpc } from "@/lib/supabase/rest";
import type { VoiceOption } from "@/lib/dubbing/tts";

/**
 * Sentences a person has already heard, so replaying them costs no minutes
 * (supabase/qayta-korish.sql). Until that file has been run nothing counts as
 * heard and every sentence is billed as before.
 *
 * A line is a hash of (voice + original text), not a time range: a client that
 * sends different captions for a video it "heard" gets nothing for free. It
 * does not include the cache version, so a new prompt or voice take does not
 * charge people again.
 */
export type HeardLines = ReadonlySet<number>;

export function heardLine(voice: VoiceOption, originalText: string): number {
  const text = originalText.replace(/\s+/g, " ").trim().toLowerCase();
  // 48 bits: exact both in a JS number and in a Postgres bigint.
  return createHash("sha256").update(`${voice}|${text}`).digest().readUIntBE(0, 6);
}

/** Video ID is inside the hash: one person's videos cannot be linked together. */
function listenerId(videoId: string, subject: string): string | null {
  const config = getSupabaseServerConfig();
  if (!config || !isQuotaEnforced()) return null;
  const secret = process.env.IP_HASH_SALT?.trim() || config.key;
  return createHmac("sha256", secret)
    .update(`heard|${videoId}|${subject}`)
    .digest("hex")
    .slice(0, 32);
}

/** Which of these lines this person has heard in this video. Never throws. */
export async function findHeardLines(
  videoId: string,
  subject: string,
  lines: number[]
): Promise<HeardLines> {
  const listener = listenerId(videoId, subject);
  if (!listener || !lines.length) return new Set();
  try {
    return new Set(
      await supabaseRpc<number[]>("ovozchi_heard", {
        p_listener: listener,
        p_lines: lines,
      })
    );
  } catch (err) {
    console.warn("[ovozchi-heard] read failed:", err);
    return new Set();
  }
}

/** Runs after the response is sent. Never throws. */
export async function rememberHeardLines(
  videoId: string,
  subject: string,
  lines: number[]
): Promise<void> {
  const listener = listenerId(videoId, subject);
  if (!listener || !lines.length) return;
  try {
    await supabaseRpc<number>("ovozchi_heard_add", {
      p_listener: listener,
      p_lines: [...new Set(lines)],
    });
  } catch (err) {
    console.warn("[ovozchi-heard] write failed:", err);
  }
}
