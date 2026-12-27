// Talaffuz lug'ati: inglizcha IT atamalarini o'zbek TTS ovozi to'g'ri
// o'qishi uchun o'zbekcha fonetik yozuvga almashtiradi. Faqat ovoz uchun
// ishlatiladi — foydalanuvchiga ko'rinadigan tarjima matni o'zgarmaydi.
//
// Plain ESM JavaScript, so scripts/voice-samples.mjs can import it too.

import { EXTRA_PRONUNCIATION } from "./pronunciation-dictionary.mjs";
import { FIELD_PRONUNCIATION } from "./field-terms.mjs";
import { TRADING_PRONUNCIATION } from "./trading-terms.mjs";

/**
 * Kalit — kichik harflardagi atama, qiymat — o'zbek ovozi uchun o'qilishi.
 * Ko'p so'zli atamalar ham bo'lishi mumkin ("next.js").
 * @type {Record<string, string>}
 */
const BASE_PRONUNCIATION = {
  // Tillar, freymvorklar, vositalar
  "next.js": "nekst jey es",
  "node.js": "noud jey es",
  "vue.js": "vyu jey es",
  "nuxt.js": "nakst jey es",
  "express.js": "ekspress jey es",
  javascript: "javaskript",
  typescript: "taypskript",
  react: "reakt",
  redux: "ridaks",
  vue: "vyu",
  angular: "angulyar",
  svelte: "svelt",
  node: "noud",
  nodejs: "noud jey es",
  deno: "dino",
  bun: "ban",
  python: "payton",
  django: "jango",
  flask: "flask",
  java: "java",
  kotlin: "kotlin",
  swift: "svift",
  golang: "golang",
  rust: "rast",
  php: "pi eych pi",
  laravel: "laravel",
  ruby: "rubi",
  rails: "reyls",
  docker: "doker",
  kubernetes: "kubernetis",
  git: "git",
  github: "githab",
  gitlab: "gitlab",
  npm: "en pi em",
  yarn: "yarn",
  pnpm: "pi en pi em",
  vite: "vit",
  webpack: "vebpek",
  tailwind: "teylvind",
  bootstrap: "butstrep",
  firebase: "fayrbeys",
  supabase: "supabeys",
  vercel: "versel",
  mongodb: "mongo di bi",
  mongo: "mongo",
  postgres: "postgres",
  postgresql: "postgres kyu el",
  mysql: "may es kyu el",
  redis: "redis",
  graphql: "graf kyu el",
  prisma: "prizma",
  linux: "linuks",
  ubuntu: "ubuntu",
  windows: "vindous",
  chrome: "krom",
  google: "gugl",
  youtube: "yutub",
  vscode: "vi es kod",

  // Umumiy dasturlash atamalari
  frontend: "frontend",
  backend: "bekend",
  fullstack: "fulstek",
  framework: "freymvork",
  library: "laybreri",
  component: "komponent",
  components: "komponentlar",
  props: "props",
  prop: "prop",
  state: "steyt",
  hook: "huk",
  hooks: "huklar",
  usestate: "yuz steyt",
  useeffect: "yuz effekt",
  useref: "yuz ref",
  usememo: "yuz memo",
  usecallback: "yuz kolbek",
  usecontext: "yuz kontekst",
  use: "yuz",
  effect: "effekt",
  callback: "kolbek",
  context: "kontekst",
  render: "render",
  rendering: "rendering",
  router: "rauter",
  route: "rut",
  routing: "rauting",
  middleware: "midlver",
  server: "server",
  client: "klayent",
  request: "rikvest",
  response: "rispons",
  endpoint: "endpoint",
  deploy: "deploy",
  build: "bild",
  debug: "debag",
  bug: "bag",
  cache: "kesh",
  token: "token",
  session: "seshn",
  cookie: "kuki",
  cookies: "kukilar",
  username: "yuzerneym",
  user: "yuzer",
  users: "yuzerlar",
  password: "parol",
  email: "imeyl",
  login: "login",
  logout: "logaut",
  signup: "saynap",
  admin: "admin",
  dashboard: "deshbord",
  database: "deytabeys",
  query: "kveri",
  schema: "skima",
  table: "teybl",
  model: "model",
  array: "erey",
  object: "obyekt",
  string: "string",
  boolean: "bulin",
  number: "namber",
  null: "nal",
  undefined: "andefaynd",
  true: "tru",
  false: "fols",
  const: "konst",
  let: "let",
  var: "var",
  async: "eysink",
  await: "eveyt",
  promise: "promis",
  fetch: "fech",
  import: "import",
  export: "eksport",
  default: "difolt",
  return: "ritern",
  console: "konsol",
  log: "log",
  map: "mep",
  filter: "filtr",
  reduce: "ridyus",
  push: "push",
  key: "ki",
  value: "velyu",
  type: "tayp",
  types: "tayplar",
  interface: "interfeys",
  class: "klass",
  extends: "ekstends",
  constructor: "konstruktor",
  method: "metod",
  event: "ivent",
  onclick: "on klik",
  onchange: "on cheynj",
  click: "klik",
  input: "input",
  output: "autput",
  button: "baton",
  form: "form",
  div: "div",
  span: "span",
  layout: "leyaut",
  page: "peyj",
  template: "templeyt",
  style: "stayl",
  styles: "stayllar",
  plugin: "plagin",
  package: "pekej",
  repository: "repozitoriy",
  commit: "kommit",
  branch: "brench",
  merge: "merj",
  pull: "pul",
  terminal: "terminal",
  localhost: "lokalhost",
  port: "port",
  file: "fayl",
  folder: "folder",
  index: "indeks",
  app: "epp",
  web: "veb",
  website: "vebsayt",
  online: "onlayn",
  offline: "oflayn",
  first: "ferst",
  last: "last",
  name: "neym",
  id: "ay di",
  data: "deyta",
  item: "aytem",
  items: "aytemlar",
  list: "list",
  todo: "tudu",
  count: "kaunt",
  counter: "kaunter",
  set: "set",
  get: "get",
  update: "apdeyt",
  delete: "dilit",
  create: "kriyeyt",
};

