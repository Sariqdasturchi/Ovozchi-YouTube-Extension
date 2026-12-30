import {
  GoogleGenAI,
  type ContentListUnion,
  type GenerateContentConfig,
} from "@google/genai";
import { buildGlossaryPromptBlock } from "@/lib/dubbing/glossary";
import type { CaptionSegment } from "@/lib/dubbing/captions";
import { pickReadings } from "@/lib/dubbing/pronunciation.mjs";
import { prepareUzbekSpeechText } from "@/lib/dubbing/speech-text.mjs";
import { detectDomain, missingTerms } from "@/lib/dubbing/domains.mjs";
import { isTradingSpeech } from "@/lib/dubbing/trading-terms.mjs";
import {
  EDGE_CHARS_PER_SECOND,
  EDGE_MAX_RATE,
  FIT_TOLERANCE,
} from "@/lib/dubbing/tts";
import { ApiError, withTimeout } from "@/lib/api/guard";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
/** Used when the main model is overloaded (503) or out of quota (429). */
const GEMINI_BACKUP_MODEL = "gemini-3.1-flash-lite";
/** A normal answer takes 1-3 s: a call that hangs is better asked again. */
const GEMINI_TIMEOUT_MS = 9_000;
/** All attempts together. The extension gives up after 28 s, voice included. */
const TRANSLATION_BUDGET_MS = 15_000;
const MAX_ATTEMPTS = 4;
/** With less time than this left, another attempt cannot finish. */
const MIN_ATTEMPT_MS = 1_500;
/** Fixing a translation is optional, so it may not hold up the dubbing. */
const REPAIR_TIMEOUT_MS = 6_000;

export interface TranslatedSegment extends CaptionSegment {
  textUz: string;
  /** Lug'atda yo'q inglizcha atamalarning o'qilishi (faqat ovoz uchun). */
  readings?: Record<string, string>;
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
  context: TranslationContext = {},
  /** Answer before this moment (ms), whatever Gemini does. */
  deadline = Date.now() + TRANSLATION_BUDGET_MS
): Promise<TranslatedSegment[]> {
  const ai = geminiClient();
  const byIndex = new Map<number, string>();
  const readingsByIndex = new Map<number, Record<string, string>>();

  /** Translates these sentences together; returns those left unanswered. */
  const ask = async (indexes: number[], ctx: TranslationContext, attempt: number) => {
    const part = indexes.map((i) => segments[i]);
    const parsed = parseTranslationJson(
      await askGemini(ai, buildPrompt(part, videoTitle, ctx), deadline, attempt)
    );
    const answered = new Set<number>();
    // Gemini sometimes returns the index as a string or uses another key name.
    parsed.forEach((raw, position) => {
      const item = (raw ?? {}) as Record<string, unknown>;
      const local = Number.isFinite(Number(item.index)) ? Number(item.index) : position;
      const index = indexes[local];
      const text = item.textUz ?? item.text_uz ?? item.text ?? item.uz;
      if (index === undefined || typeof text !== "string") return;
      // An empty translation is an answer too: nothing to say here.
      answered.add(index);
      if (!text.trim()) return;
      byIndex.set(index, text.trim());
      readingsByIndex.set(index, pickReadings(item.read, segments[index].text));
    });
    return indexes.filter((i) => !answered.has(i));
  };

  let pending = segments.map((_, i) => i);
  let lastError: unknown = null;
  // After a refusal or a broken answer the sentences go one by one and without
  // their neighbours, so one bad sentence cannot silence the others.
  let oneByOne = false;

  for (let attempt = 0; attempt < MAX_ATTEMPTS && pending.length; attempt++) {
    if (attempt > 0) {
      const wait = lastError instanceof GeminiRefusal ? 0 : 400 * 2 ** (attempt - 1);
      if (Date.now() + wait + MIN_ATTEMPT_MS > deadline) break;
      await sleep(wait);
    }
    lastError = null;
    const first = pending[0];
    const last = pending[pending.length - 1];
    const jobs = oneByOne
      ? pending.map((i) => ({ indexes: [i], ctx: {} }))
      : [
          {
            indexes: pending,
            ctx: {
              before: [context.before, ...segments.slice(Math.max(0, first - 2), first).map((s) => s.text)]
                .filter(Boolean)
                .join(" "),
              after: [...segments.slice(last + 1, last + 2).map((s) => s.text), context.after]
                .filter(Boolean)
                .join(" "),
            },
          },
        ];
    const left = await Promise.all(
      jobs.map(async ({ indexes, ctx }) => {
        try {
          return await ask(indexes, ctx, attempt);
        } catch (err) {
          // Gemini will not translate this sentence: go on without it.
          if (err instanceof GeminiRefusal && oneByOne) return [];
          lastError = err;
          return indexes;
        }
      })
    );
    pending = left.flat();
    if (lastError instanceof GeminiRefusal || lastError instanceof SyntaxError) {
      oneByOne = true;
    }
  }

  if (pending.length) {
    console.warn(
      `[ovozchi-translate] ${pending.length}/${segments.length} segments missing:`,
      lastError
    );
    // Nothing at all: a temporary failure, the client asks for it again.
    if (!byIndex.size) {
      throw new ApiError(
        "TRANSLATION_FAILED",
        "Tarjima vaqtincha ishlamayapti. Birozdan keyin qayta urinib ko'ring.",
        502
      );
    }
  }

  await repairTranslations(ai, segments, videoTitle, byIndex, readingsByIndex, deadline);

  // Segments without a translation are dropped instead of reading English
  // text with an Uzbek voice.
  return segments.flatMap((seg, idx) => {
    const textUz = byIndex.get(idx);
    return textUz
      ? [{ ...seg, textUz, readings: readingsByIndex.get(idx) }]
      : [];
  });
}

