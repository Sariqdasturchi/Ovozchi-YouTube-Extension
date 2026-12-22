import { GoogleGenAI } from "@google/genai";
import { buildGlossaryPromptBlock } from "@/lib/dubbing/glossary";
import type { CaptionSegment } from "@/lib/dubbing/captions";
import { ApiError, withTimeout } from "@/lib/api/guard";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_TIMEOUT_MS = 20_000;

export interface TranslatedSegment extends CaptionSegment {
  textUz: string;
}

/**
 * Translates caption segments into natural spoken Uzbek using Gemini,
 * first repairing YouTube auto-caption (ASR) mistakes using videoTitle context
 * and preserving IT terms via our server-side phonetic glossary.
 */
export interface TranslationContext {
  /** Speech right before the first segment (already dubbed or cached). */
  before?: string;
  /** Speech right after the last segment. */
  after?: string;
}

export async function translateSegmentsToUzbek(
  segments: CaptionSegment[],
  videoTitle = "",
  context: TranslationContext = {}
): Promise<TranslatedSegment[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("[ovozchi-translate] GEMINI_API_KEY is not set");
    throw new ApiError(
      "TRANSLATION_FAILED",
      "Tarjima xizmati sozlanmagan.",
      503
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const glossaryBlock = buildGlossaryPromptBlock();
  const titleContext = videoTitle.trim()
    ? `Video sarlavhasi (mavzu konteksti): "${videoTitle.trim()}"`
    : "Video mavzusi noma'lum: uni matnning o'zidan aniqla.";

  const contextBlock = [
    context.before?.trim()
      ? `Oldingi nutq (faqat kontekst, TARJIMA QILMA): "${context.before.trim()}"`
      : "",
    context.after?.trim()
      ? `Keyingi nutq (faqat kontekst, TARJIMA QILMA): "${context.after.trim()}"`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const segmentPayload = segments.map((s, index) => {
    const durationSec = Number(Math.max(1.2, s.end - s.start).toFixed(1));
    // Edge ovozi ~14 belgi/soniya o'qiydi. IT atamalari ovoz oldidan uzunroq
    // yoziladi (JSX → "jey es eks"), shuning uchun zaxira qoldiramiz.
    const maxChars = Math.max(22, Math.round(durationSec * 12));
    return { index, durationSec, maxChars, text: s.text };
  });

  const prompt = `Sen istalgan mavzudagi xorijiy YouTube videolari (yangilik, hujjatli film, sayohat, intervyu, sport, dars va boshqalar) uchun professional o'zbekcha dublyaj tarjimonisan. Kirish matni istalgan tilda bo'lishi mumkin.
${titleContext}

Quyidagi subtitr bo'laklarini tabiiy, jonli, og'zaki nutqqa mos o'zbek tiliga tarjima qil. Uslubni video mavzusiga mosla: yangilikda rasmiy va aniq, vlog yoki suhbatda jonli va sodda.

Muhim qoidalar:
1. YouTube avtomatik subtitrlari (ASR) ko'pincha xato yoziladi (masalan, "next chase" -> "Next.js", "react books" -> "React hooks", "dock her" -> "Docker", "new clear energy" -> "nuclear energy"). Avval video sarlavhasi va kontekstdan kelib chiqib bu xatolarni ichingda to'g'rila, keyin to'g'ri ma'noni o'zbekchaga o'gir.
2. SINXRONIZATSIYA QOIDASI: Har bir bo'lak uchun "durationSec" (soniya) va "maxChars" (maksimal belgi soni) berilgan. Tarjima "maxChars" belgidan oshmasin — ortiqcha kirish so'zlarisiz, lo'nda va jonli og'zaki o'zbekchada yoz, toki dublyaj ovozi video vaqtiga aniq sig'sin va orqada qolmasin.
3. Odam va joy nomlarini, sanalar va raqamlarni aniq saqla. Nomlarni o'zbekchada qabul qilingan shaklda yoz (London, Xitoy, Tinch okeani). Matnda yo'q ma'lumot qo'shma.
Faqat IT va texnik mavzudagi videolarda atamalar bo'yicha qoidalar:
${glossaryBlock}
4. Bo'laklar bitta uzluksiz nutqning ketma-ket qismlari. Har bir bo'lakni o'z ma'nosi doirasida, oldingi va keyingi nutq bilan mantiqan bog'lanadigan qilib tarjima qil. Boshqa bo'lak yoki kontekstdagi gaplarni qo'shib yuborma, so'zni defis bilan ikkiga bo'lma, har bir tarjima tugallangan so'zlar bilan tugasin. "maxChars" ga sig'dirish uchun gapni o'rtasidan KESMA, balki qisqaroq qilib qayta ifodala. Kontekstdagi gaplarni tarjimaga kiritma.
5. TALAFFUZ QOIDASI (matn ovozga aylantiriladi): o' va g' harflarini doim apostrof bilan yoz (o'zbek, to'g'ri), tutuq belgisini ham (ma'no, e'tibor). Kod parchalarini belgilarsiz, og'zaki aytiladigan qilib yoz: "const { firstName } = user" -> "const firstName teng user". Emoji ishlatma.
6. Faqat JSON massiv qaytar: [{"index": 0, "textUz": "..."}]
${contextBlock ? `\n${contextBlock}\n` : ""}
Kirish bo'laklari:
${JSON.stringify(segmentPayload)}`;

  let parsed: Array<{ index: number; textUz: string }> | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
        GEMINI_TIMEOUT_MS,
        () => new Error("Gemini javob bermadi (timeout).")
      );
      parsed = parseTranslationJson(response.text ?? "");
    } catch (err) {
      lastError = err;
    }
  }

  if (!parsed) {
    console.error("[ovozchi-translate] Gemini failed:", lastError);
    throw new ApiError(
      "TRANSLATION_FAILED",
      "Tarjima vaqtincha ishlamayapti. Birozdan keyin qayta urinib ko'ring.",
      502
    );
  }

  // Gemini sometimes returns the index as a string or uses another key name.
  const byIndex = new Map<number, string>();
  parsed.forEach((raw, position) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    const index = Number.isFinite(Number(item.index))
      ? Number(item.index)
      : position;
    const text = item.textUz ?? item.text_uz ?? item.text ?? item.uz;
    if (typeof text === "string" && text.trim()) {
      byIndex.set(index, text.trim());
    }
  });

  if (byIndex.size < segments.length) {
    console.warn(
      `[ovozchi-translate] ${segments.length - byIndex.size}/${segments.length} segments missing; raw:`,
      JSON.stringify(parsed).slice(0, 300)
    );
  }

  // Segments without a translation are dropped instead of reading English
  // text with an Uzbek voice.
  return segments.flatMap((seg, idx) => {
    const textUz = byIndex.get(idx);
    return textUz ? [{ ...seg, textUz }] : [];
  });
}

