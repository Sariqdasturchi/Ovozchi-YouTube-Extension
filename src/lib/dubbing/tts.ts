import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { withTimeout } from "@/lib/api/guard";
import {
  parseSpeechTextStyle,
  prepareUzbekSpeechText,
} from "@/lib/dubbing/speech-text.mjs";
import {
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

export type TtsProvider = "edge" | "voicelab" | "elevenlabs";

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

const EDGE_TIMEOUT_MS = 7_000;
const VOICELAB_TIMEOUT_MS = 25_000;
/** Pauses before Edge is tried again; it often drops single connections. */
const EDGE_RETRY_PAUSES_MS = [300, 900];
/** With less time than this left, another Edge attempt cannot finish. */
const EDGE_MIN_MS = 1_500;
/** Kept for Edge when the natural voice fails or is too slow. */
const EDGE_RESERVE_MS = 5_000;
/** For callers without their own deadline. */
const DEFAULT_BUDGET_MS = 14_000;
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
 * Whether the natural voice can be made now. With an ElevenLabs key only
 * ElevenLabs is used: VoiceLab speakers would mix into the same video.
 */
export function isNaturalVoiceAvailable(): boolean {
  return isElevenLabsConfigured() ? isElevenLabsAvailable() : isVoiceLabAvailable();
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
  rate = 1,
  deadline = Infinity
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
      Math.max(1, Math.min(EDGE_TIMEOUT_MS, deadline - Date.now())),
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
  targetSeconds: number | undefined,
  deadline: number
): Promise<string> {
  if (!targetSeconds || targetSeconds <= 0) {
    return synthesizeWithEdgeTts(text, gender, EDGE_MIN_RATE, deadline);
  }
  const estimated = text.length / EDGE_CHARS_PER_SECOND;
  let rate = clampRate(estimated / (targetSeconds * FIT_TOLERANCE));
  let audio = await synthesizeWithEdgeTts(text, gender, rate, deadline);

  const actual = edgeMp3Seconds(audio);
  if (
    actual > targetSeconds * FIT_TOLERANCE &&
    rate < EDGE_MAX_RATE &&
    deadline - Date.now() > EDGE_MIN_MS
  ) {
    rate = clampRate((rate * actual) / (targetSeconds * FIT_TOLERANCE));
    try {
      audio = await synthesizeWithEdgeTts(text, gender, rate, deadline);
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
  apiKey: string,
  timeoutMs: number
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
    signal: AbortSignal.timeout(Math.min(VOICELAB_TIMEOUT_MS, timeoutMs)),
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
 * Synthesizes Uzbek speech: the natural voice via ElevenLabs (or VoiceLab
 * when there is no ElevenLabs key), otherwise Edge TTS (free neural voices).
 * Natural voice failures fall back to Edge TTS, and Edge TTS is tried up to
 * three times while there is time left.
 */
export async function synthesizeUzbekSpeech(
  textUz: string,
  voice: VoiceOption = "edge-male",
  /** Video'dagi shu gap uchun ajratilgan vaqt (soniya), ma'lum bo'lsa. */
  targetSeconds?: number,
  /** Lug'atda yo'q inglizcha atamalarning o'qilishi. */
  readings?: Record<string, string>,
  /** Answer before this moment (ms), whatever the voice services do. */
  deadline = Date.now() + DEFAULT_BUDGET_MS
): Promise<SynthesizeResult> {
  const naturalDeadline = deadline - EDGE_RESERVE_MS;
  const gender = voice.endsWith("female") ? "female" : "male";
  // Clean the text for speech: apostrophes, numbers, code symbols. VoiceLab's
  // spelling style is configurable until we pick the one that sounds best.
  const edgeText = prepareUzbekSpeechText(textUz, "ascii", readings) || textUz;

  if (voice === "voicelab-male" || voice === "voicelab-female") {
    if (isElevenLabsConfigured()) {
      if (isElevenLabsAvailable()) {
        try {
          return {
            audioDataUrl: await synthesizeWithElevenLabs(edgeText, gender, naturalDeadline),
            provider: "elevenlabs",
          };
        } catch (err) {
          console.warn("[ovozchi-tts] ElevenLabs failed, using Edge TTS:", err);
        }
      }
    } else if (isVoiceLabAvailable()) {
      const apiKey = getVoiceLabKey() ?? "";
      try {
        return {
          audioDataUrl: await synthesizeWithVoiceLab(
            prepareUzbekSpeechText(
              textUz,
              parseSpeechTextStyle(process.env.VOICELAB_TEXT_STYLE),
              readings
            ) || textUz,
            gender,
            apiKey,
            Math.max(1, naturalDeadline - Date.now())
          ),
          provider: "voicelab",
        };
      } catch (err) {
        console.warn("[ovozchi-tts] VoiceLab failed, using Edge TTS:", err);
      }
    }
  }

  for (let attempt = 0; ; attempt++) {
    try {
      return {
        audioDataUrl: await synthesizeEdgeFitted(edgeText, gender, targetSeconds, deadline),
        provider: "edge",
      };
    } catch (err) {
      const pause = EDGE_RETRY_PAUSES_MS[attempt];
      if (pause === undefined || Date.now() + pause + EDGE_MIN_MS > deadline) throw err;
      console.warn("[ovozchi-tts] Edge TTS failed, trying again:", err);
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  }
}
