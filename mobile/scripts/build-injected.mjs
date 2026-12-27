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
const content = readFileSync(join(extension, "content.js"), "utf8");
const shim = readFileSync(join(root, "src", "injected", "shim.js"), "utf8");

// Sahifa yuklanishidan oldin: shim va player javoblarini ushlovchi hook.
const beforeLoad = `${shim}\n${pageHook}\ntrue;`;

// Sahifa yuklangandan keyin: kengaytmaning asosiy kodi, `chrome` = shim.
const afterLoad = `if (window.__ovozchiChrome) (function (chrome) {\n${content}\n})(window.__ovozchiChrome);\ntrue;`;

const out =
  "// Avtomatik yaratilgan fayl, qo'lda o'zgartirmang.\n" +
  "// Manba: extension/page-hook.js, extension/content.js, src/injected/shim.js\n" +
  `export const BEFORE_LOAD = ${JSON.stringify(beforeLoad)};\n` +
  `export const AFTER_LOAD = ${JSON.stringify(afterLoad)};\n`;

writeFileSync(join(root, "src", "injected", "generated.ts"), out);
console.log("src/injected/generated.ts tayyor");
