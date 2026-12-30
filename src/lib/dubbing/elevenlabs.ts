/**
 * ElevenLabs: "Tabiiy" ovoz (Premium). ELEVENLABS_API_KEY bo'lsa, tabiiy
 * ovoz shu yerdan olinadi, bo'lmasa VoiceLab'dan (tts.ts).
 *
 * Env:
 *   ELEVENLABS_API_KEY
 *   ELEVENLABS_MODEL_ID     standart "eleven_v4_turbo"; "eleven_v4" 2 baravar qimmat
 *   ELEVENLABS_VOICE_MALE   boshqa erkak ovozning voice_id si
 *   ELEVENLABS_VOICE_FEMALE boshqa ayol ovozning voice_id si
 */

const BASE_URL = "https://api.elevenlabs.io";
const TIMEOUT_MS = 25_000;
const MIN_CALL_MS = 2_500;
const COOLDOWN_MS = 10 * 60 * 1000;
// Tarif bir vaqtda bir nechta so'rovgagina ruxsat beradi: ortig'i navbat
// kutadi, aks holda gap boshqa ovozda (Edge) chiqib qoladi.
const MAX_PARALLEL = 3;
const BUSY_RETRIES_MS = [700, 1800];

const DEFAULT_VOICE_IDS = {
  male: "cfWx14ZbaEUT4BjIA5tH", // Mirjalol
  female: "Znb7CeSYbTJwksl1vVJz", // Guli
};

let disabledUntil = 0;

function getKey(): string | undefined {
  return process.env.ELEVENLABS_API_KEY?.trim() || undefined;
}

function modelId(): string {
  return process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_v4_turbo";
}

function voiceId(gender: "male" | "female"): string {
  const own =
    gender === "male"
      ? process.env.ELEVENLABS_VOICE_MALE
      : process.env.ELEVENLABS_VOICE_FEMALE;
  return own?.trim() || DEFAULT_VOICE_IDS[gender];
}

export function isElevenLabsConfigured(): boolean {
  return Boolean(getKey());
}

/** Kalit bor va yaqinda "kredit tugadi" yoki "ruxsat yo'q" javobi kelmagan. */
export function isElevenLabsAvailable(): boolean {
  return Boolean(getKey()) && Date.now() >= disabledUntil;
}

/** Kesh kaliti uchun: ovoz yoki model almashsa, eski yozuvlar aralashmaydi. */
export function elevenLabsCacheTag(gender: "male" | "female"): string {
  return `11|${modelId()}|${voiceId(gender)}`;
}

let running = 0;
const waiting: Array<() => void> = [];

async function withSlot<T>(run: () => Promise<T>): Promise<T> {
  if (running < MAX_PARALLEL) running++;
  else await new Promise<void>((resolve) => waiting.push(resolve));
  try {
    return await run();
  } finally {
    const next = waiting.shift();
    if (next) next(); // joy navbatdagiga o'tadi
    else running--;
  }
}

/** Matnni o'qiydi, MP3 data URL qaytaradi. */
export function synthesizeWithElevenLabs(
  textUz: string,
  gender: "male" | "female",
  /** Shu vaqtgacha (ms) ulgurmasa, xato: gapni Edge aytadi. */
  deadline = Infinity
): Promise<string> {
  return withSlot(async () => {
    for (let attempt = 0; ; attempt++) {
      // Navbatda turganda kredit tugagan bo'lishi mumkin.
      const key = getKey();
      if (!key || !isElevenLabsAvailable()) throw new Error("ElevenLabs hozir ishlamayapti.");
      // Ulgurmaydigan so'rov ham kredit yeydi: uni boshlamaymiz.
      const left = deadline - Date.now();
      if (left < MIN_CALL_MS) throw new Error("ElevenLabs navbati uzoq.");

      const res = await fetch(
        `${BASE_URL}/v1/text-to-speech/${encodeURIComponent(voiceId(gender))}?output_format=mp3_44100_64`,
        {
          method: "POST",
          headers: {
            "xi-api-key": key,
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text: textUz.slice(0, 1000),
            model_id: modelId(),
            language_code: "uz",
          }),
          signal: AbortSignal.timeout(Math.min(TIMEOUT_MS, left)),
        }
      );
      if (res.ok) {
        const bytes = Buffer.from(await res.arrayBuffer());
        if (!bytes.byteLength) throw new Error("ElevenLabs böş audio qaytardi.");
        return `data:audio/mp3;base64,${bytes.toString("base64")}`;
      }

      const detail = (await res.text().catch(() => "")).slice(0, 200);
      if (res.status === 429 && attempt < BUSY_RETRIES_MS.length) {
        await new Promise((resolve) => setTimeout(resolve, BUSY_RETRIES_MS[attempt]));
        continue;
      }
      // 403 bitta gapga ham kelishi mumkin (ovoz egasining matn cheklovi),
      // shuning uchun u hamma uchun to'xtatmaydi.
      if (res.status === 401 || res.status === 402) {
        disabledUntil = Date.now() + COOLDOWN_MS;
      }
      throw new Error(`ElevenLabs xatosi (${res.status}): ${detail}`);
    }
  });
}
