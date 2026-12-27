// Treydingdan boshqa sohalarning majburiy atamalari: o'zbek mutaxassislari
// ularni inglizcha aytadi. Kalit — kichik harflarda, birlikda; qiymat —
// o'zbek ovozi uchun o'qilishi. O'zbekchasi keng tarqalgan so'zlar (neyron
// tarmoq, maqsadli auditoriya, biznes model) bu yerga qo'shilmaydi.
//
// Yangi soha qo'shish: shu ro'yxatga bitta yozuv. Atamalar o'zgarsa, version
// ham oshirilsin: u kesh kalitiga kiradi.
//
// Plain ESM JavaScript, so scripts and tests can import it too.

/**
 * @typedef {{ id: string, version: number, name: string, title: RegExp, terms: Record<string, string> }} Field
 * @type {Field[]}
 */
export const FIELDS = [
  {
    id: "ai",
    version: 1,
    name: "sun'iy intellekt",
    title: /\b(machine learning|deep learning|LLMs?|GPT|ChatGPT|Claude|Gemini|AI (?:agents?|models?|tools?|engineer\w*)|prompt engineering|neural networks?|fine[- ]tuning|RAG)\b/i,
    terms: {
      "machine learning": "mashin lerning",
      "deep learning": "dip lerning",
      "reinforcement learning": "rienforsment lerning",
      "prompt engineering": "prompt injiniring",
      "fine-tuning": "fayn tyuning",
      "context window": "kontekst vindou",
      "vector database": "vektor deytabeys",
      "open source": "oupen sors",
      overfitting: "overfiting",
      embedding: "embeding",
    },
  },
  {
    id: "it",
    version: 1,
    name: "dasturlash",
    title: /\b(react|next\.?js|node\.?js|javascript|typescript|python|django|flutter|kotlin|golang|rust|docker|kubernetes|devops|css|html|sql|api|backend|frontend|full[- ]?stack|programming|coding|software engineer\w*|web dev\w*|system design|leetcode|git|github)\b/i,
    terms: {
      "pull request": "pul rikvest",
      "code review": "koud revyu",
      "unit test": "yunit test",
      "design pattern": "dizayn pattern",
      "dependency injection": "dipendensi injekshn",
      "load balancer": "loud balanser",
      "garbage collector": "garbij kollektor",
      "state management": "steyt menejment",
      "server-side rendering": "server sayd rendering",
      "event loop": "ivent lup",
      "race condition": "reys kondishn",
      "tech stack": "tek stek",
      "system design": "sistem dizayn",
      "clean code": "klin koud",
      "rate limiting": "reyt limiting",
      middleware: "midlver",
    },
  },
  {
    id: "marketing",
    version: 1,
    name: "marketing",
    title: /\b(marketing|(?:facebook|google|instagram|tiktok|meta) ads?|SEO|copywriting|sales funnels?|lead generation|dropshipping|affiliate|e-?commerce|shopify)\b/i,
    terms: {
      "landing page": "lending peyj",
      "conversion rate": "konvershn reyt",
      "click-through rate": "klik tru reyt",
      "engagement rate": "ingeyjment reyt",
      "call to action": "kol tu ekshn",
      "lead magnet": "lid magnit",
      "lead generation": "lid jenereyshn",
      "sales funnel": "seylz fanel",
      "cost per click": "kost per klik",
      "affiliate marketing": "affiliyeyt marketing",
      retargeting: "retargeting",
      copywriting: "kopirayting",
      dropshipping: "dropshipping",
      backlink: "beklink",
      upsell: "apsel",
    },
  },
  {
    id: "business",
    version: 1,
    name: "biznes va startap",
    title: /\b(startups?|entrepreneur\w*|venture capital|y combinator|founders?|business (?:model|plan|strategy)|SaaS|fundraising|pitch deck)\b/i,
    terms: {
      "product-market fit": "prodakt market fit",
      "pitch deck": "pitch dek",
      "cash flow": "kesh flou",
      "burn rate": "bern reyt",
      "churn rate": "chern reyt",
      "unit economics": "yunit ekonomiks",
      "due diligence": "dyu dilijens",
      "minimum viable product": "minimum vayabl prodakt",
      "lifetime value": "layftaym velyu",
      "customer acquisition cost": "kastomer ekvizishn kost",
    },
  },
  {
    id: "design",
    version: 1,
    name: "dizayn va video",
    title: /\b(figma|UI\/?UX|UX|UI design|graphic design|photoshop|illustrator|after effects|premiere pro|davinci resolve|capcut|video editing|color grading|motion (?:design|graphics)|blender|cinematography|filmmaking)\b/i,
    terms: {
      "auto layout": "avto leyaut",
      "design system": "dizayn sistem",
      "user flow": "yuzer flou",
      "mood board": "mud bord",
      "color grading": "kolor greyding",
      "motion blur": "moushn blyur",
      "green screen": "grin skrin",
      "b-roll": "bi roul",
      "jump cut": "jamp kat",
      wireframe: "vayrfreym",
      keyframe: "kifreym",
    },
  },
  {
    id: "games",
    version: 1,
    name: "o'yinlar",
    title: /\b(gameplay|walkthrough|speedrun\w*|let'?s play|minecraft|fortnite|valorant|dota ?2?|counter[- ]?strike|cs ?2|cs:?go|pubg|league of legends|roblox|esports?|elden ring|gta)\b/i,
    terms: {
      "battle royale": "betl royal",
      "boss fight": "boss fayt",
      "skill tree": "skil tri",
      "side quest": "sayd kvest",
      "loot box": "lut boks",
      "open world": "oupen vorld",
      "early game": "yorli geym",
      "late game": "leyt geym",
      gameplay: "geympley",
      speedrun: "spidran",
      respawn: "rispaun",
      cooldown: "kuldaun",
    },
  },
];

/** @type {Record<string, string>} */
export const FIELD_PRONUNCIATION = Object.assign({}, ...FIELDS.map((f) => f.terms));
