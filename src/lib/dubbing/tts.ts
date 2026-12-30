import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { withTimeout } from "@/lib/api/guard";
import {
  parseSpeechTextStyle,
  prepareUzbekSpeechText,
} from "@/lib/dubbing/speech-text.mjs";
import {
  googleCacheTag,
  isGoogleVoiceAvailable,
  synthesizeWithGoogle,
} from "@/lib/dubbing/google-voice";
import {
  elevenLabsCacheTag,
  isElevenLabsAvailable,
  isElevenLabsConfigured,
  synthesizeWithElevenLabs,
} from "@/lib/dubbing/elevenlabs";
import { tightenPauses } from "@/lib/dubbing/tighten-pauses.mjs";
import { wavToMp3 } from "@/lib/dubbing/wav-to-mp3.mjs";

export type VoiceOption =
  | "edge-male"
  | "edge-female"
  | "voicelab-male"
  | "voicelab-female";

/** Tabiiy ovozni yaratadigan xizmatlar. */
export const NATURAL_ENGINES = ["google", "elevenlabs", "voicelab"] as const;
export type NaturalEngine = (typeof NATURAL_ENGINES)[number];

export type TtsProvider = "edge" | NaturalEngine;

/** Tabiiy ovoz daqiqasidan yechiladigan ovozmi (Edge bepul). */
export function isNaturalProvider(provider: TtsProvider): boolean {
  return provider !== "edge";
}

export interface SynthesizeResult {
  audioDataUrl: string;
  provider: TtsProvider;
}

const VALID_VOICES = new Set<VoiceOption>([
  "edge-male",
  "edge-female",
  "voicelab-male",
  "voicelab-female",
]);

const EDGE_TIMEOUT_MS = 12_000;
const VOICELAB_TIMEOUT_MS = 25_000;
const VOICELAB_BASE_URL = "https://api.voicelab.uz";
// Eng ravon va tez gapiradigan ovozlar (2026-12-24 da tanlangan).
// Almashtirilsa, dub-cache.ts dagi NATURAL_CACHE_VERSION ham oshirilsin.
const VOICELAB_VOICE_IDS = {
  male: "voice_fa56cecf-9b0b-45ba-9ec3-494efb5b301f", // Javohir
  female: "voice_01J9NEUTRAL0000000000000001", // Gulnoza
};

export function normalizeVoiceOption(input?: string): VoiceOption {
  if (input && VALID_VOICES.has(input as VoiceOption)) {
    return input as VoiceOption;
  }
  // "voicelab-*" is the name clients use for the natural voice, whichever
  // service makes it. Very old extension settings said "elevenlabs-*".
  if (input === "elevenlabs-male") return "voicelab-male";
  if (input === "elevenlabs-female") return "voicelab-female";
  return "edge-male";
}

function getVoiceLabKey(): string | undefined {
  return (
    process.env.VOICELAB_API_KEY?.trim() || process.env.AISHA_API_KEY?.trim()
  );
}

// When VoiceLab says credits are exhausted (402), stop calling it for a while
// so a video is not dubbed in two different voices.
let voiceLabDisabledUntil = 0;
const VOICELAB_COOLDOWN_MS = 10 * 60 * 1000;

/** Whether VoiceLab (Uzbek-native voices) is configured and usable now. */
function isVoiceLabAvailable(): boolean {
  return Boolean(getVoiceLabKey()) && Date.now() >= voiceLabDisabledUntil;
}

/**
 * The service that makes the natural voice now, or null when none can. One
 * request uses one engine: other speakers would mix into the same video.
 * NATURAL_VOICE=elevenlabs turns Google off without a release.
 */
export function naturalEngine(): NaturalEngine | null {
  const only = process.env.NATURAL_VOICE?.trim();
  if (only !== "elevenlabs" && isGoogleVoiceAvailable()) return "google";
  if (isElevenLabsConfigured()) return isElevenLabsAvailable() ? "elevenlabs" : null;
  return isVoiceLabAvailable() ? "voicelab" : null;
}

export function isNaturalVoiceAvailable(): boolean {
  return naturalEngine() !== null;
}

