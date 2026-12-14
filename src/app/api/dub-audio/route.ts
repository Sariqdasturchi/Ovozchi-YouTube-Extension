import { NextRequest, NextResponse } from "next/server";
import { translateAudioChunkToUzbek } from "@/lib/dubbing/translate";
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

interface DubAudioRequestBody {
  audioBase64?: string;
  mimeType?: string;
  videoTitle?: string;
  voice?: string;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as DubAudioRequestBody;
    const audioBase64 = body.audioBase64?.trim();

    if (!audioBase64 || audioBase64.length < 100) {
      return NextResponse.json(
        { error: "Audio bo'lak topilmadi." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const mimeType = (body.mimeType || "audio/webm").split(";")[0];
    const videoTitle = (body.videoTitle || "")
      .replace(/\s*-\s*YouTube$/i, "")
      .trim();
    const voice: VoiceOption = normalizeVoiceOption(body.voice);

    const textUz = await translateAudioChunkToUzbek(
      audioBase64,
      mimeType,
      videoTitle
    );

    if (!textUz) {
      return NextResponse.json(
        {
          status: "silence",
          textUz: "",
          audioDataUrl: null,
        },
        { headers: CORS_HEADERS }
      );
    }

    const { audioDataUrl, provider } = await synthesizeUzbekSpeech(
      textUz,
      voice
    );

    return NextResponse.json(
      {
        status: "ready",
        voice,
        provider,
        textUz,
        audioDataUrl,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Audioni tahlil qilishda xatolik yuz berdi.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
