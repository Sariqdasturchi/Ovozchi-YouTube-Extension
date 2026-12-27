export interface CaptionSegment {
  /** Dublyaj ovozi shu vaqtgacha cho'zilishi mumkin (keyingi gapgacha bo'lgan pauza). */
  slotEnd?: number;
  start: number;
  end: number;
  text: string;
}

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string;
}

interface Json3Event {
  tStartMs?: number;
  dDurationMs?: number;
  segs?: Array<{ utf8?: string }>;
}

async function fetchCaptionTracksViaInnertube(
  videoId: string
): Promise<CaptionTrack[]> {
  const res = await fetch(
    "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "com.google.android.youtube/19.29.37 (Linux; U; Android 14)",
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
      signal: AbortSignal.timeout(6_000),
    }
  );

  if (!res.ok) return [];
  const data = (await res.json()) as {
    captions?: {
      playerCaptionsTracklistRenderer?: {
        captionTracks?: CaptionTrack[];
      };
    };
  };

  return data.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
}

async function fetchCaptionTracksViaWatchPage(
  videoId: string
): Promise<CaptionTrack[]> {
  const watchRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
    cache: "no-store",
      signal: AbortSignal.timeout(6_000),
  });

  if (!watchRes.ok) return [];
  const html = await watchRes.text();
  const tracksMatch = html.match(/"captionTracks":(\[[\s\S]*?\])/);
  if (!tracksMatch) return [];

  try {
    return JSON.parse(tracksMatch[1]) as CaptionTrack[];
  } catch {
    return [];
  }
}

/**
 * Fetches YouTube subtitles for a videoId (Innertube Android API with Watch Page fallback)
 * and merges short lines into natural 6–10s speaking chunks.
 */
export async function fetchYouTubeCaptions(
  videoId: string
): Promise<CaptionSegment[]> {
  let tracks = await fetchCaptionTracksViaInnertube(videoId);
  if (!tracks.length) {
    tracks = await fetchCaptionTracksViaWatchPage(videoId);
  }

  if (!tracks.length) {
    throw new Error("Bu videoda subtitrlar topilmadi.");
  }

  // Prefer manual English -> auto English -> Russian -> first available track
  const selectedTrack =
    tracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ??
    tracks.find((t) => t.languageCode.startsWith("en")) ??
    tracks.find((t) => t.languageCode.startsWith("ru")) ??
    tracks[0];

  const captionUrl = selectedTrack.baseUrl.includes("fmt=")
    ? selectedTrack.baseUrl.replace(/fmt=[^&]+/, "fmt=json3")
    : `${selectedTrack.baseUrl}&fmt=json3`;

  const captionRes = await fetch(captionUrl, {
    headers: {
      "User-Agent": "com.google.android.youtube/19.29.37 (Linux; U; Android 14)",
    },
    cache: "no-store",
      signal: AbortSignal.timeout(6_000),
  });

  if (!captionRes.ok) {
    throw new Error("Subtitr faylini olib bölmadi.");
  }

  const textBody = await captionRes.text();
  if (!textBody.trim()) {
    throw new Error("Subtitr böş qaytdi.");
  }

  const json = JSON.parse(textBody) as { events?: Json3Event[] };
  const rawSegments: CaptionSegment[] = [];

  for (const ev of json.events ?? []) {
    if (!ev.segs || typeof ev.tStartMs !== "number") continue;
    const text = ev.segs
      .map((s) => s.utf8 ?? "")
      .join("")
      .replace(/\s+/g, " ")
      .trim();

    if (!text) continue;
    const start = ev.tStartMs / 1000;
    const duration = (ev.dDurationMs ?? 2500) / 1000;
    rawSegments.push({ start, end: start + duration, text });
  }

  return mergeCaptionSegments(rawSegments, 5);
}

function mergeCaptionSegments(
  segments: CaptionSegment[],
  targetSeconds: number
): CaptionSegment[] {
  const merged: CaptionSegment[] = [];
  let current: CaptionSegment | null = null;

  for (const seg of segments) {
    if (!current) {
      current = { ...seg };
      continue;
    }

    const combinedDuration = Math.max(current.end, seg.end) - current.start;
    if (combinedDuration <= targetSeconds && current.text.length < 135) {
      current.end = Math.max(current.end, seg.end);
      current.text = `${current.text} ${seg.text}`.trim();
    } else {
      merged.push(current);
      current = { ...seg };
    }
  }

  if (current) {
    merged.push(current);
  }

  return merged;
}