/**
 * To'liq lug'at: kengaytirilgan ro'yxat + asosiy ro'yxat (asosiysi ustun).
 * "_" bilan tugagan kalitlar faqat takrorlanishdan saqlanish uchun — tashlanadi.
 * @type {Record<string, string>}
 */
export const PRONUNCIATION = Object.fromEntries(
  Object.entries({
    ...FIELD_PRONUNCIATION,
    ...TRADING_PRONUNCIATION,
    ...EXTRA_PRONUNCIATION,
    ...BASE_PRONUNCIATION,
  }).filter(
    ([k]) => !k.endsWith("_")
  )
);

// Harfma-harf o'qiladigan qisqartmalar (JSX → jey es eks).
const LETTERS = {
  A: "ey", B: "bi", C: "si", D: "di", E: "i", F: "ef", G: "ji", H: "eych",
  I: "ay", J: "jey", K: "key", L: "el", M: "em", N: "en", O: "ou", P: "pi",
  Q: "kyu", R: "ar", S: "es", T: "ti", U: "yu", V: "vi", W: "dablyu",
  X: "eks", Y: "vay", Z: "zed",
};

// O'zbekcha qisqartmalar — harflab o'qilmaydi, tegmaymiz.
const UZBEK_ACRONYMS = new Set(["AQSH", "BMT", "MDH", "OAV", "TV", "OTM", "IIV"]);

// Lug'atdagi atama + qo'shimcha ko'rinishiga tushib qoladigan oddiy o'zbekcha
// so'zlar ("bun" + "i" = "buni"). Ular hech qachon almashtirilmaydi.
const UZBEK_WORDS = new Set([
  "buni", "buning", "bunda", "bundagi", "bundan", "bunga", "bunim", "bunimiz",
  "chunki",
  "ini", "idi",
]);

// Kichik harfda oddiy o'zbekcha so'z, atama esa faqat katta harfda: "ip" va "IP".
const UPPERCASE_ONLY = new Set(["ip"]);

// So'z sifatida o'qiladigan qisqartmalar.
const ACRONYM_WORDS = {
  JSON: "jeyson",
  AJAX: "eyjeks",
  REST: "rest",
  CRUD: "krad",
  SaaS: "sas",
  NASA: "nasa",
  GIF: "gif",
  JPEG: "jeypeg",
  JPG: "jeypeg",
  PNG: "pi en ji",
  README: "ridmi",
  CORS: "kors",
  SIBI: "sibi",
  BISI: "bisi",
  OAuth: "ou aut",
  DOM: "dom",
  RAM: "ram",
  ROM: "rom",
  YAML: "yaml",
  NaN: "nan",
  WiFi: "vay fay",
  NATO: "nato",
  FIFA: "fifa",
  UEFA: "uyefa",
  // O'zbekcha harf nomlari bilan o'qiladiganlar
  DNK: "de en ka",
  RNK: "er en ka",
  XXR: "xe xe er",
  BAA: "be a a",
  YEI: "ye i",
  YeI: "ye i",
};

