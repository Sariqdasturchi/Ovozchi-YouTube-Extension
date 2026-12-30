import { after, NextRequest, NextResponse } from "next/server";
import {
  fetchYouTubeCaptions,
  type CaptionSegment,
} from "@/lib/dubbing/captions";
import { transcribeYouTubeWithGroq } from "@/lib/dubbing/whisper";
import { translateSegmentsToUzbek } from "@/lib/dubbing/translate";
import {
  isNaturalProvider,
  isNaturalVoiceAvailable,
  NATURAL_ENGINES,
  naturalCacheTag,
  naturalEngine,
  normalizeVoiceOption,
  synthesizeUzbekSpeech,
  type TtsProvider,
  type VoiceOption,
} from "@/lib/dubbing/tts";
import {
  dubPersonKey,
  dubWindowKeys,
  getDubCacheStore,
  legacyDubKey,
  type CachedDub,
} from "@/lib/cache/dub-cache";
import { detectDomain } from "@/lib/dubbing/domains.mjs";
import { recordDubUsage } from "@/lib/analytics/dub-usage";
import { recordUserSource } from "@/lib/analytics/user-source";
import { recordListener } from "@/lib/popular";
import {
  findHeardLines,
  heardLine,
  rememberHeardLines,
} from "@/lib/billing/heard";
import { billedSeconds } from "@/lib/billing/billed-seconds";
import { takeTranscription } from "@/lib/billing/whisper-limit";
import {
  getQuotaStatus,
  limitMessage,
  pickAllowedVoice,
  quotaSummary,
  reserveQuota,
  resolveIdentity,
  settleQuota,
  type Reservation,
} from "@/lib/billing/quota";
import {
  ApiError,
  corsHeaders,
  guardJsonRequest,
  handleRouteError,
} from "@/lib/api/guard";

// Whisper fast-start + background full transcription (via after()) needs
// more than the platform default. Lower it if your Vercel plan does not allow it.
export const maxDuration = 120;

const MAX_BODY_BYTES = 64 * 1024;
const RATE_PER_MINUTE = 40;
const MAX_CLIENT_CAPTIONS = 12;
const MAX_CAPTION_TEXT = 600;
const MAX_TITLE_LENGTH = 200;
const MAX_VIDEO_SECONDS = 12 * 60 * 60;
/** Dubbed speech may run this far into the pause after its sentence. */
const MAX_PAUSE_USE_SECONDS = 1;

interface DubRequestBody {
  videoId?: string;
  videoTitle?: string;
  currentTime?: number;
  playbackRate?: number;
  voice?: string;
  maxSegments?: number;
  /** Upcoming caption window read by the extension in the user's browser. */
  captions?: unknown;
  /** Whether the extension has more captions after this window. */
  captionsHasMore?: boolean;
  /** Text spoken just before / after this window, used only as context. */
  contextBefore?: string;
  contextAfter?: string;
}

interface DubSegmentResponse {
  id: string;
  start: number;
  end: number;
  textOriginal: string;
  textUz: string;
  audioDataUrl: string;
  provider: TtsProvider;
}

type CaptionSource = "captions" | "groq-whisper" | "client-captions";

// Server-side caption cache. Only trusted sources (YouTube via our server,
// Groq Whisper) are stored here, never captions sent by a client.
const videoCaptionCache = new Map<
  string,
  {
    source: "captions" | "groq-whisper";
    segments: CaptionSegment[];
    isPartial?: boolean;
  }
>();

