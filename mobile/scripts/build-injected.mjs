// Kengaytmaning page-hook.js va content.js fayllarini ilova ichidagi YouTube
// sahifasiga qo'shiladigan matnga aylantiradi. Kengaytma kodi o'zgarmaydi:
// faqat `chrome` o'rniga ilovaning shim'i beriladi.
// Ishlatish: npm run build:injected (npm start oldidan o'zi ishlaydi).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const extension = join(root, "..", "extension");

const pageHook = readFileSync(join(extension, "page-hook.js"), "utf8");
let content = readFileSync(join(extension, "content.js"), "utf8");
const shim = readFileSync(join(root, "src", "injected", "shim.js"), "utf8");

// Telefonda internet sekinroq: subtitr kompyuterdagidan uzoqroq kutiladi.
// Kengaytmadagi qator o'zgarsa, yig'ish shu yerda to'xtaydi.
const captionWait = "setTimeout(() => finish([]), 5000)";
if (content.split(captionWait).length !== 2) {
  throw new Error("content.js dagi subtitr kutish qatori topilmadi: build-injected.mjs ni moslang");
}
content = content.replace(captionWait, () => "setTimeout(() => finish([]), 12000)");

// Kengaytmaning asosiy kodi, `chrome` = shim. Faqat bir marta ishga tushadi.
const runContent = `window.__ovozchiRunContent = function () {
  if (window.__ovozchiContentStarted || !window.__ovozchiChrome || !document.body) return;
  window.__ovozchiContentStarted = true;
  (function (chrome) {
${content}
  })(window.__ovozchiChrome);
};
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", window.__ovozchiRunContent);
} else {
  window.__ovozchiRunContent();
}`;

// Sahifa boshida: shim, player javoblarini ushlovchi hook va asosiy kod.
// Asosiy kod sahifa to'liq yuklanishini kutmaydi: sekin internetda u kech bo'ladi.
const beforeLoad = `${shim}\n${pageHook}\n${runContent}\ntrue;`;

// Sahifa yuklangandan keyin: yuqoridagisi ulgurmagan bo'lsa.
const afterLoad = `window.__ovozchiRunContent && window.__ovozchiRunContent();\ntrue;`;

const out =
  "// Avtomatik yaratilgan fayl, qo'lda o'zgartirmang.\n" +
  "// Manba: extension/page-hook.js, extension/content.js, src/injected/shim.js\n" +
  `export const BEFORE_LOAD = ${JSON.stringify(beforeLoad)};\n` +
  `export const AFTER_LOAD = ${JSON.stringify(afterLoad)};\n`;

writeFileSync(join(root, "src", "injected", "generated.ts"), out);
console.log("src/injected/generated.ts tayyor");