// O'zbekcha qo'shimchalar: "username'ni", "userlar", "React-da".
const SUFFIX =
  "(?:lar(?:ni|ning|da|dan|ga|i|imiz|ingiz)?|ning|ni|da|dagi|dan|ga|ka|qa|ni|i|si|im|ing|imiz|ingiz|dir|mi)";

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function spellLetters(acronym) {
  return acronym
    .split("")
    .map((ch) => LETTERS[ch] ?? ch)
    .join(" ");
}

// Uzunroq atamalar avval tekshiriladi ("next.js" "next"dan oldin).
const TERMS = Object.keys(PRONUNCIATION)
  .sort((a, b) => b.length - a.length);

const TERM_RE = new RegExp(
  `(?<![A-Za-z'])(${TERMS.map(escapeRegex).join("|")})(?:(['-]?)(${SUFFIX}))?(?![A-Za-z'])`,
  "gi"
);

/**
 * Lug'atdagi atamalar va qisqartmalarni o'qilishga almashtiradi.
 * Faqat camelCase bo'linishidan OLDIN chaqiriladi (useState butunligicha
 * topilsin), keyin esa qolgan alohida so'zlar uchun yana bir bor.
 * @param {string} text
 */
export function applyPronunciation(text) {
  let out = String(text || "");

  // 1) So'z sifatida o'qiladigan qisqartmalar
  for (const [acr, reading] of Object.entries(ACRONYM_WORDS)) {
    out = out.replace(
      new RegExp(`(?<![A-Za-z])${escapeRegex(acr)}(?:(['-]?)(${SUFFIX}))?(?![A-Za-z'])`, "g"),
      (_, _sep, suffix) => (suffix ? `${reading}${suffix}` : reading)
    );
  }

  // 2) Lug'at
  out = out.replace(TERM_RE, (_, term, sep, suffix) => {
    if (!sep && UZBEK_WORDS.has(`${term}${suffix ?? ""}`.toLowerCase())) return _;
    if (UPPERCASE_ONLY.has(term)) return _;
    const reading = PRONUNCIATION[term.toLowerCase()];
    if (!reading) return _;
    return suffix ? `${reading}${suffix.toLowerCase()}` : reading;
  });

  // 3) Qolgan 2–5 harfli bosh harfli qisqartmalar: JSX → jey es eks
  out = out.replace(
    new RegExp(`(?<![A-Za-z'])([A-Z]{2,5})(?:(['-]?)(${SUFFIX}))?(?![A-Za-z'])`, "g"),
    (match, acr, _sep, suffix) => {
      if (UZBEK_ACRONYMS.has(acr)) return match;
      const spoken = spellLetters(acr);
      return suffix ? `${spoken}${suffix}` : spoken;
    }
  );

  return out;
}

/**
 * Model bergan o'qilishlardan ishonchlilarini tanlaydi: so'z manba gapda bor,
 * bizning lug'atda yo'q va o'qilishi oddiy lotin harflarida bo'lishi kerak.
 * Aks holda o'zbekcha so'z buzilib o'qilishi mumkin ("gap", "bun").
 * @param {unknown} raw
 * @param {string} sourceText
 * @returns {Record<string, string>}
 */
export function pickReadings(raw, sourceText) {
  /** @type {Record<string, string>} */
  const picked = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return picked;
  const source = String(sourceText || "").toLowerCase();
  for (const [key, value] of Object.entries(raw)) {
    const term = key.trim().toLowerCase();
    const reading = typeof value === "string" ? value.trim().toLowerCase() : "";
    if (!/^[a-z][a-z -]{2,39}$/.test(term) || term === "gap") continue;
    if (!/^[a-z][a-z' -]{1,59}$/.test(reading)) continue;
    // Bizning lug'at to'liq qoplagan ibora ("buy side liquidity") modelga berilmaydi.
    if (!/[a-z]/.test(term.replace(TERM_RE, "")) || UZBEK_WORDS.has(term)) continue;
    if (!new RegExp(`(?<![a-z])${escapeRegex(term)}(?:s|es)?(?![a-z])`).test(source)) continue;
    picked[term] = reading;
  }
  return picked;
}

/**
 * @param {string} text
 * @param {Record<string, string>} readings pickReadings natijasi
 */
export function applyReadings(text, readings) {
  const terms = Object.keys(readings).sort((a, b) => b.length - a.length);
  if (!terms.length) return text;
  const re = new RegExp(
    `(?<![A-Za-z'])(${terms.map(escapeRegex).join("|")})(?:(['-]?)(${SUFFIX}))?(?![A-Za-z'])`,
    "gi"
  );
  return text.replace(re, (_, term, _sep, suffix) =>
    `${readings[term.toLowerCase()]}${suffix ? suffix.toLowerCase() : ""}`
  );
}