function rememberCaptions(
  videoId: string,
  entry: {
    source: "captions" | "groq-whisper";
    segments: CaptionSegment[];
    isPartial?: boolean;
  }
) {
  if (!videoCaptionCache.has(videoId) && videoCaptionCache.size >= 100) {
    const oldest = videoCaptionCache.keys().next().value;
    if (oldest) videoCaptionCache.delete(oldest);
  }
  videoCaptionCache.set(videoId, entry);
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

function normalizeCaptionTimeline(segments: CaptionSegment[]): CaptionSegment[] {
  const sorted = [...segments]
    .filter(
      (s) => s.text?.trim() && Number.isFinite(s.start) && Number.isFinite(s.end)
    )
    .sort((a, b) => a.start - b.start);

  const normalized: CaptionSegment[] = [];
  for (const seg of sorted) {
    const start = Math.max(0, seg.start);
    const end = Math.max(start + 0.4, seg.end);
    const prev = normalized[normalized.length - 1];
    if (
      prev &&
      Math.abs(prev.start - start) < 0.25 &&
      prev.text === seg.text.trim()
    ) {
      continue;
    }
    if (prev && prev.end > start) {
      prev.end = Math.max(prev.start + 0.4, start);
    }
    normalized.push({ start, end, text: seg.text.trim().slice(0, MAX_CAPTION_TEXT) });
  }
  return normalized;
}

/** Validates the small caption window an extension may send. */
function parseClientCaptions(input: unknown): CaptionSegment[] | null {
  if (input === undefined || input === null) return null;
  if (!Array.isArray(input) || input.length > MAX_CLIENT_CAPTIONS) {
    throw new ApiError("BAD_REQUEST", "Subtitr ma'lumoti notöğri.", 400);
  }

  // Skip bad items instead of rejecting the whole request: real YouTube
  // caption data contains zero-length and overlapping events.
  const result: CaptionSegment[] = [];
  let dropped = 0;
  for (const item of input) {
    const seg = item as Partial<CaptionSegment>;
    const start = Number(seg?.start);
    let end = Number(seg?.end);
    const text =
      typeof seg?.text === "string"
        ? seg.text.trim().slice(0, MAX_CAPTION_TEXT)
        : "";
    if (!Number.isFinite(end) || end <= start) end = start + 2.5;
    if (
      !text ||
      !Number.isFinite(start) ||
      start < 0 ||
      start > MAX_VIDEO_SECONDS
    ) {
      dropped += 1;
      continue;
    }
    result.push({ start, end: Math.min(end, MAX_VIDEO_SECONDS), text });
  }
  if (dropped) {
    console.warn(`[ovozchi-dub] dropped ${dropped} invalid client caption(s)`);
  }
  return result.length ? normalizeCaptionTimeline(result) : null;
}

async function resolveServerCaptions(
  videoId: string,
  currentTime: number,
  mayTranscribe: () => Promise<boolean>
): Promise<{
  source: "captions" | "groq-whisper";
  segments: CaptionSegment[];
  isPartial?: boolean;
}> {
  const cached = videoCaptionCache.get(videoId);
  if (cached) {
    const lastCachedEnd = cached.segments[cached.segments.length - 1]?.end ?? 0;
    if (!cached.isPartial || currentTime + 15 < lastCachedEnd) {
      return cached;
    }
  }

  // Tier 1: Server-side YouTube captions
  if (!cached) {
    try {
      const ytCaptions = await fetchYouTubeCaptions(videoId);
      if (ytCaptions.length > 0) {
        const entry = {
          source: "captions" as const,
          segments: normalizeCaptionTimeline(ytCaptions),
          isPartial: false,
        };
        rememberCaptions(videoId, entry);
        return entry;
      }
    } catch {
      // Fall through to Groq Whisper
    }
  }

  // Tier 2: Groq Whisper (fast 60s prefix + background full transcription)
  if (process.env.GROQ_API_KEY?.trim()) {
    try {
      const { segments: whisperSegments, isPartial } =
        await transcribeYouTubeWithGroq(videoId, {
          currentTime,
          mayStart: mayTranscribe,
          onFullTranscript: (fullSegments) => {
            rememberCaptions(videoId, {
              source: "groq-whisper",
              segments: normalizeCaptionTimeline(fullSegments),
              isPartial: false,
            });
          },
        });
      const entry = {
        source: "groq-whisper" as const,
        segments: normalizeCaptionTimeline(whisperSegments),
        isPartial,
      };
      rememberCaptions(videoId, entry);
      return entry;
    } catch (err) {
      console.warn("[ovozchi-dub] Whisper failed:", err);
    }
  }

  // The extension falls back to live audio mode on this code.
  throw new ApiError(
    "NO_CAPTIONS",
    "Bu video uçun subtitr yoki audio matnini olib bölmadi.",
    422
  );
}

export async function POST(request: NextRequest) {
  const t0 = Date.now();
  let refund: (() => Promise<void>) | null = null;
  try {
    const body = await guardJsonRequest<DubRequestBody>(request, {
      routeKey: "dub",
      maxBodyBytes: MAX_BODY_BYTES,
      ratePerMinute: RATE_PER_MINUTE,
    });

    const videoId = typeof body.videoId === "string" ? body.videoId.trim() : "";
    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      throw new ApiError("BAD_REQUEST", "Notöğri YouTube videoId yuborildi.", 400);
    }

    const videoTitle = String(body.videoTitle || "")
      .replace(/\s*-\s*YouTube$/i, "")
      .trim()
      .slice(0, MAX_TITLE_LENGTH);
    const currentTime = Math.min(
      MAX_VIDEO_SECONDS,
      Math.max(0, Number(body.currentTime) || 0)
    );
    const playbackRate = Math.min(2, Math.max(0.5, Number(body.playbackRate) || 1));
    const requestedVoice: VoiceOption = normalizeVoiceOption(body.voice);

    // Tarif: natural voice only for Premium with minutes left, else Edge.
    const identity = await resolveIdentity(request);
    let quota = await getQuotaStatus(identity);
    let allowedVoice = pickAllowedVoice(
      requestedVoice,
      quota,
      isNaturalVoiceAvailable()
    );
    const clientCaptions = parseClientCaptions(body.captions);
    // Without minutes only sentences heard before can play; do not transcribe
    // a video just to find that out.
    if (!allowedVoice && !clientCaptions) {
      throw new ApiError("LIMIT_REACHED", limitMessage(quota), 402);
    }
    const translationContext = {
      before: cleanContextText(body.contextBefore, 400),
      after: cleanContextText(body.contextAfter, 300),
    };
    const maxSegments = Math.min(6, Math.max(1, Math.floor(Number(body.maxSegments) || 4)));

    let source: CaptionSource;
    let upcoming: CaptionSegment[];
    let hasMore: boolean;

    if (clientCaptions) {
      // Captions read in the user's browser: used for this request only.
      const remaining = clientCaptions.filter((seg) => seg.end > currentTime + 0.15);
      upcoming = withSlots(remaining).slice(0, maxSegments);
      source = "client-captions";
      hasMore = Boolean(body.captionsHasMore) || remaining.length > upcoming.length;
    } else {
      const resolved = await resolveServerCaptions(videoId, currentTime, () =>
        takeTranscription(identity, quota)
      );
      const remaining = resolved.segments.filter(
        (seg) => seg.end > currentTime + 0.15
      );
      upcoming = withSlots(remaining).slice(0, maxSegments);
      source = resolved.source;
      hasMore = Boolean(resolved.isPartial) || remaining.length > upcoming.length;
    }

    if (!upcoming.length) {
      return NextResponse.json(
        {
          videoId,
          status: "done",
          source,
          hasMore: false,
          nextOffsetTime: currentTime,
          segments: [],
        },
        { headers: corsHeaders(request) }
      );
    }

    // Replaying a sentence this person already heard in the same voice is free,
    // also when the minutes for that voice are used up.
    const edgeVoice = edgeVoiceOf(requestedVoice);
    const naturalReplay =
      requestedVoice !== edgeVoice && quota.enforced && quota.plan === "premium";
    const heard = await findHeardLines(
      videoId,
      identity.subject,
      upcoming.flatMap((seg) => [
        heardLine(edgeVoice, seg.text),
        ...(naturalReplay ? [heardLine(requestedVoice, seg.text)] : []),
      ])
    );
    const wasHeard = (v: VoiceOption, seg: CaptionSegment) =>
      heard.has(heardLine(v, seg.text));

    const window = upcoming;
    const moreAfterWindow = hasMore;
    const chooseVoice = (): VoiceOption => {
      upcoming = window;
      hasMore = moreAfterWindow;
      if (allowedVoice === requestedVoice) return allowedVoice;
      const replayVoice = naturalReplay && wasHeard(requestedVoice, upcoming[0])
        ? requestedVoice
        : edgeVoice;
      if (allowedVoice && replayVoice === edgeVoice) return allowedVoice;
      // Serve only the sentences heard before; the next request decides again.
      const firstNew = upcoming.findIndex((seg) => !wasHeard(replayVoice, seg));
      if (firstNew === 0) {
        throw new ApiError("LIMIT_REACHED", limitMessage(quota), 402);
      }
      if (firstNew > 0) {
        upcoming = upcoming.slice(0, firstNew);
        hasMore = true;
      }
      return replayVoice;
    };

    // Take the seconds before any paid work. If a parallel request used up the
    // last ones, choose again with what is left now.
    let voice = chooseVoice();
    let reservation: Reservation | null = null;
    for (let attempt = 0; ; attempt++) {
      const seconds = upcoming
        .filter((seg) => !wasHeard(voice, seg))
        .reduce((sum, seg) => sum + billedSeconds(seg), 0);
      const natural = voice !== edgeVoice;
      const taken = await reserveQuota(identity, quota, {
        edgeSec: natural ? 0 : seconds,
        naturalSec: natural ? seconds : 0,
      });
      if (!taken.refused) {
        reservation = taken.reservation;
        break;
      }
      quota = taken.status;
      if (attempt >= 2) throw new ApiError("LIMIT_REACHED", limitMessage(quota), 402);
      allowedVoice = pickAllowedVoice(requestedVoice, quota, isNaturalVoiceAvailable());
      voice = chooseVoice();
    }
    const paidBy = quota;
    refund = () =>
      settleQuota(identity, paidBy, reservation, { edgeSec: 0, naturalSec: 0 });

    const lastSeg = upcoming[upcoming.length - 1];
    const nextOffsetTime = Number((lastSeg.end + 0.05).toFixed(2));

    // Per-sentence cache: only sentences never dubbed before go to Gemini/TTS.
    const cacheStore = getDubCacheStore();
    const domains = upcoming.map((seg) => detectDomain(videoTitle, seg.text)?.key);
    // Fixed for the whole request: the keys name the speaker.
    const natural = voice !== edgeVoice;
    const engine = natural ? naturalEngine() : null;
    const speaker = engine ? naturalCacheTag(engine, voice) : "";
    const keys = dubWindowKeys({
      voice,
      speaker,
      title: videoTitle,
      ...translationContext,
      segments: upcoming.map((seg, i) => ({
        text: seg.text,
        slotSeconds: (seg.slotEnd ?? seg.end) - seg.start,
        domain: domains[i],
      })),
    });
    const personKeys = upcoming.map((seg, i) =>
      dubPersonKey(identity.subject, videoId, voice, speaker, seg.text, domains[i])
    );
    const readCache = (wanted: string[]) =>
      cacheStore.getMany(wanted).catch((err) => {
        console.warn("[ovozchi-dub] cache read failed:", err);
        return new Map<string, CachedDub>();
      });
    const cachedByKey = await readCache(keys);
    // Heard before, but now with other neighbours (e.g. after a seek).
    const fromPerson = new Set<string>();
    const again = keys.flatMap((key, i) =>
      !cachedByKey.has(key) && wasHeard(voice, upcoming[i]) ? [i] : []
    );
    if (again.length) {
      const own = await readCache(again.map((i) => personKeys[i]));
      for (const i of again) {
        const hit = own.get(personKeys[i]);
        if (!hit) continue;
        cachedByKey.set(keys[i], hit);
        fromPerson.add(keys[i]);
      }
      // Heard when another service made the natural voice: already paid for.
      const others = natural ? NATURAL_ENGINES.filter((e) => e !== engine) : [];
      for (const other of others) {
        const left = again.filter((i) => !cachedByKey.has(keys[i]));
        if (!left.length) break;
        const keyWith = (i: number) =>
          dubPersonKey(
            identity.subject,
            videoId,
            voice,
            naturalCacheTag(other, voice),
            upcoming[i].text,
            domains[i]
          );
        const hits = await readCache(left.map(keyWith));
        for (const i of left) {
          const hit = hits.get(keyWith(i));
          if (hit) cachedByKey.set(keys[i], hit);
        }
      }
      // Heard before the keys changed: the own copy is made from the old entry.
      const older = again.filter((i) => !cachedByKey.has(keys[i]));
      if (older.length) {
        const legacyKey = (i: number) => legacyDubKey(voice, upcoming[i].text, domains[i]);
        const old = await readCache(older.map(legacyKey));
        for (const i of older) {
          const hit = old.get(legacyKey(i));
          if (hit) cachedByKey.set(keys[i], hit);
        }
      }
    }
    const keyOf = (seg: CaptionSegment) =>
      keys[upcoming.findIndex((s) => s.start === seg.start && s.text === seg.text)];

    const missing = upcoming.filter((_, i) => !cachedByKey.has(keys[i]));
    const freshByKey = new Map<string, CachedDub>();
    let translateMs = 0;
    let ttsMs = 0;
    let failedCount = 0;
    const toCache = new Map<string, CachedDub>();

    if (missing.length) {
      const tTranslate = Date.now();
      // Cached neighbours in this window are context too, so each sentence is
      // translated with the speech around it.
      const translated = await translateSegmentsToUzbek(missing, videoTitle, {
        before: [translationContext.before, ...textsBefore(upcoming, missing[0])]
          .filter(Boolean)
          .join(" ")
          .slice(-500),
        after: [
          ...textsAfter(upcoming, missing[missing.length - 1]),
          translationContext.after,
        ]
          .filter(Boolean)
          .join(" ")
          .slice(0, 400),
      });
      translateMs = Date.now() - tTranslate;

      const tTts = Date.now();
      // One failed TTS call must not fail the whole batch.
      const results = await Promise.allSettled(
        translated.map(async (seg) => {
          const { audioDataUrl, provider } = await synthesizeUzbekSpeech(
            seg.textUz,
            voice,
            (seg.slotEnd ?? seg.end) - seg.start,
            seg.readings,
            engine
          );
          return {
            key: keyOf(seg),
            value: {
              textUz: seg.textUz,
              audioDataUrl,
              provider,
              voice,
              originalText: seg.text,
            } as CachedDub,
          };
        })
      );
      ttsMs = Date.now() - tTts;

      // Fallback audio (e.g. Edge used because the natural voice failed) is
      // returned to the user but not cached, so the real voice is tried again.
      for (const r of results) {
        if (r.status !== "fulfilled") continue;
        freshByKey.set(r.value.key, r.value.value);
        if (r.value.value.provider === (natural ? engine : "edge")) {
          toCache.set(r.value.key, r.value.value);
        }
      }
      const failed = results.filter((r) => r.status === "rejected");
      failedCount = failed.length;
      if (failed.length) {
        console.warn(
          `[ovozchi-dub] ${failed.length}/${results.length} TTS calls failed:`,
          (failed[0] as PromiseRejectedResult).reason
        );
      }

      if (!freshByKey.size && !cachedByKey.size && translated.length) {
        throw new ApiError(
          "TTS_FAILED",
          "Ovoz yaratiş vaqtinça işlamayapti. Birozdan keyin qayta urinib köring.",
          502
        );
      }
    }

    const ownCopies = new Map<string, CachedDub>();
    keys.forEach((key, i) => {
      const hit = toCache.get(key) ?? cachedByKey.get(key);
      if (hit && !fromPerson.has(key)) ownCopies.set(personKeys[i], hit);
    });
    if (ownCopies.size) {
      // Save after the response is sent, so users do not wait for uploads. The
      // own copies come second: they point to the audio uploaded first.
      after(async () => {
        try {
          if (toCache.size) await cacheStore.setMany(toCache);
          await cacheStore.setMany(ownCopies);
        } catch (err) {
          console.warn("[ovozchi-dub] cache write failed:", err);
        }
      });
    }

    const dubByKey = (key: string) => cachedByKey.get(key) ?? freshByKey.get(key);
    const dubbedSegments: DubSegmentResponse[] = upcoming.flatMap((seg, i) => {
      const hit = dubByKey(keys[i]);
      if (!hit) return [];
      return [
        {
          id: `${videoId}-${Math.round(seg.start * 100)}-${Math.round(seg.end * 100)}`,
          start: seg.start,
          end: seg.slotEnd ?? seg.end,
          textOriginal: seg.text,
          textUz: hit.textUz,
          audioDataUrl: hit.audioDataUrl,
          provider: hit.provider,
        },
      ];
    });
    const fromCache = missing.length === 0;

    // Bill by video time of the dubbed sentences, split by the voice used.
    let spentEdge = 0;
    let spentNatural = 0;
    const newlyHeard: number[] = [];
    for (const [i, seg] of upcoming.entries()) {
      const hit = dubByKey(keys[i]);
      if (!hit) continue;
      const line = heardLine(
        isNaturalProvider(hit.provider) ? voice : edgeVoice,
        seg.text
      );
      if (heard.has(line)) continue;
      newlyHeard.push(line);
      const seconds = billedSeconds(seg, hit.textUz);
      if (isNaturalProvider(hit.provider)) spentNatural += seconds;
      else spentEdge += seconds;
    }
    refund = null;
    after(() =>
      settleQuota(identity, paidBy, reservation, {
        edgeSec: spentEdge,
        naturalSec: spentNatural,
      })
    );

    if (newlyHeard.length) {
      after(() => rememberHeardLines(videoId, identity.subject, newlyHeard));
    }

    if (dubbedSegments.length) {
      after(() => recordUserSource(request, identity));
      after(() =>
        recordDubUsage({
          videoId,
          voice,
          source,
          segments: dubbedSegments.length,
          cachedSegments: upcoming.length - missing.length,
          failedSegments: failedCount,
        }).catch((err) => {
          console.warn("[ovozchi-dub] usage write failed:", err);
        })
      );
      after(() =>
        recordListener(videoId, identity.subject).catch((err) => {
          console.warn("[ovozchi-dub] listener write failed:", err);
        })
      );
    }

    console.log(
      `[ovozchi-dub] ${videoId} t=${currentTime.toFixed(1)} source=${source} segs=${upcoming.length} ` +
        `cached=${upcoming.length - missing.length} failed=${failedCount} ` +
        `translate=${translateMs}ms tts=${ttsMs}ms total=${Date.now() - t0}ms`
    );

    return NextResponse.json(
      {
        videoId,
        status: "ready",
        source,
        cached: fromCache,
        voice,
        requestedVoice,
        quota: quotaSummary(quota, spentEdge, spentNatural),
        playbackRate,
        hasMore,
        nextOffsetTime,
        segments: dubbedSegments,
      },
      { headers: corsHeaders(request) }
    );
  } catch (err) {
    if (refund) after(refund);
    return handleRouteError(request, err);
  }
}

function edgeVoiceOf(voice: VoiceOption): VoiceOption {
  return voice.endsWith("female") ? "edge-female" : "edge-male";
}

/** Lets a sentence use part of the silence before the next one. */
function withSlots(segments: CaptionSegment[]): CaptionSegment[] {
  return segments.map((seg, i) => {
    const next = segments[i + 1];
    if (!next) return seg;
    const slotEnd = Math.min(seg.end + MAX_PAUSE_USE_SECONDS, next.start - 0.1);
    return slotEnd > seg.end ? { ...seg, slotEnd } : seg;
  });
}

function cleanContextText(value: unknown, maxLength: number): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, maxLength)
    : "";
}

function textsBefore(window: CaptionSegment[], seg: CaptionSegment): string[] {
  const idx = window.indexOf(seg);
  return idx > 0 ? window.slice(Math.max(0, idx - 2), idx).map((s) => s.text) : [];
}

function textsAfter(window: CaptionSegment[], seg: CaptionSegment): string[] {
  const idx = window.indexOf(seg);
  return idx >= 0 ? window.slice(idx + 1, idx + 2).map((s) => s.text) : [];
}
