import { after, NextRequest, NextResponse } from "next/server";
import { translateAudioChunkToUzbek } from "@/lib/dubbing/translate";
import {
  isNaturalProvider,
  isNaturalVoiceAvailable,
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
import { billedLiveSeconds } from "@/lib/billing/billed-seconds";
import { recordUserSource } from "@/lib/analytics/user-source";
import {
  assertIdentityKnown,
  getQuotaStatus,
  limitMessage,
  pickAllowedVoice,
  quotaSummary,
  reserveQuota,
  resolveIdentity,
  settleQuota,
} from "@/lib/billing/quota";

/** Taken before the work; the real cost is known once the text is there. */
const RESERVED_SECONDS = 10;

export const maxDuration = 60;

// ~10s of Opus audio is about 210 KB of base64; this leaves headroom.
const MAX_AUDIO_BASE64_CHARS = 768 * 1024;
const MAX_BODY_BYTES = MAX_AUDIO_BASE64_CHARS + 16 * 1024;
// One viewer sends up to 16 pieces a minute, and a phone operator puts many
// viewers behind one IP. What a person may spend is limited by the quota.
const RATE_PER_MINUTE = 60;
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
  let refund: (() => Promise<void>) | null = null;
  try {
    const body = await guardJsonRequest<DubAudioRequestBody>(request, {
      routeKey: "dub-audio",
      maxBodyBytes: MAX_BODY_BYTES,
      ratePerMinute: RATE_PER_MINUTE,
    });

    const audioBase64 =
      typeof body.audioBase64 === "string" ? body.audioBase64.trim() : "";
    if (audioBase64.length < 100) {
      throw new ApiError("BAD_REQUEST", "Audio bölak topilmadi.", 400);
    }
    if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
      throw new ApiError("PAYLOAD_TOO_LARGE", "Audio bölak juda katta.", 413);
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(audioBase64)) {
      throw new ApiError("BAD_REQUEST", "Audio bölak notöğri formatda.", 400);
    }

    const mimeType = String(body.mimeType || "audio/webm").split(";")[0].trim();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new ApiError("BAD_REQUEST", "Audio formati qöllab-quvvatlanmaydi.", 400);
    }

    const videoTitle = String(body.videoTitle || "")
      .replace(/\s*-\s*YouTube$/i, "")
      .trim()
      .slice(0, 200);
    const identity = await resolveIdentity(request);
    assertIdentityKnown(identity);
    const quota = await getQuotaStatus(identity);
    const allowedVoice = pickAllowedVoice(
      normalizeVoiceOption(body.voice),
      quota,
      isNaturalVoiceAvailable()
    );
    if (!allowedVoice) {
      throw new ApiError(
        "LIMIT_REACHED",
        limitMessage(quota),
        402
      );
    }
    const voice: VoiceOption = allowedVoice;
    const spentOn = (seconds: number, natural: boolean) => ({
      edgeSec: natural ? 0 : seconds,
      naturalSec: natural ? seconds : 0,
    });
    const natural = voice.startsWith("voicelab");
    const reserved = await reserveQuota(identity, quota, spentOn(RESERVED_SECONDS, natural));
    if (reserved.refused) {
      throw new ApiError("LIMIT_REACHED", limitMessage(reserved.status), 402);
    }
    const settle = (seconds: number, onNatural = natural) =>
      settleQuota(identity, quota, reserved.reservation, spentOn(seconds, onNatural));
    refund = () => settle(0);

    const textUz = await translateAudioChunkToUzbek(
      audioBase64,
      mimeType,
      videoTitle
    );

    const geminiMs = Date.now() - t0;
    if (!textUz) {
      refund = null;
      after(() => settle(billedLiveSeconds("")));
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
        "Ovoz yaratiş vaqtinça işlamayapti.",
        502
      );
    }

    const billed = billedLiveSeconds(textUz);
    const spentNatural = isNaturalProvider(synthesized.provider) ? billed : 0;
    const spentEdge = isNaturalProvider(synthesized.provider) ? 0 : billed;
    refund = null;
    after(() => settle(billed, isNaturalProvider(synthesized.provider)));
    after(() => recordUserSource(request, identity));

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
    if (refund) after(refund);
    return handleRouteError(request, err);
  }
}