/** Gemini answered, but refuses this text (safety filter): repeating is useless. */
class GeminiRefusal extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function geminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("[ovozchi-translate] GEMINI_API_KEY is not set");
    throw new ApiError(
      "TRANSLATION_FAILED",
      "Tarjima xizmati sozlanmagan.",
      503
    );
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * One Gemini call that ends before the deadline. Repeats go to the backup
 * model: when a model is overloaded or out of quota, the other one works.
 */
async function askGemini(
  ai: GoogleGenAI,
  contents: ContentListUnion,
  deadline: number,
  attempt = 0,
  config: GenerateContentConfig = { responseMimeType: "application/json" }
): Promise<string> {
  const ms = Math.max(1, Math.min(GEMINI_TIMEOUT_MS, deadline - Date.now()));
  const response = await withTimeout(
    ai.models.generateContent({
      model: attempt % 2 ? GEMINI_BACKUP_MODEL : GEMINI_MODEL,
      contents,
      config: { temperature: 0.2, ...config, abortSignal: AbortSignal.timeout(ms) },
    }),
    ms,
    () => new Error("Gemini javob bermadi (timeout).")
  );
  const text = response.text ?? "";
  if (!text.trim()) {
    const reason =
      response.promptFeedback?.blockReason ?? response.candidates?.[0]?.finishReason;
    if (reason && reason !== "STOP") throw new GeminiRefusal(`Gemini: ${reason}`);
  }
  return text;
}

