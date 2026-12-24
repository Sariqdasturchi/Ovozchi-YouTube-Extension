import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { withTimeout } from "@/lib/api/guard";
import {
  parseSpeechTextStyle,
  prepareUzbekSpeechText,
} from "@/lib/dubbing/speech-text.mjs";
import { tightenPauses } from "@/lib/dubbing/tighten-pauses.mjs";

export type VoiceOption =
  | "edge-male"
  | "edge-female"
  | "voicelab-male"
  | "voicelab-female";

export type TtsProvider = "edge" | "voicelab";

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
// Javohir: eng ravon va tez gapiradigan erkak ovozi (2026-12-24 da tanlangan).
// Almashtirilsa, dub-cache.ts dagi NATURAL_MALE_CACHE_VERSION ham oshirilsin.
const VOICELAB_MALE_VOICE_ID = "voice_fa56cecf-9b0b-45ba-9ec3-494efb5b301f";

export function normalizeVoiceOption(input?: string): VoiceOption {
  if (input && VALID_VOICES.has(input as VoiceOption)) {
    return input as VoiceOption;
  }
  // ElevenLabs was removed; old extension settings move to VoiceLab.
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
export function isVoiceLabAvailable(): boolean {
  return Boolean(getVoiceLabKey()) && Date.now() >= voiceLabDisabledUntil;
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
const EDGE_CHARS_PER_SECOND = 14;
// Kengaytma o'zi yana 1.45x gacha tezlatadi; serverda shu oraliqda qolamiz.
const EDGE_MAX_RATE = 1.6;
// Audio slotdan shuncha uzun bo'lsa ham kengaytma bemalol sig'diradi.
const FIT_TOLERANCE = 1.15;

/** 48 kbit/s mono MP3 uchun audio davomiyligi (soniya). */
function edgeMp3Seconds(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bytes = Math.floor((base64.length * 3) / 4);
  return (bytes * 8) / 48_000;
}

function clampRate(rate: number): number {
  return Math.min(EDGE_MAX_RATE, Math.max(1, rate));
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
    return synthesizeWithEdgeTts(text, gender);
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

interface VoiceLabVoice {
  id: string;
  name: string;
  gender: string;
}

let voiceLabVoicesPromise: Promise<VoiceLabVoice[]> | null = null;

/** Lists Uzbek voices once per server instance. */
function listVoiceLabVoices(apiKey: string): Promise<VoiceLabVoice[]> {
  if (!voiceLabVoicesPromise) {
    voiceLabVoicesPromise = (async () => {
      const res = await fetch(`${VOICELAB_BASE_URL}/v1/voices?language=uz`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        throw new Error(`VoiceLab ovozlar röyxati xatosi (${res.status})`);
      }
      const data = (await res.json()) as unknown;
      const list = Array.isArray(data)
        ? data
        : ((data as Record<string, unknown>).voices ??
            (data as Record<string, unknown>).data ??
            (data as Record<string, unknown>).items ??
            []);
      return (list as Array<Record<string, unknown>>).map((v) => {
        const labels = (v.labels ?? {}) as Record<string, unknown>;
        return {
          id: String(v.voice_id ?? v.id ?? ""),
          name: String(v.name ?? ""),
          gender: String(v.gender ?? labels.gender ?? "").toLowerCase(),
        };
      }).filter((v) => v.id);
    })().catch((err) => {
      voiceLabVoicesPromise = null; // retry next time
      throw err;
    });
  }
  return voiceLabVoicesPromise;
}

async function resolveVoiceLabVoiceId(
  apiKey: string,
  gender: "male" | "female"
): Promise<string> {
  if (gender === "male") return VOICELAB_MALE_VOICE_ID;
  const fromEnv = process.env.VOICELAB_VOICE_FEMALE?.trim();
  if (fromEnv) return fromEnv;

  const voices = await listVoiceLabVoices(apiKey);
  const match =
    voices.find((v) => v.gender.startsWith(gender)) ?? voices[0];
  if (!match) throw new Error("VoiceLab'da özbekça ovoz topilmadi.");
  return match.id;
}

async function synthesizeWithVoiceLab(
  textUz: string,
  gender: "male" | "female",
  apiKey: string
): Promise<string> {
  const voiceId = await resolveVoiceLabVoiceId(apiKey, gender);
  const body: Record<string, unknown> = {
    text: textUz.slice(0, 1000),
    voice_id: voiceId,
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
  return `data:audio/wav;base64,${tightenPauses(bytes).toString("base64")}`;
}

/**
 * Synthesizes natural Uzbek speech via VoiceLab (Uzbek-native voices) or
 * Edge TTS (free neural voices). VoiceLab failures fall back to Edge TTS,
 * and Edge TTS is retried once before giving up.
 */
export async function synthesizeUzbekSpeech(
  textUz: string,
  voice: VoiceOption = "edge-male",
  /** Video'dagi shu gap uchun ajratilgan vaqt (soniya), ma'lum bo'lsa. */
  targetSeconds?: number
): Promise<SynthesizeResult> {
  const gender = voice.endsWith("female") ? "female" : "male";
  // Clean the text for speech: apostrophes, numbers, code symbols. VoiceLab's
  // spelling style is configurable until we pick the one that sounds best.
  const edgeText = prepareUzbekSpeechText(textUz, "ascii") || textUz;

  if (voice === "voicelab-male" || voice === "voicelab-female") {
    const apiKey = getVoiceLabKey();
    if (apiKey && isVoiceLabAvailable()) {
      try {
        return {
          audioDataUrl: await synthesizeWithVoiceLab(
            prepareUzbekSpeechText(
              textUz,
              parseSpeechTextStyle(process.env.VOICELAB_TEXT_STYLE)
            ) || textUz,
            gender,
            apiKey
          ),
          provider: "voicelab",
        };
      } catch (err) {
        console.warn("[ovozchi-tts] VoiceLab failed, using Edge TTS:", err);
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
