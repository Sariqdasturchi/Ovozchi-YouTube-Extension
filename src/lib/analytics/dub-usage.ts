/**
 * Anonymous usage counter for /api/dub.
 *
 * One row per successful request, with no personal data: no IP, no user
 * agent, no caption text. Only the public YouTube video id, the voice and
 * how many sentences came from the cache. Written to Supabase when
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set; otherwise skipped.
 * See supabase/usage.sql for the table and the daily summary view.
 */

export interface DubUsageEvent {
  videoId: string;
  voice: string;
  source: string;
  segments: number;
  cachedSegments: number;
  failedSegments: number;
}

const USAGE_TABLE = "dub_usage";
const WRITE_TIMEOUT_MS = 5000;

export async function recordDubUsage(event: DubUsageEvent): Promise<void> {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return;

  const isNewSecretKey = key.startsWith("sb_");
  const res = await fetch(`${url}/rest/v1/${USAGE_TABLE}`, {
    method: "POST",
    headers: {
      apikey: key,
      ...(isNewSecretKey ? {} : { Authorization: `Bearer ${key}` }),
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      video_id: event.videoId,
      voice: event.voice,
      source: event.source,
      segments: event.segments,
      cached_segments: event.cachedSegments,
      failed_segments: event.failedSegments,
    }),
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`usage insert failed (${res.status}): ${text.slice(0, 200)}`);
  }
}
