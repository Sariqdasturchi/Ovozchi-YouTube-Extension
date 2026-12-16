/**
 * IT atamalari bo'yicha Gemini uchun qoida. Atamalarning o'qilishi endi
 * deterministik tarzda `pronunciation.mjs` lug'ati orqali ovozdan oldin
 * to'g'rilanadi, shuning uchun model atamalarni asl yozilishida qoldiradi.
 * Server tomonida qoladi, kengaytmaga hech qachon yuborilmaydi.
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

export function buildGlossaryPromptBlock(): string {
  return [
    `Dasturlash atamalari, kutubxona/framework nomlari, kod identifikatorlari va qisqartmalarni TARJIMA QILMA va o'zing fonetik yozma — ularni asl inglizcha yozilishida qoldir (masalan: ${KEEP_AS_IS_EXAMPLES.join(", ")}). Ularning to'g'ri o'qilishini tizim o'zi ta'minlaydi.`,
    `O'zbek qo'shimchasini atamaga apostrof bilan qo'sh: React'da, username'ni, props'lar.`,
    `Oddiy so'zlarni esa o'zbekchaga tarjima qil (value → qiymat, list → ro'yxat, function → funksiya).`,
  ]
    .map((line) => `- ${line}`)
    .join("\n");
}