function buildPrompt(
  segments: CaptionSegment[],
  videoTitle: string,
  context: TranslationContext
): string {
  const trading = segments.some((s) => isTradingSpeech(videoTitle, s.text));
  const glossaryBlock = buildGlossaryPromptBlock(trading);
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
    const durationSec = Number(Math.max(1.2, slotSeconds(s)).toFixed(1));
    // Ovoz 15-17 belgi/soniya o'qiydi. Atamalar ovoz oldidan uzunroq yoziladi
    // (JSX → "jey es eks"), treydingda ular ko'p, shuning uchun zaxira kattaroq.
    const charsPerSecond = isTradingSpeech(videoTitle, s.text) ? 12 : 14;
    const maxChars = Math.max(22, Math.round(durationSec * charsPerSecond));
    const keep = detectDomain(videoTitle, s.text)?.terms ?? [];
    return {
      index,
      durationSec,
      maxChars,
      text: s.text,
      ...(keep.length ? { keep } : {}),
    };
  });

  return `Sen istalgan mavzudagi xorijiy YouTube videolari (yangilik, hujjatli film, sayohat, intervyu, sport, dars va boshqalar) uchun professional o'zbekcha dublyaj tarjimonisan. Kirish matni istalgan tilda bo'lishi mumkin.
${titleContext}

Quyidagi subtitr bo'laklarini tabiiy, jonli, og'zaki nutqqa mos o'zbek tiliga tarjima qil. Uslubni video mavzusiga mosla: yangilikda rasmiy va aniq, vlog yoki suhbatda jonli va sodda.

Muhim qoidalar:
1. YouTube avtomatik subtitrlari (ASR) ko'pincha xato yoziladi (masalan, "next chase" -> "Next.js", "react books" -> "React hooks", "dock her" -> "Docker", "new clear energy" -> "nuclear energy"). Avval video sarlavhasi va kontekstdan kelib chiqib bu xatolarni ichingda to'g'rila, keyin to'g'ri ma'noni o'zbekchaga o'gir.
2. SINXRONIZATSIYA QOIDASI: Har bir bo'lak uchun "durationSec" (soniya) va "maxChars" (maksimal belgi soni) berilgan. Tarjima "maxChars" belgidan oshmasin — ortiqcha kirish so'zlarisiz, lo'nda va jonli og'zaki o'zbekchada yoz, toki dublyaj ovozi video vaqtiga aniq sig'sin va orqada qolmasin.
3. Odam va joy nomlarini, sanalar va raqamlarni aniq saqla. Nomlarni o'zbekchada qabul qilingan shaklda yoz (London, Xitoy, Tinch okeani). Matnda yo'q ma'lumot qo'shma.
${glossaryBlock}${
    segmentPayload.some((s) => s.keep)
      ? `\n- Bo'lakda "keep" ro'yxati bo'lsa, undagi har bir atama tarjimada aynan inglizcha yozilishi shart.`
      : ""
  }