function parseTranslationJson(
  rawText: string
): Array<{ index: number; textUz: string }> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let data = JSON.parse(cleaned) as unknown;
  // Accept {"translations": [...]} style wrappers too.
  if (data && !Array.isArray(data) && typeof data === "object") {
    const firstArray = Object.values(data as Record<string, unknown>).find(
      Array.isArray
    );
    if (firstArray) data = firstArray;
  }
  if (!Array.isArray(data)) {
    throw new Error("Gemini JSON massiv qaytarmadi.");
  }
  return data as Array<{ index: number; textUz: string }>;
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
    console.error("[ovozchi-translate] GEMINI_API_KEY is not set");
    throw new ApiError(
      "TRANSLATION_FAILED",
      "Tarjima xizmati sozlanmagan.",
      503
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const glossaryBlock = buildGlossaryPromptBlock();
  const titleContext = videoTitle.trim()
    ? `Video sarlavhasi (kontekst): "${videoTitle.trim()}".`
    : "";

  const response = await withTimeout(
    ai.models.generateContent({
    model: GEMINI_MODEL,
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
1. Nutq istalgan tilda va mavzuda bo'lishi mumkin. Odam va joy nomlarini, raqamlarni aniq saqla. Faqat IT va texnik mavzudagi videolarda atamalar bo'yicha qoidalar:
${glossaryBlock}
2. Faqat o'zbekcha tarjima matnini qaytar (izohsiz, qo'shtirnoqsiz).
3. Agar audioda aniq inson nutqi bo'lmasa (faqat musiqa yoki jimlik bo'lsa), butunlay bo'sh matn qaytar.`,
      },
    ],
    config: {
      temperature: 0.2,
    },
  }),
    GEMINI_TIMEOUT_MS,
    () => new Error("Gemini javob bermadi (timeout).")
  );

  return (response.text ?? "").trim();
}
