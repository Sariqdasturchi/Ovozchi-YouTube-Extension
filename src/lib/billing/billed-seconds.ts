/**
 * How many seconds of the quota a dubbed sentence costs.
 *
 * The timing comes from the client, so the text is a second measure: nobody
 * speaks faster than this, and normal captions are always billed by their time.
 */
const FASTEST_CHARS_PER_SECOND = 25;
/** One sentence never costs more than this many seconds of the quota. */
const MAX_SECONDS_PER_SEGMENT = 20;

export function billedSeconds(
  seg: { start: number; end: number; text: string },
  textUz = ""
): number {
  const byText = Math.max(seg.text.length, textUz.length) / FASTEST_CHARS_PER_SECOND;
  return Math.min(MAX_SECONDS_PER_SEGMENT, Math.max(0, seg.end - seg.start, byText));
}

/** Live mode has no caption timing: speech length is estimated from the text. */
const LIVE_CHARS_PER_SECOND = 14;
/** A normal chunk is under 10 s; more text than this was sent on purpose. */
const LIVE_NORMAL_SECONDS = 15;

export function billedLiveSeconds(textUz: string): number {
  // Also without speech the audio was listened to by the model.
  const normal = Math.max(1, textUz.length / LIVE_CHARS_PER_SECOND);
  return normal <= LIVE_NORMAL_SECONDS
    ? normal
    : Math.max(LIVE_NORMAL_SECONDS, textUz.length / FASTEST_CHARS_PER_SECOND);
}
