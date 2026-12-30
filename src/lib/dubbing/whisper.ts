import { after } from "next/server";
import type { CaptionSegment } from "@/lib/dubbing/captions";

interface AdaptiveFormat {
  url?: string;
  mimeType?: string;
  bitrate?: number;
  contentLength?: string;
}

interface GroqVerboseSegment {
  start: number;
  end: number;
  text: string;
}

interface AudioStreamInfo {
  url: string;
  mimeType: string;
  isWebm: boolean;
  contentLength: number;
}

const YT_ANDROID_UA = "com.google.android.youtube/19.29.37 (Linux; U; Android 14)";
const FAST_PREFIX_BYTES = 450 * 1024; // ~55-70s of 50-70kbps Opus audio
const PARALLEL_CHUNK_BYTES = 1800 * 1024; // 1.8MB per range request (bypasses CDN throttle)
const MAX_GROQ_BYTES = 24 * 1024 * 1024; // Groq 25MB upload limit

const whisperFullCache = new Map<string, CaptionSegment[]>();
const whisperPrefixCache = new Map<string, CaptionSegment[]>();
const inFlightFullPromises = new Map<string, Promise<CaptionSegment[]>>();

function appendRangeParam(url: string, start: number, end: number): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}range=${start}-${end}`;
}

/**
 * Fetches an audio-only stream URL for a YouTube video via Innertube ANDROID client.
 * Strongly prefers low-bitrate audio/webm (Opus) because EBML headers live at byte 0,
 * allowing instant prefix slicing (&range=0-450000) for ~3s dubbing startup.
 */
async function getYouTubeAudioStreamUrl(
  videoId: string
): Promise<AudioStreamInfo | null> {
  const res = await fetch(
    "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": YT_ANDROID_UA,
      },
      body: JSON.stringify({
        videoId,
        context: {
          client: {
            clientName: "ANDROID",
            clientVersion: "19.29.37",
            androidSdkVersion: 34,
            hl: "en",
            gl: "US",
          },
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    }
  );

  if (!res.ok) return null;
  const data = (await res.json()) as {
    streamingData?: {
      adaptiveFormats?: AdaptiveFormat[];
    };
  };

  const formats = (data.streamingData?.adaptiveFormats ?? []).filter(
    (f) => f.url && f.mimeType?.startsWith("audio/")
  );
  if (!formats.length) return null;

  const webmFormats = formats.filter((f) => f.mimeType?.includes("webm"));
  const pool = webmFormats.length > 0 ? webmFormats : formats;
  pool.sort((a, b) => (a.bitrate ?? 999999) - (b.bitrate ?? 999999));

  const best = pool[0];
  const mimeType = (best.mimeType || "audio/webm").split(";")[0];
  return {
    url: best.url!,
    mimeType,
    isWebm: mimeType.includes("webm"),
    contentLength: Number(best.contentLength || 0),
  };
}

async function downloadByteRange(
  url: string,
  start: number,
  end: number
): Promise<Uint8Array> {
  const rangedUrl = appendRangeParam(url, start, end);
  const res = await fetch(rangedUrl, {
    headers: { "User-Agent": YT_ANDROID_UA },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(`Audio bölakni yuklab bölmadi (${res.status}).`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * Downloads full audio (up to 24MB) using parallel &range= chunks to bypass
 * YouTube's single-stream CDN throttling (5-10x faster than un-ranged fetch).
 */
async function downloadFullAudioFast(
  stream: AudioStreamInfo
): Promise<Uint8Array> {
  const totalBytes =
    stream.contentLength > 0
      ? Math.min(stream.contentLength, MAX_GROQ_BYTES)
      : 0;

  if (totalBytes > PARALLEL_CHUNK_BYTES) {
    const ranges: Array<[number, number]> = [];
    for (let start = 0; start < totalBytes; start += PARALLEL_CHUNK_BYTES) {
      const end = Math.min(totalBytes - 1, start + PARALLEL_CHUNK_BYTES - 1);
      ranges.push([start, end]);
    }

    const parts: Uint8Array[] = [];
    // Download up to 4 range chunks concurrently
    for (let i = 0; i < ranges.length; i += 4) {
      const batch = ranges.slice(i, i + 4);
      const downloaded = await Promise.all(
        batch.map(([s, e]) => downloadByteRange(stream.url, s, e))
      );
      parts.push(...downloaded);
    }

    const combinedLength = parts.reduce((sum, p) => sum + p.byteLength, 0);
    const merged = new Uint8Array(combinedLength);
    let offset = 0;
    for (const part of parts) {
      merged.set(part, offset);
      offset += part.byteLength;
    }
    return merged;
  }

  // Small file or unknown contentLength: single ranged fetch if length known, else direct
  if (totalBytes > 0) {
    return downloadByteRange(stream.url, 0, totalBytes - 1);
  }

  const audioRes = await fetch(stream.url, {
    headers: { "User-Agent": YT_ANDROID_UA },
    cache: "no-store",
  });
  if (!audioRes.ok) {
    throw new Error("Audio faylni yuklab bölmadi.");
  }
  const buf = await audioRes.arrayBuffer();
  return new Uint8Array(
    buf.byteLength > MAX_GROQ_BYTES ? buf.slice(0, MAX_GROQ_BYTES) : buf
  );
}

function mergeWhisperSegments(
  segments: GroqVerboseSegment[],
  targetSeconds = 5
): CaptionSegment[] {
  const merged: CaptionSegment[] = [];
  let current: CaptionSegment | null = null;

  for (const seg of segments) {
    const cleanText = seg.text.replace(/\s+/g, " ").trim();
    if (!cleanText) continue;

    if (!current) {
      current = { start: seg.start, end: seg.end, text: cleanText };
      continue;
    }

    if (
      Math.max(current.end, seg.end) - current.start <= targetSeconds &&
      current.text.length < 135
    ) {
      current.end = Math.max(current.end, seg.end);
      current.text = `${current.text} ${cleanText}`.trim();
    } else {
      merged.push(current);
      current = { start: seg.start, end: seg.end, text: cleanText };
    }
  }

  if (current) merged.push(current);
  return merged;
}

async function sendAudioToGroq(
  bytes: Uint8Array,
  videoId: string,
  mimeType: string,
  groqKey: string
): Promise<CaptionSegment[]> {
  const ext = mimeType.includes("mp4") ? "m4a" : "webm";
  const form = new FormData();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  form.append(
    "file",
    new Blob([copy.buffer], { type: mimeType }),
    `${videoId}.${ext}`
  );
  form.append("model", "whisper-large-v3-turbo");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "segment");

  const groqRes = await fetch(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: form,
      signal: AbortSignal.timeout(45_000),
    }
  );

  if (!groqRes.ok) {
    const errText = await groqRes.text().catch(() => "");
    throw new Error(
      `Groq Whisper xatosi (${groqRes.status}): ${errText.slice(0, 120)}`
    );
  }

  const groqData = (await groqRes.json()) as {
    segments?: GroqVerboseSegment[];
  };

  const merged = mergeWhisperSegments(groqData.segments ?? [], 5);
  if (!merged.length) {
    throw new Error("Groq Whisper audioda nutq topmadi.");
  }
  return merged;
}

function storeFullCache(videoId: string, segments: CaptionSegment[]) {
  if (whisperFullCache.size >= 30) {
    const oldest = whisperFullCache.keys().next().value;
    if (oldest) whisperFullCache.delete(oldest);
  }
  whisperFullCache.set(videoId, segments);
  whisperPrefixCache.delete(videoId);
}

function startFullTranscriptionJob(
  videoId: string,
  stream: AudioStreamInfo,
  groqKey: string,
  onFullTranscript?: (segments: CaptionSegment[]) => void
): Promise<CaptionSegment[]> {
  const existing = inFlightFullPromises.get(videoId);
  if (existing) return existing;

  const job = (async () => {
    try {
      const fullBytes = await downloadFullAudioFast(stream);
      const fullSegments = await sendAudioToGroq(
        fullBytes,
        videoId,
        stream.mimeType,
        groqKey
      );
      storeFullCache(videoId, fullSegments);
      onFullTranscript?.(fullSegments);
      return fullSegments;
    } finally {
      inFlightFullPromises.delete(videoId);
    }
  })();

  inFlightFullPromises.set(videoId, job);
  return job;
}

/**
 * Transcribes a YouTube video's audio track using Groq Whisper Large v3 Turbo.
 *
 * Fast-Start optimization:
 * - When starting near the beginning (currentTime < 45s) on WebM/Opus streams,
 *   downloads ONLY the first 450KB (~60s) via &range=0-450000 (~0.4s download + ~0.8s Groq),
 *   returning dubbed segments in ~3s while transcribing the full video in the background.
 * - For seeks past 45s or Lookahead beyond the prefix, uses parallel &range= chunk downloads
 *   (5-10x faster than un-ranged YouTube downloads).
 */
export async function transcribeYouTubeWithGroq(
  videoId: string,
  options?: {
    currentTime?: number;
    /** Asked right before paid work starts; false stops it. */
    mayStart?: () => Promise<boolean>;
    onFullTranscript?: (segments: CaptionSegment[]) => void;
  }
): Promise<{ segments: CaptionSegment[]; isPartial: boolean }> {
  const currentTime = options?.currentTime ?? 0;

  const fullCached = whisperFullCache.get(videoId);
  if (fullCached) {
    return { segments: fullCached, isPartial: false };
  }

  // If a full job is already running and user needs segments beyond the prefix, await it
  const inFlight = inFlightFullPromises.get(videoId);
  const prefixCached = whisperPrefixCache.get(videoId);
  if (prefixCached) {
    const prefixEnd = prefixCached[prefixCached.length - 1]?.end ?? 0;
    if (currentTime + 15 < prefixEnd) {
      return { segments: prefixCached, isPartial: true };
    }
    if (inFlight) {
      const fullSegments = await inFlight;
      return { segments: fullSegments, isPartial: false };
    }
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) {
    throw new Error("GROQ_API_KEY sozlanmagan.");
  }

  const audioStream = await getYouTubeAudioStreamUrl(videoId);
  if (!audioStream) {
    throw new Error("YouTube audio oqimini olib bölmadi.");
  }
  if (options?.mayStart && !(await options.mayStart())) {
    throw new Error("Daily transcription limit reached.");
  }

  // Fast-Start path: first ~60s of WebM/Opus via &range=0-450000
  const canUseFastPrefix =
    currentTime < 45 &&
    audioStream.isWebm &&
    (audioStream.contentLength === 0 ||
      audioStream.contentLength > FAST_PREFIX_BYTES + 100_000);

  if (canUseFastPrefix) {
    try {
      const prefixBytes = await downloadByteRange(
        audioStream.url,
        0,
        FAST_PREFIX_BYTES - 1
      );
      const prefixSegments = await sendAudioToGroq(
        prefixBytes,
        videoId,
        audioStream.mimeType,
        groqKey
      );

      whisperPrefixCache.set(videoId, prefixSegments);

      // Start full-video transcription after the response is sent.
      // `after()` keeps the serverless function alive until it finishes
      // (up to the route's maxDuration); a plain floating promise would be
      // frozen on Vercel as soon as the response is returned.
      after(() =>
        startFullTranscriptionJob(
          videoId,
          audioStream,
          groqKey,
          options?.onFullTranscript
        ).catch((err) => {
          console.warn("[ovozchi-whisper] background transcription failed:", err);
        })
      );

      return { segments: prefixSegments, isPartial: true };
    } catch (err) {
      // If prefix slice fails to decode, fall back to fast parallel full download
      console.warn("[ovozchi-whisper] fast prefix failed:", err);
    }
  }

  const fullSegments = await startFullTranscriptionJob(
    videoId,
    audioStream,
    groqKey,
    options?.onFullTranscript
  );
  return { segments: fullSegments, isPartial: false };
}
