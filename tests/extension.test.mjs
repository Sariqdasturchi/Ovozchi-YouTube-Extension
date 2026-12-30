// Kengaytmani soxta YouTube sahifasida va soxta server bilan haqiqiy
// Chromium'da yuritadi. Playwright global o'rnatilgan bo'lsa ham topiladi.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { json, listen } from "./helpers.mjs";

const require = createRequire(import.meta.url);
function playwright() {
  try {
    return require("playwright");
  } catch {
    return require(`${execFileSync("npm", ["root", "-g"]).toString().trim()}/playwright`);
  }
}

const root = path.resolve(import.meta.dirname, "..");

function wav(seconds, rate = 8000) {
  const size = seconds * rate * 2;
  const b = Buffer.alloc(44 + size);
  b.write("RIFF", 0); b.writeUInt32LE(36 + size, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(size, 40);
  for (let i = 0; i < size / 2; i++) b.writeInt16LE(3000 * Math.sin(i * 0.3), 44 + i * 2);
  return b;
}
const speech = (seconds) => `data:audio/wav;base64,${wav(seconds).toString("base64")}`;

// Soxta pleyer: haqiqiysi kabi subtitrni faqat yo'lka o'zgarganda yuklaydi.
const PAGE = (cc) => `<!doctype html><title>Ocean - YouTube</title>
<div id="movie_player" class="html5-video-player" style="position:relative;width:640px;height:360px">
<video class="html5-main-video" src="/video.wav" autoplay></video></div>
<script>
const p = document.getElementById("movie_player"); let track = {};
const load = () => { const x = new XMLHttpRequest();
  x.open("GET", "/api/timedtext?v=" + new URLSearchParams(location.search).get("v")); x.send(); };
const has = !location.search.includes("nocc");
p.getPlayerResponse = () => ({ captions: { playerCaptionsTracklistRenderer: {
  captionTracks: has ? [{ languageCode: "en" }] : [] } } });
p.loadModule = () => {}; p.unloadModule = () => { track = {}; };
p.getOption = () => track;
p.setOption = (_m, _k, t) => { if (t.languageCode && t.languageCode !== track.languageCode) { track = t; load(); } else track = t; };
${cc ? 'p.setOption("captions", "track", { languageCode: "en" });' : ""}
</script>`;

const CAPTIONS = JSON.stringify({
  events: Array.from({ length: 30 }, (_, i) => ({
    tStartMs: i * 5000,
    dDurationMs: 4800,
    segs: [{ utf8: `This is sentence number ${i} of it.` }],
  })),
});

let context, worker, api, onDub, onAudio, requests;

before(async () => {
  api = await listen((req, res, body) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" });
      return res.end();
    }
    const data = body ? JSON.parse(body) : null;
    requests.push({ url: req.url, data, headers: req.headers, at: Date.now() });
    if (req.url === "/api/dub") return onDub(res, data, req);
    if (req.url === "/api/dub-audio") return onAudio(res, data, req);
    if (req.url === "/api/auth/config") {
      return json(res, 200, { authEnabled: true, supabaseUrl: api.url, supabaseAnonKey: "x" });
    }
    return json(res, 503, {});
  });

  const dir = path.join(mkdtempSync(path.join(tmpdir(), "ovz-ext-")), "ext");
  cpSync(path.join(root, "extension"), dir, { recursive: true });
  const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8"));
  manifest.host_permissions.push("http://127.0.0.1/*");
  writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest));

  context = await playwright().chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${dir}`,
      `--load-extension=${dir}`,
      "--autoplay-policy=no-user-gesture-required",
      "--proxy-bypass-list=127.0.0.1",
    ],
  });
  worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  await worker.evaluate((url) => chrome.storage.sync.set({ apiBase: url }), api.url);

  await context.route("https://www.youtube.com/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/video.wav") {
      const all = video;
      const from = Number(/bytes=(\d+)/.exec(route.request().headers().range || "")?.[1] || 0);
      return route.fulfill({
        status: 206,
        headers: {
          "Content-Type": "audio/wav",
          "Accept-Ranges": "bytes",
          "Content-Range": `bytes ${from}-${all.length - 1}/${all.length}`,
        },
        body: all.subarray(from),
      });
    }
    if (url.pathname === "/api/timedtext") return route.fulfill({ body: CAPTIONS });
    if (url.pathname === "/watch") {
      return route.fulfill({ contentType: "text/html", body: PAGE(url.searchParams.has("cc")) });
    }
    return route.fulfill({ status: 404, body: "" });
  });
});
const video = wav(150);

after(async () => {
  await context?.close();
  api?.close();
});

beforeEach(async () => {
  requests = [];
  onDub = dubAll();
  onAudio = (res) => json(res, 200, { status: "silence", audioDataUrl: null });
  await worker.evaluate(() => chrome.storage.local.set({ authSession: null }));
});

/** Answers like the real server; every dubbed sentence lasts `seconds`. */
function dubAll(seconds = 3) {
  return (res, data) => {
    if (!data.captions) return fail(res, 422, "NO_CAPTIONS");
    json(res, 200, {
      hasMore: data.captionsHasMore,
      nextOffsetTime: data.captions.at(-1).end + 0.05,
      segments: data.captions.map((c) => ({
        id: `s-${Math.round(c.start * 100)}`,
        start: c.start,
        end: c.end,
        textUz: c.text,
        audioDataUrl: speech(seconds),
      })),
    });
  };
}
const fail = (res, status, code) => json(res, status, { error: "x", code });

let n = 0;
async function open(query = "") {
  const page = await context.newPage();
  await page.goto(`https://www.youtube.com/watch?v=test${String(++n).padStart(7, "0")}${query}`);
  const button = page.locator("#ovozchi-floating-root button");
  await button.waitFor();
  return {
    page,
    button,
    mode: () => button.getAttribute("data-mode"),
    waitMode: (mode, timeout = 15_000) =>
      page.locator(`#ovozchi-floating-root button[data-mode="${mode}"]`).waitFor({ timeout }),
    video: (fn, arg) => page.locator("video").evaluate(fn, arg),
  };
}

