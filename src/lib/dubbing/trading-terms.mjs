// Treyding (Smart Money / ICT, forex) atamalari. Bunday videolarda o'zbek
// treyderlari atamalarni inglizcha aytadi, shuning uchun ular tarjimada ham
// inglizcha qoladi, ovozda esa quyidagi o'qilishi bilan aytiladi.
//
// Plain ESM JavaScript, so scripts and tests can import it too.

/**
 * Bir ma'noli atamalar: manba gapda uchrasa, tarjimada ham bo'lishi SHART.
 * Kalit — kichik harflarda, birlikda; qiymat — o'zbek ovozi uchun o'qilishi.
 * @type {Record<string, string>}
 */
const STRICT_TERMS = {
  "order block": "order blok",
  "breaker block": "breyker blok",
  "mitigation block": "mitigeyshn blok",
  "rejection block": "rijekshn blok",
  "fair value gap": "feyr velyu gep",
  "inverse fair value gap": "invers feyr velyu gep",
  "volume imbalance": "volyum imbelens",
  "opening gap": "oupening gep",
  "liquidity sweep": "likviditi svip",
  "liquidity pool": "likviditi pul",
  "liquidity void": "likviditi void",
  "liquidity grab": "likviditi greb",
  "stop hunt": "stop hant",
  "market structure shift": "market strakche shift",
  "market structure": "market strakche",
  "break of structure": "breyk of strakche",
  "change of character": "cheynj of kerekter",
  "market maker": "market meyker",
  "smart money": "smart mani",
  "price action": "prays ekshn",
  "power of three": "pauer of sri",
  "judas swing": "judas sving",
  "optimal trade entry": "optimal treyd entri",
  "draw on liquidity": "dro on likviditi",
  "daily bias": "deyli bayas",
  "dealing range": "diling reynj",
  "premium array": "premium errey",
  "discount array": "diskaunt errey",
  "pd array": "pi di errey",
  "equal highs": "ikval hayz",
  "equal lows": "ikval louz",
  "swing high": "sving hay",
  "swing low": "sving lou",
  "higher high": "hayer hay",
  "higher low": "hayer lou",
  "lower high": "louer hay",
  "lower low": "louer lou",
  "previous day high": "privyes dey hay",
  "previous day low": "privyes dey lou",
  "buy side": "bay sayd",
  "sell side": "sel sayd",
  "stop loss": "stop loss",
  "take profit": "teyk profit",
  "kill zone": "kil zoun",
  "silver bullet": "silver bullit",
  "time frame": "taym freym",
  timeframe: "taymfreym",
  killzone: "kilzoun",
  buyside: "baysayd",
  sellside: "selsayd",
  liquidity: "likviditi",
  displacement: "displeysment",
  imbalance: "imbelens",
  equilibrium: "ikvilibrium",
  drawdown: "drodaun",
  backtest: "bektest",
  backtesting: "bektesting",
  fvg: "ef vi ji",
};

/**
 * Oddiy ma'nosi ham bor so'zlar ("high", "order", "bias"): qachon atama
 * ekanini model kontekstdan biladi, bu yerda faqat o'qilishi beriladi.
 * "gap" bu yerda yo'q: u o'zbekcha so'z ham.
 * @type {Record<string, string>}
 */
const CONTEXT_TERMS = {
  bullish: "bullish",
  bearish: "berish",
  bias: "bayas",
  sweep: "svip",
  breaker: "breyker",
  mitigation: "mitigeyshn",
  consolidation: "konsolideyshn",
  accumulation: "akkyumuleyshn",
  manipulation: "manipyuleyshn",
  distribution: "distribyushn",
  expansion: "ikspenshn",
  retracement: "ritreysment",
  reversal: "riversal",
  breakout: "breykaut",
  pullback: "pulbek",
  high: "hay",
  highs: "hayz",
  low: "lou",
  lows: "louz",
  swing: "sving",
  range: "reynj",
  discount: "diskaunt",
  buy: "bay",
  sell: "sel",
  trade: "treyd",
  trader: "treyder",
  seller: "seler",
  buyer: "bayer",
  trading: "treyding",
  entry: "entri",
  setup: "setap",
  candle: "kendl",
  wick: "vik",
  chart: "chart",
  leverage: "leverij",
  spread: "spred",
  scalping: "skalping",
  hedge: "hej",
  forex: "foreks",
  futures: "fyuchers",
  nasdaq: "nasdak",
  retail: "riteyl",
};

/** O'qilish lug'ati uchun hammasi. @type {Record<string, string>} */
export const TRADING_PRONUNCIATION = { ...CONTEXT_TERMS, ...STRICT_TERMS };

const byLength = Object.keys(STRICT_TERMS).sort((a, b) => b.length - a.length);

/** "order block" matnda "order blocks" yoki "order-block" bo'lishi mumkin. */
const STRICT_RE = new RegExp(
  `(?<![a-z])(${byLength.map((t) => t.replace(/ /g, "[\\s-]+")).join("|")})s?(?![a-z])`,
  "gi"
);

/** Ko'pchilik video matnida boshqa ma'noda ham keladigan so'zlar mavzuni ko'rsatmaydi. */
const WEAK_TOPIC_TERMS = new Set([
  "displacement", "imbalance", "equilibrium", "liquidity", "silver bullet",
  "buy side", "sell side", "time frame", "timeframe", "opening gap",
  "power of three", "market maker", "drawdown", "backtest", "backtesting",
  "higher high", "higher low", "lower high", "lower low", "swing high", "swing low",
]);

const TITLE_RE =
  /\b(forex|day ?trad(?:ing|er)|(?:futures|options|crypto|forex|swing|stock) trad(?:ing|er)s?|trading (?:strateg\w+|view|psychology|setup|plan|course)|smart money|price action|order ?blocks?|fvg|fair value gaps?|market maker models?|liquidity (?:sweep|grab|pool)s?|scalping|treyding|трейдинг|форекс)\b/i;
const ICT_TITLE_RE =
  /\bICT\b.*\b(mentorship|market|model|concepts?|trad\w*|bias|gap|setup|entry|liquidity|killzone)\b/;

/** @param {string} term */
function normalize(term) {
  return term.toLowerCase().replace(/[\s-]+/g, " ");
}

/**
 * Matndagi majburiy atamalar, birlikda va kichik harfda, takrorsiz.
 * @param {string} text
 * @returns {string[]}
 */
export function findTradingTerms(text) {
  const found = new Set();
  for (const match of String(text || "").matchAll(STRICT_RE)) {
    found.add(normalize(match[1]));
  }
  return [...found];
}

/**
 * Gap treyding darsidanmi? Javob faqat sarlavha va gapning o'ziga bog'liq,
 * shuning uchun bitta gap har safar bir xil natija beradi (kesh kaliti uchun).
 * @param {string} title
 * @param {string} text
 */
export function isTradingSpeech(title, text) {
  if (TITLE_RE.test(title) || ICT_TITLE_RE.test(title)) return true;
  const terms = findTradingTerms(text);
  return terms.length >= 2 || terms.some((t) => !WEAK_TOPIC_TERMS.has(t));
}

/**
 * Tarjimada saqlanmagan atamalar.
 * @param {string[]} terms findTradingTerms natijasi
 * @param {string} translated
 */
export function missingTerms(terms, translated) {
  const text = normalize(translated);
  return terms.filter((term) => !text.includes(term));
}
