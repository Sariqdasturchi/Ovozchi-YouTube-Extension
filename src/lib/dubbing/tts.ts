import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export type VoiceOption =
  | "edge-male"
  | "edge-female"
  | "elevenlabs-male"
  | "elevenlabs-female";

export interface SynthesizeResult {
  audioDataUrl: string;
  provider: "elevenlabs" | "edge";
}

const VALID_VOICES = new Set<VoiceOption>([
  "edge-male",
  "edge-female",
  "elevenlabs-male",
  "elevenlabs-female",
]);

export function normalizeVoiceOption(input?: string): VoiceOption {
  if (input && VALID_VOICES.has(input as VoiceOption)) {
    return input as VoiceOption;
  }
  return "edge-male";
}

async function synthesizeWithEdgeTts(
  textUz: string,
  gender: "male" | "female"
): Promise<string> {
  const edgeVoice =
    gender === "female" ? "uz-UZ-MadinaNeural" : "uz-UZ-SardorNeural";
  const tts = new MsEdgeTTS();
  await tts.setMetadata(edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

  const { audioStream } = tts.toStream(textUz);

  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    audioStream.on("data", (chunk: Buffer | Uint8Array) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    audioStream.on("end", () => resolve());
    audioStream.on("error", (err: Error) => reject(err));
  });

  const audioBuffer = Buffer.concat(chunks);
  return `data:audio/mp3;base64,${audioBuffer.toString("base64")}`;
}

async function synthesizeWithElevenLabs(
  textUz: string,
  voiceId: string,
  apiKey: string
): Promise<string> {
  const modelId =
    process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: textUz,
        model_id: modelId,
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.78,
          style: 0.25,
          use_speaker_boost: true,
        },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`ElevenLabs xatosi (${response.status}): ${errText.slice(0, 120)}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  return `data:audio/mp3;base64,${base64}`;
}

/**
 * Synthesizes natural Uzbek speech via ElevenLabs (custom male/female voice clones)
 * or Edge TTS (free neural fallback).
 */
export async function synthesizeUzbekSpeech(
  textUz: string,
  voice: VoiceOption = "edge-male"
): Promise<SynthesizeResult> {
  const gender = voice.endsWith("female") ? "female" : "male";

  if (voice === "elevenlabs-male" || voice === "elevenlabs-female") {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    const voiceId =
      voice === "elevenlabs-female"
        ? process.env.ELEVENLABS_VOICE_FEMALE?.trim()
        : process.env.ELEVENLABS_VOICE_MALE?.trim();

    if (apiKey && voiceId) {
      const audioDataUrl = await synthesizeWithElevenLabs(
        textUz,
        voiceId,
        apiKey
      );
      return { audioDataUrl, provider: "elevenlabs" };
    }
  }

  // Automatic fallback to Edge TTS if ElevenLabs keys/voiceIds are not configured yet
  const audioDataUrl = await synthesizeWithEdgeTts(textUz, gender);
  return { audioDataUrl, provider: "edge" };
}
