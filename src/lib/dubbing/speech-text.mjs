// Prepares translated Uzbek text so a TTS voice reads it cleanly:
// consistent oʻ/gʻ and tutuq belgisi, numbers as words, and code symbols
// (=, {}, camelCase, user.name) turned into speakable words.
//
// Plain ESM JavaScript so scripts/voice-samples.mjs can import it too.

import { applyPronunciation, applyReadings } from "./pronunciation.mjs";

/** @typedef {"ascii" | "modifier" | "cyrillic"} SpeechTextStyle */

const APOSTROPHES = /[’‘`´ʻʼʹ′]/g;

const ONES = ["", "bir", "ikki", "uch", "to'rt", "besh", "olti", "yetti", "sakkiz", "to'qqiz"];
const TENS = ["", "o'n", "yigirma", "o'ttiz", "qirq", "ellik", "oltmish", "yetmish", "sakson", "to'qson"];
const SCALES = [
  [1_000_000_000, "milliard"],
  [1_000_000, "million"],
  [1_000, "ming"],
];

/** @param {number} n integer 0..999 */
function hundredsToUz(n) {
  const parts = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h) parts.push(h === 1 ? "yuz" : `${ONES[h]} yuz`);
  if (rest >= 10) parts.push(TENS[Math.floor(rest / 10)]);
  if (rest % 10) parts.push(ONES[rest % 10]);
  return parts.join(" ");
}

/** @param {number} n non-negative integer */
export function integerToUz(n) {
  if (!Number.isFinite(n) || n < 0) return String(n);
  if (n === 0) return "nol";
  if (n >= 1e12) return String(n);
  const parts = [];
  let rest = n;
  for (const [value, word] of SCALES) {
    const count = Math.floor(rest / value);
    if (count) {
      parts.push(count === 1 && word === "ming" ? "ming" : `${hundredsToUz(count)} ${word}`);
      rest %= value;
    }
  }
  if (rest) parts.push(hundredsToUz(rest));
  return parts.join(" ");
}

/** 5 -> beshinchi, 2 -> ikkinchi. @param {number} n */
function ordinalToUz(n) {
  const words = integerToUz(n);
  return /[aeiou]$/.test(words) ? `${words}nchi` : `${words}inchi`;
}

const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100 };

/** "XIX asr" -> "19-asr", so it is read as a number. @param {string} text */
function romanCenturies(text) {
  return text.replace(/\b([IVXLC]{1,6})[\s-]+(?=asr)/g, (_, roman) => {
    const values = [...roman].map((ch) => ROMAN[ch]);
    const total = values.reduce(
      (sum, v, i) => sum + (v < (values[i + 1] ?? 0) ? -v : v),
      0
    );
    return `${total}-`;
  });
}

/** @param {string} text */
function numbersToWords(text) {
  return text
    // 2026-yilda -> ikki ming yigirma oltinchi yilda, 1-dars -> birinchi dars
    .replace(/(\d+)-(?=[A-Za-z])/g, (_, d) => `${ordinalToUz(Number(d))} `)
    .replace(/(\d+)\s*%/g, (_, d) => `${integerToUz(Number(d))} foiz`)
    .replace(/(\d+)[.,](\d+)/g, (_, a, b) =>
      `${integerToUz(Number(a))} butun ${integerToUz(Number(b))}`
    )
    .replace(/\d+/g, (d) => (d.length > 12 ? d : integerToUz(Number(d))));
}

/** Turns code-like tokens and symbols into speakable words. @param {string} text */
function codeToSpeech(text) {
  return (
    text
      // user.firstName -> user firstName (not decimals, handled later)
      .replace(/([A-Za-z_])\.(?=[A-Za-z_])/g, "$1 ")
      // firstName -> first name, useState -> use state
      .replace(/([a-z])([A-Z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`)
      .replace(/_/g, " ")
      .replace(/\s*(!==|!=)\s*/g, " teng emas ")
      .replace(/\s*=>\s*/g, " ")
      .replace(/\s*(===|==|=)\s*/g, " teng ")
      .replace(/\s*&&\s*/g, " va ")
      .replace(/\s*\|\|\s*/g, " yoki ")
      .replace(/\s*&\s*/g, " va ")
      .replace(/(\w)\s*\+\s*(\w)/g, "$1 plyus $2")
      .replace(/[{}[\]()<>`*#|\\^~"«»“”]/g, " ")
      .replace(/(\w)\/(\w)/g, "$1 $2")
      .replace(/;/g, ",")
  );
}

/** @param {string} text */
function toModifierLetters(text) {
  return text
    .replace(/([oOgG])'/g, "$1ʻ")
    .replace(/'/g, "ʼ");
}

const CYR_PAIRS = [
  ["o'", "ў"], ["O'", "Ў"], ["g'", "ғ"], ["G'", "Ғ"],
  ["sh", "ш"], ["Sh", "Ш"], ["SH", "Ш"],
  ["ch", "ч"], ["Ch", "Ч"], ["CH", "Ч"],
  ["yo", "ё"], ["Yo", "Ё"], ["yu", "ю"], ["Yu", "Ю"],
  ["ya", "я"], ["Ya", "Я"], ["ye", "е"], ["Ye", "Е"],
];
const CYR_SINGLE = {
  a: "а", b: "б", d: "д", e: "е", f: "ф", g: "г", h: "ҳ", i: "и", j: "ж",
  k: "к", l: "л", m: "м", n: "н", o: "о", p: "п", q: "қ", r: "р", s: "с",
  t: "т", u: "у", v: "в", x: "х", y: "й", z: "з", c: "к", w: "в", "'": "ъ",
};

/** @param {string} text */
function toCyrillic(text) {
  // Word-initial "e" is "э" in Uzbek Cyrillic.
  let out = text.replace(/(^|[^A-Za-z'])([eE])/g, (_, pre, e) => pre + (e === "e" ? "э" : "Э"));
  for (const [lat, cyr] of CYR_PAIRS) out = out.split(lat).join(cyr);
  return out.replace(/[A-Za-z']/g, (ch) => {
    const lower = ch.toLowerCase();
    const mapped = CYR_SINGLE[lower] ?? ch;
    return ch === lower ? mapped : mapped.toUpperCase();
  });
}

/**
 * @param {string} text translated Uzbek text
 * @param {SpeechTextStyle} [style]
 * @param {Record<string, string>} [readings] lug'atda yo'q atamalarning o'qilishi
 * @returns {string}
 */
export function prepareUzbekSpeechText(text, style = "ascii", readings = {}) {
  let out = String(text || "").replace(APOSTROPHES, "'");
  out = romanCenturies(out);
  out = applyReadings(out, readings);
  // IT atamalari: avval butun tokenlar (useState, Next.js, JSX), so'ng
  // camelCase bo'lingandan keyin qolgan so'zlar (first name, user).
  out = applyPronunciation(out);
  out = codeToSpeech(out);
  out = applyPronunciation(out);
  // Keep apostrophes only inside words (o'zi, ma'no); drop quote marks.
  // bog', tog' kabi so'z oxiridagi g'/o' saqlanadi.
  out = out.replace(/(?<![oOgG])'(?![A-Za-z])|(?<![A-Za-z])'/g, "");
  out = numbersToWords(out);
  out = out.replace(/\s+([,.!?:])/g, "$1").replace(/\s+/g, " ").trim();
  if (style === "modifier") return toModifierLetters(out);
  if (style === "cyrillic") return toCyrillic(out);
  return out;
}

/** @param {string | undefined} value @returns {SpeechTextStyle} */
export function parseSpeechTextStyle(value) {
  return value === "modifier" || value === "cyrillic" ? value : "ascii";
}
