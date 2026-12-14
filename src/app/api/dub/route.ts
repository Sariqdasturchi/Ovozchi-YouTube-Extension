import { NextRequest, NextResponse } from "next/server";
import {
  fetchYouTubeCaptions,
  type CaptionSegment,
} from "@/lib/dubbing/captions";
import { transcribeYouTubeWithGroq } from "@/lib/dubbing/whisper";
import { translateSegmentsToUzbek } from "@/lib/dubbing/translate";
import {
  normalizeVoiceOption,
  synthesizeUzbekSpeech,
  type VoiceOption,
} from "@/lib/dubbing/tts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

interface DubRequestBody {
  videoId?: string;
  videoTitle?: string;
  currentTime?: number;
  playbackRate?: number;
  voice?: string;
  maxSegments?: number;
  captions?: CaptionSegment[];
}

interface DubSegmentResponse {
  id: string;
  start: number;
  end: number;
  textOriginal: string;
  textUz: string;
  audioDataUrl: string;
  provider: "elevenlabs" | "edge";
}

// Per-video caption cache (avoid re-fetching captions or re-running Whisper on Lookahead calls)
const videoCaptionCache = new Map<
  string,
  {
    source: "captions" | "groq-whisper";
    segments: CaptionSegment[];
    isPartial?: boolean;
  }
>();

// Dubbed audio chunk cache
const segmentCache = new Map<string, DubSegmentResponse[]>();

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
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
    normalized.push({ start, end, text: seg.text.trim() });
  }
  return normalized;
}

async function resolveVideoCaptions(
  videoId: string,
  currentTime: number,
  browserCaptions?: CaptionSegment[]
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

  // Tier 1: Browser-extracted YouTube captions
  if (Array.isArray(browserCaptions) && browserCaptions.length > 0) {
    const entry = {
      source: "captions" as const,
      segments: normalizeCaptionTimeline(browserCaptions),
      isPartial: false,
    };
    videoCaptionCache.set(videoId, entry);
    return entry;
  }

  // Tier 2: Server-side YouTube captions (fast timeout so we don't stall Whisper)
  if (!cached) {
    try {
      const ytCaptions = await fetchYouTubeCaptions(videoId);
      if (ytCaptions.length > 0) {
        const entry = {
          source: "captions" as const,
          segments: normalizeCaptionTimeline(ytCaptions),
          isPartial: false,
        };
        videoCaptionCache.set(videoId, entry);
        return entry;
      }
    } catch {
      // Fall through to Groq Whisper
    }
  }

  // Tier 3: Server-side Groq Whisper Large v3 Turbo (Fast 60s prefix + background full upgrade)
  if (process.env.GROQ_API_KEY?.trim()) {
    const { segments: whisperSegments, isPartial } =
      await transcribeYouTubeWithGroq(videoId, {
        currentTime,
        onFullTranscript: (fullSegments) => {
          videoCaptionCache.set(videoId, {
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
    videoCaptionCache.set(videoId, entry);
    return entry;
  }

  throw new Error("Subtitr topilmadi va GROQ_API_KEY sozlanmagan.");
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as DubRequestBody;
    const videoId = body.videoId?.trim();

    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return NextResponse.json(
        { error: "Noto'g'ri YouTube videoId yuborildi." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const videoTitle = (body.videoTitle || "")
      .replace(/\s*-\s*YouTube$/i, "")
      .trim();
    const currentTime = Math.max(0, Number(body.currentTime ?? 0));
    const playbackRate = Math.min(2, Math.max(0.5, Number(body.playbackRate ?? 1)));
    const voice: VoiceOption = normalizeVoiceOption(body.voice);
    const maxSegments = Math.min(6, Math.max(1, Number(body.maxSegments ?? 4)));

    const { source, segments: allCaptions, isPartial } =
      await resolveVideoCaptions(videoId, currentTime, body.captions);

    const remaining = allCaptions.filter((seg) => seg.end > currentTime + 0.15);
    const upcoming = remaining.slice(0, maxSegments);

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
        { headers: CORS_HEADERS }
      );
    }

    const lastSeg = upcoming[upcoming.length - 1];
    const hasMore = Boolean(isPartial) || remaining.length > upcoming.length;
    const nextOffsetTime = Number((lastSeg.end + 0.05).toFixed(2));

    const cacheKey = `${videoId}:${Math.round(upcoming[0].start * 10)}:${voice}:${upcoming.length}`;
    const cachedSegments = segmentCache.get(cacheKey);
    if (cachedSegments) {
      return NextResponse.json(
        {
          videoId,
          status: "ready",
          source,
          cached: true,
          voice,
          duckingVolume: 0.15,
          playbackRate,
          hasMore,
          nextOffsetTime,
          segments: cachedSegments,
        },
        { headers: CORS_HEADERS }
      );
    }

    const translated = await translateSegmentsToUzbek(upcoming, videoTitle);

    const dubbedSegments: DubSegmentResponse[] = await Promise.all(
      translated.map(async (seg) => {
        const { audioDataUrl, provider } = await synthesizeUzbekSpeech(
          seg.textUz,
          voice
        );
        return {
          id: `${videoId}-${Math.round(seg.start * 100)}-${Math.round(seg.end * 100)}`,
          start: seg.start,
          end: seg.end,
          textOriginal: seg.text,
          textUz: seg.textUz,
          audioDataUrl,
          provider,
        };
      })
    );

    if (segmentCache.size >= 150) {
      const oldestKey = segmentCache.keys().next().value;
      if (oldestKey) segmentCache.delete(oldestKey);
    }
    segmentCache.set(cacheKey, dubbedSegments);

    return NextResponse.json(
      {
        videoId,
        status: "ready",
        source,
        cached: false,
        voice,
        duckingVolume: 0.15,
        playbackRate,
        hasMore,
        nextOffsetTime,
        segments: dubbedSegments,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Dublyaj jarayonida kutilmagan xatolik yuz berdi.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