4. Bo'laklar bitta uzluksiz nutqning ketma-ket qismlari. Har bir bo'lakni o'z ma'nosi doirasida, oldingi va keyingi nutq bilan mantiqan bog'lanadigan qilib tarjima qil. Boshqa bo'lak yoki kontekstdagi gaplarni qo'shib yuborma, so'zni defis bilan ikkiga bo'lma, har bir tarjima tugallangan so'zlar bilan tugasin. "maxChars" ga sig'dirish uchun gapni o'rtasidan KESMA, balki qisqaroq qilib qayta ifodala. Kontekstdagi gaplarni tarjimaga kiritma.
5. TALAFFUZ QOIDASI (matn ovozga aylantiriladi): o' va g' harflarini doim apostrof bilan yoz (o'zbek, to'g'ri), tutuq belgisini ham (ma'no, e'tibor). Kod parchalarini belgilarsiz, og'zaki aytiladigan qilib yoz: "const { firstName } = user" -> "const firstName teng user". Emoji ishlatma.
6. Faqat JSON massiv qaytar: [{"index": 0, "textUz": "..."}]. Tarjimada inglizcha qolgan har bir atama uchun uning o'zbekcha o'qilishini "read" ga yoz (qisqartmalar va o'zbekcha so'zlar uchun kerak emas): {"index": 1, "textUz": "Bu yerda conversion rate muhim.", "read": {"conversion rate": "konvershn reyt"}}
${contextBlock ? `\n${contextBlock}\n` : ""}
UZUNLIKNI TEKSHIR: har bir "textUz" o'z "maxChars" chegarasidan oshmasin. "Demak", "xo'sh", "shunday qilib" kabi to'ldiruvchi so'zlarni va takrorni tashla, gapni ixcham qur. Lekin ma'noni tashlama: asl gapdagi har bir harakat, shart va sabab tarjimada qolsin.
Kirish bo'laklari:
${JSON.stringify(segmentPayload)}`;
}

function slotSeconds(seg: CaptionSegment): number {
  return (seg.slotEnd ?? seg.end) - seg.start;
}

/** The most characters a voice can say in this slot without rushing. */
function spokenLimit(seg: CaptionSegment): number {
  return Math.round(
    Math.max(1.2, slotSeconds(seg)) *
      EDGE_CHARS_PER_SECOND *
      EDGE_MAX_RATE *
      FIT_TOLERANCE
  );
}

/**
 * Asks once more for the sentences that lost a required term or are too long
 * to be spoken at a normal pace. A failed repair keeps the first translation.
 */
async function repairTranslations(
  ai: GoogleGenAI,
  segments: CaptionSegment[],
  videoTitle: string,
  byIndex: Map<number, string>,
  readingsByIndex: Map<number, Record<string, string>>,
  deadline: number
): Promise<void> {
  if (deadline - Date.now() < MIN_ATTEMPT_MS) return;
  const problems = (index: number, textUz: string) => {
    const seg = segments[index];
    const missing = missingTerms(
      detectDomain(videoTitle, seg.text)?.terms ?? [],
      textUz
    );
    const spoken = prepareUzbekSpeechText(
      textUz,
      "ascii",
      readingsByIndex.get(index)
    ).length;
    return { missing, over: Math.max(0, spoken - spokenLimit(seg)) };
  };

  const broken = segments.flatMap((seg, index) => {
    const textUz = byIndex.get(index);
    if (!textUz) return [];
    const { missing, over } = problems(index, textUz);
    if (!missing.length && !over) return [];
    return [
      {
        index,
        text: seg.text,
        textUz,
        ...(missing.length ? { missing } : {}),
        ...(over ? { maxChars: Math.max(22, textUz.length - over) } : {}),
      },
    ];
  });
  if (!broken.length) return;

  const prompt = `Quyidagi o'zbekcha dublyaj tarjimalarini tuzat. "text" asl gap, "textUz" hozirgi tarjima.
- "missing" bo'lsa: shu inglizcha atamalar tarjimada aynan inglizcha yozilsin (o'zbekcha muqobili o'rniga), qo'shimcha apostrof bilan qo'shiladi: liquidity'ni.
- "maxChars" bo'lsa: gapni shu belgidan oshirmay qisqaroq ayt, ma'nosi va atamalari qolsin, gap tugallangan bo'lsin.
- Boshqa narsani o'zgartirma.
Faqat JSON massiv qaytar: [{"index": 0, "textUz": "..."}]

${JSON.stringify(broken)}`;

  try {
    const answer = await askGemini(
      ai,
      prompt,
      Math.min(deadline, Date.now() + REPAIR_TIMEOUT_MS)
    );
    for (const item of parseTranslationJson(answer)) {
      const index = Number(item?.index);
      const fixed = typeof item?.textUz === "string" ? item.textUz.trim() : "";
      const current = byIndex.get(index);
      if (!fixed || !current) continue;
      const before = problems(index, current);
      const after = problems(index, fixed);
      // Take it only if it is better in one way and not worse in the other.
      if (
        after.missing.length <= before.missing.length &&
        after.over <= before.over &&
        (after.missing.length < before.missing.length || after.over < before.over)
      ) {
        byIndex.set(index, fixed);
      }
    }
  } catch (err) {
    console.warn("[ovozchi-translate] repair skipped:", err);
  }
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
    throw new SyntaxError("Gemini JSON massiv qaytarmadi.");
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
  const ai = geminiClient();
  const glossaryBlock = buildGlossaryPromptBlock(isTradingSpeech(videoTitle, ""));
  const titleContext = videoTitle.trim()
    ? `Video sarlavhasi (kontekst): "${videoTitle.trim()}".`
    : "";

  const contents = [
    { inlineData: { mimeType, data: audioBase64 } },
    {
      text: `Bu YouTube videosidan olingan audio parcha. ${titleContext}
Undagi nutqni aniq tingla va tabiiy, qisqa, jonli og'zaki o'zbek tiliga tarjima qil.
Qoidalar:
1. Nutq istalgan tilda va mavzuda bo'lishi mumkin. Odam va joy nomlarini, raqamlarni aniq saqla.
${glossaryBlock}
2. Faqat o'zbekcha tarjima matnini qaytar (izohsiz, qo'shtirnoqsiz).
3. Agar audioda aniq inson nutqi bo'lmasa (faqat musiqa yoki jimlik bo'lsa), butunlay bo'sh matn qaytar.`,
    },
  ];

  const deadline = Date.now() + TRANSLATION_BUDGET_MS;
  for (let attempt = 0; ; attempt++) {
    try {
      return (await askGemini(ai, contents, deadline, attempt, {})).trim();
    } catch (err) {
      if (err instanceof GeminiRefusal) return "";
      if (attempt >= 1 || Date.now() + 400 + MIN_ATTEMPT_MS > deadline) {
        console.warn("[ovozchi-translate] live chunk failed:", err);
        throw new ApiError(
          "TRANSLATION_FAILED",
          "Tarjima vaqtincha ishlamayapti. Birozdan keyin qayta urinib ko'ring.",
          502
        );
      }
      await sleep(400);
    }
  }
}
