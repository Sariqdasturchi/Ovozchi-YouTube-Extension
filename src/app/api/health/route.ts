import { NextRequest, NextResponse } from "next/server";
import { corsHeaders } from "@/lib/api/guard";
import { isElevenLabsConfigured } from "@/lib/dubbing/elevenlabs";
import { isNaturalVoiceAvailable } from "@/lib/dubbing/tts";
import { isPersistentCacheEnabled } from "@/lib/cache/dub-cache";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request, "GET, OPTIONS"),
  });
}

export async function GET(request: NextRequest) {
  return NextResponse.json(
    {
      service: "ovozchi-api",
      status: "ok",
      version: "1.0.0",
      persistentCache: isPersistentCacheEnabled(),
      naturalVoice: isElevenLabsConfigured() ? "elevenlabs" : "voicelab",
      voices: {
        "edge-male": true,
        "edge-female": true,
        "voicelab-male": isNaturalVoiceAvailable(),
        "voicelab-female": isNaturalVoiceAvailable(),
      },
    },
    { headers: corsHeaders(request, "GET, OPTIONS") }
  );
}
