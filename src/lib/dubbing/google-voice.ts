/**
 * Google (Gemini TTS): "Tabiiy" ovozning arzon varianti.
 * https://ai.google.dev/gemini-api/docs/speech-generation
 *
 * Env (ixtiyoriy):
 *   GOOGLE_VOICE_API_KEY  bo'lmasa GEMINI_API_KEY ishlatiladi
 *   GOOGLE_VOICE_MALE, GOOGLE_VOICE_FEMALE  boshqa ovoz nomi
 */
import { createSlots } from "@/lib/dubbing/slots";
import { tightenPauses } from "@/lib/dubbing/tighten-pauses.mjs";
import { wavToMp3 } from "@/lib/dubbing/wav-to-mp3.mjs";

const URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODEL = "gemini-3.8-flash-lite-tts";
const STYLE =
  "calm, natural documentary narrator, lively pace, native Uzbek pronunciation";
const DEFAULT_VOICES = { male: "Charon", female: "Vindemiatrix" };
const TIMEOUT_MS = 25_000;
const MINUTE_LIMIT_PAUSE_MS = 60 * 1000;
const DAY_LIMIT_PAUSE_MS = 30 * 60 * 1000;

const withSlot = createSlots(4);
let disabledUntil = 0;

function getKey(): string | undefined {
  return (
    process.env.GOOGLE_VOICE_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    undefined
  );
}

function voiceName(gender: "male" | "female"): string {
  const own =
    gender === "male"
      ? process.env.GOOGLE_VOICE_MALE
      : process.env.GOOGLE_VOICE_FEMALE;
  return own?.trim() || DEFAULT_VOICES[gender];
}

/** Kalit bor va chegara yaqinda tugamagan. */
export function isGoogleVoiceAvailable(): boolean {
  return Boolean(getKey()) && Date.now() >= disabledUntil;
}

export function googleCacheTag(gender: "male" | "female"): string {
  return `g|${MODEL}|${voiceName(gender)}`;
}

interface InteractionResponse {
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; data?: string }>;
  }>;
}

/** Matnni o'qiydi, MP3 (yoki WAV) data URL qaytaradi. */
export function synthesizeWithGoogle(
  textUz: string,
  gender: "male" | "female"
): Promise<string> {
  return withSlot(async () => {
    const key = getKey();
    // Navbatda turganda chegara tugagan bo'lishi mumkin.
    if (!key || !isGoogleVoiceAvailable()) throw new Error("Google ovozi hozir işlamayapti.");

    const res = await fetch(URL, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        input: [
          {
            type: "user_input",
            content: [
              {
                type: "text",
                text: textUz.slice(0, 1000),
                annotations: [{ type: "speech_metadata", style: STYLE }],
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: { speech_config: [{ voice: voiceName(gender) }] },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      if (res.status === 429) {
        const pause = /per[_ ]?day/i.test(detail) ? DAY_LIMIT_PAUSE_MS : MINUTE_LIMIT_PAUSE_MS;
        disabledUntil = Date.now() + pause;
      } else if (res.status === 401 || res.status === 402 || res.status === 403) {
        disabledUntil = Date.now() + DAY_LIMIT_PAUSE_MS;
      }
      throw new Error(`Google ovozi xatosi (${res.status}): ${detail.slice(0, 200)}`);
    }

    const data = (await res.json()) as InteractionResponse;
    const audio = data.steps
      ?.filter((step) => step.type === "model_output")
      .flatMap((step) => step.content ?? [])
      .filter((part) => part.type === "audio" && part.data)
      .at(-1)?.data;
    if (!audio) throw new Error("Google böş audio qaytardi.");

    const wav = tightenPauses(Buffer.from(audio, "base64"));
    try {
      const mp3 = wavToMp3(wav);
      if (mp3) return `data:audio/mp3;base64,${mp3.toString("base64")}`;
    } catch (err) {
      console.warn("[ovozchi-tts] MP3 encoding failed, sending WAV:", err);
    }
    return `data:audio/wav;base64,${wav.toString("base64")}`;
  });
}
