import { GoogleGenAI } from "@google/genai";
import { buildGlossaryPromptBlock } from "@/lib/dubbing/glossary";
import type { CaptionSegment } from "@/lib/dubbing/captions";

export interface TranslatedSegment extends CaptionSegment {
  textUz: string;
}

/**
 * Translates caption segments into natural spoken Uzbek using Gemini,
 * first repairing YouTube auto-caption (ASR) mistakes using videoTitle context
 * and preserving IT terms via our server-side phonetic glossary.
 */
export async function translateSegmentsToUzbek(
  segments: CaptionSegment[],
  videoTitle = ""
): Promise<TranslatedSegment[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Serverda GEMINI_API_KEY sozlanmagan. .env.local fayliga qo'shing."
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const glossaryBlock = buildGlossaryPromptBlock();
  const titleContext = videoTitle.trim()
    ? `Video sarlavhasi (mavzu konteksti): "${videoTitle.trim()}"`
    : "Video mavzusi: ta'limiy / texnik video.";

  const segmentPayload = segments.map((s, index) => {
    const durationSec = Number(Math.max(1.2, s.end - s.start).toFixed(1));
    const maxChars = Math.max(24, Math.round(durationSec * 14));
    return { index, durationSec, maxChars, text: s.text };
  });

  const prompt = `Sen YouTube dasturlash darslari va ta'limiy videolari uchun professional o'zbekcha dublyaj tarjimonisan.
${titleContext}

Quyidagi subtitr bo'laklarini tabiiy, jonli, og'zaki nutqqa mos o'zbek tiliga tarjima qil.

Muhim qoidalar:
1. YouTube avtomatik subtitrlari (ASR) ko'pincha xato yoziladi (masalan, "next chase" -> "Next.js", "react books" -> "React hooks", "dock her" -> "Docker"). Avval video sarlavhasi va kontekstdan kelib chiqib bu xatolarni ichingda to'g'rila, keyin to'g'ri ma'noni o'zbekchaga o'gir.
2. SINXRONIZATSIYA QOIDASI: Har bir bo'lak uchun "durationSec" (soniya) va "maxChars" (maksimal belgi soni) berilgan. Tarjima "maxChars" belgidan oshmasin — ortiqcha kirish so'zlarisiz, lo'nda va jonli og'zaki o'zbekchada yoz, toki dublyaj ovozi video vaqtiga aniq sig'sin va orqada qolmasin.
3. Quyidagi IT va texnik atamalarni sun'iy tarjima qilma, ko'rsatilgan fonetik o'qilishda yoz:
${glossaryBlock}
4. Faqat JSON massiv qaytar: [{"index": 0, "textUz": "..."}]

Kirish bo'laklari:
${JSON.stringify(segmentPayload)}`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      temperature: 0.2,
    },
  });

  const rawText = response.text?.trim() ?? "[]";
  const parsed = JSON.parse(rawText) as Array<{
    index: number;
    textUz: string;
  }>;

  const byIndex = new Map(parsed.map((item) => [item.index, item.textUz]));

  return segments.map((seg, idx) => ({
    ...seg,
    textUz: byIndex.get(idx)?.trim() || seg.text,
  }));
}

/**
 * Multimodal Audio-to-Uzbek: Gemini listens directly to a clean audio clip
 * and returns natural spoken Uzbek translation using videoTitle context.
 */
export async function translateAudioChunkToUzbek(
  audioBase64: string,
  mimeType = "audio/webm",
  videoTitle = ""
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Serverda GEMINI_API_KEY sozlanmagan. .env.local fayliga qo'shing."
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const glossaryBlock = buildGlossaryPromptBlock();
  const titleContext = videoTitle.trim()
    ? `Video sarlavhasi (kontekst): "${videoTitle.trim()}".`
    : "";

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: [
      {
        inlineData: {
          mimeType,
          data: audioBase64,
        },
      },
      {
        text: `Bu YouTube videosidan olingan audio parcha. ${titleContext}
Undagi nutqni aniq tingla va tabiiy, qisqa, jonli og'zaki o'zbek tiliga tarjima qil.
Qoidalar:
1. IT va texnik atamalarni video mavzusiga qarab to'g'ri tani va quyidagi fonetik shaklda yoz:
${glossaryBlock}
2. Faqat o'zbekcha tarjima matnini qaytar (izohsiz, qo'shtirnoqsiz).
3. Agar audioda aniq inson nutqi bo'lmasa (faqat musiqa yoki jimlik bo'lsa), butunlay bo'sh matn qaytar.`,
      },
    ],
    config: {
      temperature: 0.2,
    },
  });

  return (response.text ?? "").trim();
}