/** Part of the cache key that names the speaker. */
export function naturalCacheTag(engine: NaturalEngine, voice: VoiceOption): string {
  const gender = voice.endsWith("female") ? "female" : "male";
  if (engine === "google") return `|${googleCacheTag(gender)}`;
  if (engine === "elevenlabs") return `|${elevenLabsCacheTag(gender)}`;
  return "";
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function synthesizeWithEdgeTts(
  textUz: string,
  gender: "male" | "female",
  rate = 1
): Promise<string> {
  const edgeVoice =
    gender === "female" ? "uz-UZ-MadinaNeural" : "uz-UZ-SardorNeural";
  const tts = new MsEdgeTTS();

  try {
    const run = async () => {
      await tts.setMetadata(
        edgeVoice,
        OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
      );
      // The text goes into an SSML (XML) template, so &, < and > must be
      // escaped; otherwise Edge silently returns no audio.
      const percent = Math.round((rate - 1) * 100);
      const { audioStream } = tts.toStream(
        escapeXml(textUz),
        percent > 0 ? { rate: `+${percent}%` } : undefined
      );

      const chunks: Buffer[] = [];
      await new Promise<void>((resolve, reject) => {
        audioStream.on("data", (chunk: Buffer | Uint8Array) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        audioStream.on("end", () => resolve());
        audioStream.on("error", (err: Error) => reject(err));
      });

      const audioBuffer = Buffer.concat(chunks);
      if (!audioBuffer.byteLength) {
        throw new Error(
          `Edge TTS böş audio qaytardi (matn: "${textUz.slice(0, 80)}").`
        );
      }
      return `data:audio/mp3;base64,${audioBuffer.toString("base64")}`;
    };

    return await withTimeout(
      run(),
      EDGE_TIMEOUT_MS,
      () => new Error("Edge TTS javob bermadi (timeout).")
    );
  } finally {
    try {
      tts.close();
    } catch {
      // socket already closed
    }
  }
}

// --- Ovozni video vaqtiga sig'dirish ---
// Edge uz-UZ ovozi 1x tezlikda ~14 belgi/soniya o'qiydi.
export const EDGE_CHARS_PER_SECOND = 14;
// Gapdan gapga tezlik sakramasligi uchun oraliq tor: eng sekin gap ham jonli
// eshitiladi, sig'magan gapni esa tarjima qisqartiradi (translate.ts).
const EDGE_MIN_RATE = 1.08;
export const EDGE_MAX_RATE = 1.25;
// Audio slotdan shuncha uzun bo'lsa ham kengaytma bemalol sig'diradi.
export const FIT_TOLERANCE = 1.15;

/** 48 kbit/s mono MP3 uchun audio davomiyligi (soniya). */
function edgeMp3Seconds(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bytes = Math.floor((base64.length * 3) / 4);
  return (bytes * 8) / 48_000;
}

function clampRate(rate: number): number {
  return Math.min(EDGE_MAX_RATE, Math.max(EDGE_MIN_RATE, rate));
}

/**
 * Edge TTS bilan ovoz yaratadi va u video slotiga sig'masa, tezlikni
 * oshirib bir marta qayta yaratadi. Shunda kengaytma gapni o'rtasidan
 * kesib keyingisiga o'tib ketmaydi.
 */
async function synthesizeEdgeFitted(
  text: string,
  gender: "male" | "female",
  targetSeconds?: number
): Promise<string> {
  if (!targetSeconds || targetSeconds <= 0) {
    return synthesizeWithEdgeTts(text, gender, EDGE_MIN_RATE);
  }
  const estimated = text.length / EDGE_CHARS_PER_SECOND;
  let rate = clampRate(estimated / (targetSeconds * FIT_TOLERANCE));
  let audio = await synthesizeWithEdgeTts(text, gender, rate);

  const actual = edgeMp3Seconds(audio);
  if (actual > targetSeconds * FIT_TOLERANCE && rate < EDGE_MAX_RATE) {
    rate = clampRate((rate * actual) / (targetSeconds * FIT_TOLERANCE));
    try {
      audio = await synthesizeWithEdgeTts(text, gender, rate);
    } catch {
      // birinchi variant qoladi
    }
  }
  return audio;
}

// --- VoiceLab (https://docs.voicelab.uz) ---

async function synthesizeWithVoiceLab(
  textUz: string,
  gender: "male" | "female",
  apiKey: string
): Promise<string> {
  const body: Record<string, unknown> = {
    text: textUz.slice(0, 1000),
    voice_id: VOICELAB_VOICE_IDS[gender],
    language: "uz",
    speed: 1,
  };
  const model = process.env.VOICELAB_MODEL_ID?.trim();
  if (model) body.model_id = model;

  const response = await fetch(`${VOICELAB_BASE_URL}/v1/tts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(VOICELAB_TIMEOUT_MS),
  });

  if (response.status !== 200) {
    const errText = await response.text().catch(() => "");
    if (response.status === 402 || response.status === 401 || response.status === 403) {
      voiceLabDisabledUntil = Date.now() + VOICELAB_COOLDOWN_MS;
    }
    throw new Error(
      `VoiceLab xatosi (${response.status}): ${errText.slice(0, 200)}`
    );
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.byteLength) throw new Error("VoiceLab böş audio qaytardi.");
  const wav = tightenPauses(bytes);
  let mp3: Buffer | null = null;
  try {
    mp3 = wavToMp3(wav);
  } catch (err) {
    console.warn("[ovozchi-tts] MP3 encoding failed, sending WAV:", err);
  }
  return mp3
    ? `data:audio/mp3;base64,${mp3.toString("base64")}`
    : `data:audio/wav;base64,${wav.toString("base64")}`;
}

/**
 * Synthesizes Uzbek speech: the natural voice via `engine`, otherwise
 * Edge TTS (free neural voices). A failed natural voice falls back to
 * ElevenLabs, then Edge TTS, and Edge TTS is retried once before giving up.
 */
export async function synthesizeUzbekSpeech(
  textUz: string,
  voice: VoiceOption = "edge-male",
  /** Video'dagi shu gap uchun ajratilgan vaqt (soniya), ma'lum bo'lsa. */
  targetSeconds?: number,
  /** Lug'atda yo'q inglizcha atamalarning o'qilishi. */
  readings?: Record<string, string>,
  /** Tabiiy ovoz uchun: so'rov boshida tanlangan xizmat. */
  engine: NaturalEngine | null = naturalEngine()
): Promise<SynthesizeResult> {
  const gender = voice.endsWith("female") ? "female" : "male";
  // Clean the text for speech: apostrophes, numbers, code symbols. VoiceLab's
  // spelling style is configurable until we pick the one that sounds best.
  const edgeText = prepareUzbekSpeechText(textUz, "ascii", readings) || textUz;

  if (engine && (voice === "voicelab-male" || voice === "voicelab-female")) {
    try {
      const audioDataUrl =
        engine === "google"
          ? await synthesizeWithGoogle(edgeText, gender)
          : engine === "elevenlabs"
            ? await synthesizeWithElevenLabs(edgeText, gender)
            : await synthesizeWithVoiceLab(
                prepareUzbekSpeechText(
                  textUz,
                  parseSpeechTextStyle(process.env.VOICELAB_TEXT_STYLE),
                  readings
                ) || textUz,
                gender,
                getVoiceLabKey() ?? ""
              );
      return { audioDataUrl, provider: engine };
    } catch (err) {
      console.warn(`[ovozchi-tts] ${engine} failed:`, err);
      // Another natural voice is closer to what was paid for than Edge.
      if (engine === "google" && isElevenLabsAvailable()) {
        return synthesizeUzbekSpeech(textUz, voice, targetSeconds, readings, "elevenlabs");
      }
    }
  }

  try {
    return {
      audioDataUrl: await synthesizeEdgeFitted(edgeText, gender, targetSeconds),
      provider: "edge",
    };
  } catch (firstErr) {
    console.warn("[ovozchi-tts] Edge TTS failed, retrying once:", firstErr);
    return {
      audioDataUrl: await synthesizeWithEdgeTts(edgeText, gender),
      provider: "edge",
    };
  }
}
