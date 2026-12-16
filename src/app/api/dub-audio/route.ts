import { after, NextRequest, NextResponse } from "next/server";
import { translateAudioChunkToUzbek } from "@/lib/dubbing/translate";
import {
  isVoiceLabAvailable,
  normalizeVoiceOption,
  synthesizeUzbekSpeech,
  type VoiceOption,
} from "@/lib/dubbing/tts";
import {
  ApiError,
  corsHeaders,
  guardJsonRequest,
  handleRouteError,
} from "@/lib/api/guard";
import {
  consumeQuota,
  getQuotaStatus,
  pickAllowedVoice,
  quotaSummary,
  resolveIdentity,
} from "@/lib/billing/quota";

/** Live mode has no caption timing: estimate speech length from the text. */
const CHARS_PER_SECOND = 14;
const MAX_BILLED_SECONDS = 15;

export const maxDuration = 60;

// ~10s of Opus audio is well under 300 KB; 2 MB of base64 leaves headroom.
const MAX_AUDIO_BASE64_CHARS = 2 * 1024 * 1024;
const MAX_BODY_BYTES = MAX_AUDIO_BASE64_CHARS + 16 * 1024;
const RATE_PER_MINUTE = 15;
const ALLOWED_MIME_TYPES = new Set(["audio/webm", "audio/ogg", "audio/mp4"]);

interface DubAudioRequestBody {
  audioBase64?: unknown;
  mimeType?: unknown;
  videoTitle?: unknown;
  voice?: string;
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: NextRequest) {
  const t0 = Date.now();
  try {
    const body = await guardJsonRequest<DubAudioRequestBody>(request, {
      routeKey: "dub-audio",
      maxBodyBytes: MAX_BODY_BYTES,
      ratePerMinute: RATE_PER_MINUTE,
    });

    const audioBase64 =
      typeof body.audioBase64 === "string" ? body.audioBase64.trim() : "";
    if (audioBase64.length < 100) {
      throw new ApiError("BAD_REQUEST", "Audio bo'lak topilmadi.", 400);
    }
    if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
      throw new ApiError("PAYLOAD_TOO_LARGE", "Audio bo'lak juda katta.", 413);
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(audioBase64)) {
      throw new ApiError("BAD_REQUEST", "Audio bo'lak noto'g'ri formatda.", 400);
    }

    const mimeType = String(body.mimeType || "audio/webm").split(";")[0].trim();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new ApiError("BAD_REQUEST", "Audio formati qo'llab-quvvatlanmaydi.", 400);
    }

    const videoTitle = String(body.videoTitle || "")
      .replace(/\s*-\s*YouTube$/i, "")
      .trim()
      .slice(0, 200);
    const identity = await resolveIdentity(request);
    const quota = await getQuotaStatus(identity);
    const allowedVoice = pickAllowedVoice(
      normalizeVoiceOption(body.voice),
      quota,
      isVoiceLabAvailable()
    );
    if (!allowedVoice) {
      throw new ApiError(
        "LIMIT_REACHED",
        quota.plan === "premium"
          ? "Bugungi limit tugadi. Ertaga yana davom eting."
          : "Bugungi bepul 30 daqiqa tugadi. Premium bilan ko'proq tinglang.",
        402
      );
    }
    const voice: VoiceOption = allowedVoice;

    const textUz = await translateAudioChunkToUzbek(
      audioBase64,
      mimeType,
      videoTitle
    );

    const geminiMs = Date.now() - t0;
    if (!textUz) {
      return NextResponse.json(
        { status: "silence", textUz: "", audioDataUrl: null },
        { headers: corsHeaders(request) }
      );
    }

    let synthesized;
    try {
      synthesized = await synthesizeUzbekSpeech(textUz, voice);
    } catch (err) {
      console.warn("[ovozchi-dub-audio] TTS failed:", err);
      throw new ApiError(
        "TTS_FAILED",
        "Ovoz yaratish vaqtincha ishlamayapti.",
        502
      );
    }

    const billed = Math.min(
      MAX_BILLED_SECONDS,
      Math.max(1, textUz.length / CHARS_PER_SECOND)
    );
    const spentNatural = synthesized.provider === "voicelab" ? billed : 0;
    const spentEdge = synthesized.provider === "voicelab" ? 0 : billed;
    after(() =>
      consumeQuota(identity, quota, { edgeSec: spentEdge, naturalSec: spentNatural })
    );

    console.log(
      `[ovozchi-dub-audio] audio=${Math.round((audioBase64.length * 3) / 4 / 1024)}KB ` +
        `gemini=${geminiMs}ms tts=${Date.now() - t0 - geminiMs}ms total=${Date.now() - t0}ms`
    );
    return NextResponse.json(
      {
        status: "ready",
        voice,
        provider: synthesized.provider,
        quota: quotaSummary(quota, spentEdge, spentNatural),
        textUz,
        audioDataUrl: synthesized.audioDataUrl,
      },
      { headers: corsHeaders(request) }
    );
  } catch (err) {
    return handleRouteError(request, err);
  }
}