test("odatdagi boshlanish: dublyaj yonadi va davomini oldindan so'raydi", async () => {
  const t = await open();
  await t.button.click();
  await t.waitMode("active");
  await t.page.waitForTimeout(1500);
  assert.equal(await t.video((v) => v.paused), false);
  assert.ok(requests.filter((r) => r.url === "/api/dub").length >= 2);
  await t.page.close();
});

test("birinchi so'rov vaqtincha xato bersa, dublyaj o'zi qayta urinadi", async () => {
  let k = 0;
  onDub = (res, data) =>
    ++k <= 2 ? fail(res, 502, "TRANSLATION_FAILED") : dubAll()(res, data);
  const t = await open();
  await t.button.click();
  await t.waitMode("active");
  const [a, b, c] = requests.filter((r) => r.url === "/api/dub");
  assert.deepEqual(a.data.captions, b.data.captions);
  assert.deepEqual(b.data.captions, c.data.captions);
  await t.page.close();
});

test("server umuman ishlamasa, xato ko'rinadi va video davom etadi", async () => {
  onDub = (res) => fail(res, 502, "TTS_FAILED");
  const t = await open();
  await t.button.click();
  await t.waitMode("error", 20_000);
  assert.equal(await t.video((v) => v.paused), false);
  await t.page.close();
});

test("daqiqa tugagan bo'lsa qayta urinmaydi", async () => {
  onDub = (res) => fail(res, 402, "LIMIT_REACHED");
  const t = await open();
  await t.button.click();
  await t.waitMode("error");
  assert.equal(requests.filter((r) => r.url === "/api/dub").length, 1);
  await t.page.close();
});

test("subtitri doim yoqiq odamda ham subtitr topiladi", async () => {
  const t = await open("&cc=1");
  await t.page.waitForTimeout(500);
  const clicked = Date.now();
  await t.button.click();
  await t.waitMode("active");
  const first = requests.find((r) => r.url === "/api/dub");
  assert.ok(first.data.captions?.length, "subtitrsiz so'raldi");
  assert.ok(first.at - clicked < 2000, `${first.at - clicked} ms kutildi`);
  await t.page.close();
});

test("birinchi bo'lakda nutq chiqmasa ham, davomi bo'lsa dublyaj to'xtamaydi", async () => {
  let k = 0;
  onDub = (res, data) =>
    ++k === 1
      ? json(res, 200, { hasMore: true, nextOffsetTime: 9.85, segments: [] })
      : dubAll()(res, data);
  const t = await open();
  await t.button.click();
  await t.waitMode("active");
  await t.page.waitForTimeout(800);
  assert.equal(await t.mode(), "active");
  assert.ok(k >= 2);
  await t.page.close();
});

test("server sekinlashsa, gaplar tashlab ketilmaydi: video biroz kutadi", async () => {
  let k = 0;
  onDub = (res, data) => {
    // 1-so'rov 0-10 soniyani beradi, 2-si 12 soniya kechikadi.
    if (++k === 2) setTimeout(() => dubAll()(res, data), 12_000);
    else dubAll()(res, data);
  };
  const t = await open();
  await t.button.click();
  await t.waitMode("active");
  const start = Date.now();
  await t.page.waitForTimeout(11_500);
  const at = await t.video((v) => v.currentTime);
  assert.ok(at < 10.8, `video ${at.toFixed(1)}-soniyaga o'tib ketdi`);
  await t.waitMode("active");
  await t.page.waitForTimeout(500);
  assert.equal(await t.video((v) => v.paused), false);
  assert.ok(Date.now() - start < 20_000);
  await t.page.close();
});

test("jonli rejim: 'so'rovlar ko'p' javobi dublyajni o'chirmaydi", async () => {
  onDub = (res) => fail(res, 422, "NO_CAPTIONS");
  let k = 0;
  onAudio = (res) =>
    ++k === 1
      ? fail(res, 429, "RATE_LIMITED")
      : json(res, 200, { status: "ready", audioDataUrl: speech(2) });
  const t = await open("&nocc=1");
  await t.button.click();
  await t.waitMode("active");
  for (let i = 0; i < 40 && k < 2; i++) {
    await t.page.waitForTimeout(500);
    assert.notEqual(await t.mode(), "error");
  }
  assert.ok(k >= 2, "keyingi bo'lak yuborilmadi");
  await t.page.close();
});

test("kirish vaqtincha yangilanmasa, so'rov 'mehmon' nomidan ketmaydi", async () => {
  await worker.evaluate(() =>
    chrome.storage.local.set({
      authSession: { accessToken: "old", refreshToken: "r", expiresAt: Date.now() - 1000 },
    })
  );
  const t = await open(); // soxta Supabase doim 503 qaytaradi
  await t.button.click();
  await t.waitMode("error", 20_000);
  assert.equal(requests.filter((r) => r.url === "/api/dub").length, 0);
  await t.page.close();
});
