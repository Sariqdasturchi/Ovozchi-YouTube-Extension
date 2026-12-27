/**
 * Atamalar bo'yicha Gemini uchun qoida. Atamalarning o'qilishi ovozdan oldin
 * `pronunciation.mjs` lug'ati (lug'atda yo'q so'zlar uchun modelning o'zi
 * bergan "read") orqali to'g'rilanadi, shuning uchun model atamalarni asl
 * yozilishida qoldiradi. Server tomonida qoladi, kengaytmaga yuborilmaydi.
 */
const KEEP_AS_IS_EXAMPLES = [
  "React",
  "Next.js",
  "JSX",
  "API",
  "JSON",
  "useState",
  "props",
  "state",
  "username",
  "Docker",
  "GitHub",
  "console.log",
];

/** Hamma mavzular uchun: qaysi so'z inglizcha qoladi, qaysi biri tarjima qilinadi. */
function buildTermRule(): string {
  return `ATAMALAR QOIDASI: soha mutaxassislari o'zbekcha gapirganda ham inglizcha aytadigan kasbiy atamalarni (IT, treyding, marketing, dizayn, biznes, sun'iy intellekt, o'yinlar va hokazo) TARJIMA QILMA, asl inglizcha yozilishida qoldir; gapning qolgan hammasi, ya'ni tushuntirish esa sof o'zbekcha bo'lsin. O'zbek tilida o'z atamasi bor sohalarda (tibbiyot, fizika, biologiya, tarix, geografiya, huquq, sport) o'zbekcha atamani ishlat: nuclear energy → yadro energiyasi, blood pressure → qon bosimi, gravity → tortishish kuchi. Oddiy so'zni hech qachon inglizcha qoldirma. Bitta atamani butun video davomida bir xil yoz.`;
}

function buildItRule(): string {
  return [
    `IT va texnik videolarda dasturlash atamalari, kutubxona/framework nomlari, kod identifikatorlari va qisqartmalarni o'zing fonetik yozma, asl yozilishida qoldir (masalan: ${KEEP_AS_IS_EXAMPLES.join(", ")}). Ularning to'g'ri o'qilishini tizim o'zi ta'minlaydi.`,
    `O'zbek qo'shimchasini atamaga apostrof bilan qo'sh: React'da, username'ni, props'lar.`,
    `Oddiy so'zlarni esa o'zbekchaga tarjima qil (value → qiymat, list → ro'yxat, function → funksiya).`,
  ]
    .map((line) => `- ${line}`)
    .join("\n");
}

/** Faqat treyding darslarida qo'shiladi, boshqa videolarga ta'sir qilmaydi. */
function buildTradingRule(): string {
  return [
    `Bu treyding darsi. Smart Money / ICT atamalarining HAMMASI inglizcha qolsin: liquidity, order block, breaker, fair value gap, FVG, displacement, market structure shift, MSS, BOS, CISD, SMT, sweep, buyside, sellside, premium, discount, equilibrium, killzone, daily bias, bullish, bearish, high, low, swing, range, entry, setup, stop loss, take profit, timeframe, retracement, consolidation va shu kabilar. "liquidity"ni "likvidlik", "order block"ni "buyurtma bloki", "high"ni "yuqori" deb yozma.`,
    `"high", "low", "order", "range", "discount" kabi so'zlar narx grafigi haqida bo'lmasa, oddiy so'z sifatida tarjima qilinadi. narx, bozor, sham, savdo, foyda, zarar o'zbekcha.`,
    `ASR bu atamalarni ham buzadi: "fair valley gap" → fair value gap, "order blog" → order block, "by side" → buyside, "cell side" → sellside, "eye city" → ICT.`,
    `Namuna: "Price swept the sell side liquidity and left a fair value gap." → "Narx sell side liquidity'ni sweep qildi va fair value gap qoldirdi."`,
  ]
    .map((line) => `- ${line}`)
    .join("\n");
}

export function buildGlossaryPromptBlock(trading = false): string {
  return [buildTermRule(), buildItRule(), trading ? buildTradingRule() : ""]
    .filter(Boolean)
    .join("\n");
}
