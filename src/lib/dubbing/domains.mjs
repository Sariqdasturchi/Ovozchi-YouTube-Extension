// Gap qaysi sohaga tegishli va unda qaysi inglizcha atamalar qolishi shart.
//
// Plain ESM JavaScript, so scripts and tests can import it too.

import { FIELDS } from "./field-terms.mjs";
import { findTradingTerms, isTradingSpeech } from "./trading-terms.mjs";

/** Treyding qoidalari yoki o'qilishlari o'zgarsa, oshirilsin (kesh kaliti). */
const TRADING_VERSION = 1;

const normalize = (/** @type {string} */ s) => s.toLowerCase().replace(/[\s-]+/g, " ");

const MATCHERS = FIELDS.map((field) => ({
  field,
  re: new RegExp(
    `(?<![a-z])(${Object.keys(field.terms)
      .sort((a, b) => b.length - a.length)
      .map((t) => t.replace(/[ -]/g, "[\\s-]+"))
      .join("|")})s?(?![a-z])`,
    "gi"
  ),
}));

/** @param {RegExp} re @param {string} text */
function matches(re, text) {
  return [...new Set([...text.matchAll(re)].map((m) => normalize(m[1])))];
}

/**
 * Natija faqat sarlavha va gapning o'ziga bog'liq: bitta gap uchun har safar
 * bir xil, shuning uchun `key` kesh kalitida ishlatiladi.
 * @param {string} title
 * @param {string} text
 * @returns {{ id: string, key: string, name: string, terms: string[] } | null}
 */
export function detectDomain(title, text) {
  const source = String(text || "");
  if (isTradingSpeech(title, source)) {
    return {
      id: "trading",
      key: `trading-${TRADING_VERSION}`,
      name: "treyding",
      terms: findTradingTerms(source),
    };
  }
  // Sarlavha sohani aytmasa, gapning o'zida kamida ikkita atama kerak.
  const hit =
    MATCHERS.find(({ field }) => field.title.test(title)) ??
    MATCHERS.find(({ re }) => matches(re, source).length >= 2);
  if (!hit) return null;
  const { field, re } = hit;
  const terms = matches(re, source);
  // Atamasi yo'q gapga qo'shimcha qoida ham kerak emas: eski keshi qoladi.
  if (!terms.length) return null;
  return { id: field.id, key: `${field.id}-${field.version}`, name: field.name, terms };
}

/**
 * Tarjimada saqlanmagan atamalar.
 * @param {string[]} terms
 * @param {string} translated
 */
export function missingTerms(terms, translated) {
  const text = normalize(translated);
  return terms.filter((term) => !text.includes(term));
}
