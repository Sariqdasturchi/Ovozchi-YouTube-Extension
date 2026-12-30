import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { askedSegments, geminiAnswer, json, listen, load } from "./helpers.mjs";

console.warn = console.log = console.error = () => {};
process.env.GEMINI_API_KEY = "test";
delete process.env.ELEVENLABS_API_KEY;
delete process.env.VOICELAB_API_KEY;
delete process.env.GROQ_API_KEY;
globalThis.__after = [];

const EXTENSION_WAIT_MS = 28_000;
const AUDIO = Buffer.alloc(6000, 1);
let gemini, onGemini, calls, POST;

before(async () => {
  gemini = await listen((req, res, body) => {
    calls.push(req.url);
    onGemini(req, res, body);
  });
  process.env.GOOGLE_GEMINI_BASE_URL = gemini.url;
  ({ POST } = await load("src/app/api/dub/route.ts"));
});
after(() => gemini.close());
beforeEach(() => {
  calls = [];
  onGemini = translateAll;
  globalThis.__edge = async () => AUDIO;
});

const uz = (s) => ({ index: s.index, textUz: `Tarjima ${s.text}` });
const translateAll = (_req, res, body) =>
  json(res, 200, geminiAnswer(askedSegments(body).map(uz)));

let video = 0;
/** One request for `n` sentences of 5 seconds, of a video nobody dubbed yet. */
async function dub(n, headers = {}, post = POST, prefix = "vid") {
  const id = `${prefix}${String(++video).padStart(8, "0")}`;
  const { NextRequest } = await import("next/dist/server/web/spec-extension/request.js");
  const started = Date.now();
  const res = await post(
    new NextRequest("http://localhost/api/dub", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${video}`, ...headers },
      body: JSON.stringify({
        videoId: id,
        videoTitle: `Ocean ${id}`,
        currentTime: 0,
        maxSegments: 5,
        captionsHasMore: true,
        voice: "edge-male",
        captions: Array.from({ length: n }, (_, i) => ({
          start: i * 5,
          end: i * 5 + 4.8,
          text: `sentence ${i} of ${id}`,
        })),
      }),
    })
  );
  return { status: res.status, data: await res.json(), ms: Date.now() - started };
}

test("hammasi joyida bo'lsa 5 gap ham ovozlanadi, Gemini bir marta so'raladi", async () => {
  const r = await dub(5);
  assert.equal(r.status, 200);
  assert.equal(r.data.segments.length, 5);
  assert.equal(calls.length, 1);
});

test("Gemini bir gapni tashlab ketsa, u qayta so'raladi", async () => {
  let first = true;
  onGemini = (_req, res, body) => {
    const items = askedSegments(body).map(uz);
    if (first) items.splice(2, 1);
    first = false;
    json(res, 200, geminiAnswer(items));
  };
  const r = await dub(5);
  assert.equal(r.data.segments.length, 5);
  assert.match(r.data.segments[2].textUz, /sentence 2/);
});

test("bitta bloklangan gap qolgan 4 tasini to'xtatmaydi", async () => {
  onGemini = (_req, res, body) => {
    const asked = askedSegments(body);
    if (asked.some((s) => s.text.startsWith("sentence 1"))) {
      return json(res, 200, { promptFeedback: { blockReason: "PROHIBITED_CONTENT" } });
    }
    json(res, 200, geminiAnswer(asked.map(uz)));
  };
  const r = await dub(5);
  assert.equal(r.status, 200);
  assert.deepEqual(
    r.data.segments.map((s) => s.start),
    [0, 10, 15, 20]
  );
});

test("Gemini band (503) bo'lsa kutib, zaxira modelda qayta uriniladi", async () => {
  const start = Date.now();
  onGemini = (req, res, body) => {
    if (Date.now() - start < 900) return json(res, 503, { error: { code: 503, message: "overloaded" } });
    translateAll(req, res, body);
  };
  const r = await dub(5);
  assert.equal(r.status, 200);
  assert.equal(r.data.segments.length, 5);
});

test("Gemini javob bermasa ham, server kengaytmadan oldin javob beradi", async () => {
  onGemini = () => {};
  const r = await dub(2);
  assert.equal(r.status, 502);
  assert.equal(r.data.code, "TRANSLATION_FAILED");
  assert.ok(r.ms < EXTENSION_WAIT_MS - 3000, `${r.ms} ms`);
});

test("Gemini bir marta osilib qolsa, keyingi urinish ulguradi", async () => {
  let first = true;
  onGemini = (...args) => {
    if (first) first = false;
    else translateAll(...args);
  };
  const r = await dub(2);
  assert.equal(r.status, 200);
  assert.ok(r.ms < 15_000, `${r.ms} ms`);
});

test("Gemini bo'sh ro'yxat qaytarsa, bu 'nutq yo'q' emas, xato", async () => {
  onGemini = (_req, res) => json(res, 200, geminiAnswer([]));
  const r = await dub(2);
  assert.equal(r.status, 502);
});

test("Edge ovozi ketma-ket 2 marta uzilsa ham gap yo'qolmaydi", async () => {
  const failed = new Map();
  globalThis.__edge = async (text) => {
    const n = failed.get(text) ?? 0;
    failed.set(text, n + 1);
    if (/ikki/.test(text) && n < 2) throw new Error("socket closed");
    return AUDIO;
  };
  const r = await dub(3);
  assert.equal(r.data.segments.length, 3);
});

test("Edge osilib qolsa, server kengaytmadan oldin javob beradi", async () => {
  globalThis.__edge = async () => "hang";
  const r = await dub(2);
  assert.equal(r.data.code, "TTS_FAILED");
  assert.ok(r.ms < EXTENSION_WAIT_MS - 3000, `${r.ms} ms`);
});

test("kirish xizmati uzilsa, Premium odam bepulga aylanib qolmaydi", async () => {
  let authDown = false;
  const row = (user) => ({
    premium_until: user ? new Date(Date.now() + 9e8).toISOString() : null,
    month_used_seconds: 0,
    natural_period_start: null,
    natural_used_seconds: 0,
    extra_seconds: 0,
    edge_today: user ? 0 : 99999, // bepul daqiqalar tugagan
    natural_today: 0,
    ip_today: 0,
  });
  const supabase = await listen((req, res, body) => {
    if (req.url.startsWith("/auth/v1/user")) {
      return authDown ? json(res, 503, {}) : json(res, 200, { id: "u1", email: "a@b.c" });
    }
    const args = body && body.startsWith("{") ? JSON.parse(body) : {};
    if (req.url.endsWith("/ovozchi_status")) return json(res, 200, row(args.p_user));
    if (req.url.endsWith("/ovozchi_take")) return json(res, 200, { status: row(args.p_user), taken: {} });
    json(res, 200, []);
  });
  process.env.SUPABASE_URL = supabase.url;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test";
  try {
    const { POST: post } = await load("src/app/api/dub/route.ts");
    const person = { "x-ovozchi-install": "11111111-1111-4111-8111-111111111111" };
    const known = { ...person, authorization: "Bearer known" };
    assert.equal((await dub(1, known, post)).status, 200);
    authDown = true;
    const now = Date.now;
    Date.now = () => now() + 120_000; // 1 daqiqalik kesh eskirgan
    try {
      assert.equal((await dub(1, known, post)).status, 200);
    } finally {
      Date.now = now;
    }
    // Hali tanilmagan token: "daqiqa tugadi" emas, vaqtinchalik xato.
    const unknown = await dub(1, { ...person, authorization: "Bearer new" }, post);
    assert.equal(unknown.status, 503);
    assert.equal(unknown.data.code, "UPSTREAM_ERROR");
  } finally {
    await Promise.allSettled(globalThis.__after);
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    supabase.close();
  }
});

test("boshqa saytdagi dars subtitri bilan ovozlanadi, subtitrsiz yoki notanish sayt rad etiladi", async () => {
  const ok = await dub(2, {}, POST, "udemy:");
  assert.equal(ok.status, 200);
  assert.equal(ok.data.segments.length, 2);
  assert.equal((await dub(0, {}, POST, "udemy:")).data.code, "NO_CAPTIONS");
  assert.equal((await dub(2, {}, POST, "boshqa:")).status, 400);
});
