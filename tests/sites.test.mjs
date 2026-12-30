// Kengaytmani YouTubedan boshqa saytlarning soxta sahifalarida yuritadi.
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
  return b;
}
const video = wav(60);

const stamp = (s) => `00:${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}.000`;
const vtt = (line, count = 12) =>
  "WEBVTT\n\n" +
  Array.from({ length: count }, (_, i) =>
    `${i + 1}\n${stamp(i * 5)} --> ${stamp(i * 5 + 4)}\n<v Ann>${line(i)}`
  ).join("\n\n");

// "track": subtitr <track> ichida; "own": pleyer VTT faylni o'zi yuklaydi.
const PAGE = (kind) => `<!doctype html><title>Course</title><h1>Ocean life</h1>
<div id="outer"><div id="box" style="width:640px;height:360px">
<video src="/video.wav" autoplay style="width:640px;height:360px">
${kind === "track" ? '<track kind="subtitles" srclang="es" src="/es.vtt"><track kind="subtitles" srclang="en" src="/en.vtt">' : ""}
</video></div></div>
<script>
if ("${kind}" === "own") { fetch("/captions/es.vtt"); fetch("/captions/en.vtt"); fetch("/captions/next-en.vtt"); }
</script>`;

let context, worker, api, requests;

before(async () => {
  api = await listen((req, res, body) => {
    const data = body ? JSON.parse(body) : null;
    requests.push({ url: req.url, data });
    if (req.url !== "/api/dub") return json(res, 503, {});
    json(res, 200, {
      hasMore: data.captionsHasMore,
      nextOffsetTime: data.captions.at(-1).end + 0.05,
      segments: data.captions.map((c) => ({
        id: `s-${c.start}`, start: c.start, end: c.end, textUz: c.text,
        audioDataUrl: `data:audio/wav;base64,${wav(3).toString("base64")}`,
      })),
    });
  });

  const dir = path.join(mkdtempSync(path.join(tmpdir(), "ovz-sites-")), "ext");
  cpSync(path.join(root, "extension"), dir, { recursive: true });
  const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8"));
  // Ruxsat oynasini sinovda bosib bo'lmaydi: Vimeo'dan boshqasi berilgan.
  manifest.host_permissions.push(
    "http://127.0.0.1/*",
    ...manifest.optional_host_permissions.filter((o) => !o.includes("vimeo"))
  );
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
  for (let i = 0; i < 50; i++) {
    const n = await worker.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).length);
    if (n) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  await context.route(/^https:\/\/[^/]*(coursera\.org|udemy\.com|ted\.com|vimeo\.com)\//, (route) => {
    const url = new URL(route.request().url());
    const text = (body) => route.fulfill({ contentType: "text/vtt", body });
    if (url.pathname === "/video.wav") {
      const from = Number(/bytes=(\d+)/.exec(route.request().headers().range || "")?.[1] || 0);
      return route.fulfill({
        status: 206,
        headers: {
          "Content-Type": "audio/wav",
          "Accept-Ranges": "bytes",
          "Content-Range": `bytes ${from}-${video.length - 1}/${video.length}`,
        },
        body: video.subarray(from),
      });
    }
    if (url.pathname.endsWith("next-en.vtt")) return text(vtt((i) => `This is the next lesson, line ${i}.`, 100));
    if (url.pathname.endsWith("en.vtt")) return text(vtt((i) => `This is the sentence number ${i} of it.`));
    if (url.pathname.endsWith("es.vtt")) return text(vtt((i) => `Esta es una frase corta ${i}.`));
    return route.fulfill({ contentType: "text/html", body: PAGE(url.searchParams.get("kind")) });
  });
});

after(async () => {
  await context?.close();
  api?.close();
});
beforeEach(() => {
  requests = [];
});

async function open(url) {
  const page = await context.newPage();
  await page.goto(url);
  const at = (mode) => page.locator(`#ovozchi-floating-root button[data-mode="${mode}"]`);
  return { page, at, dubs: () => requests.filter((r) => r.url === "/api/dub") };
}

const CASES = [
  ["https://www.coursera.org/learn/ocean/lecture/aB3dE/intro?kind=track", "coursera:aB3dE"],
  ["https://www.udemy.com/course/ocean/learn/lecture/12345?kind=own", "udemy:12345"],
  ["https://www.ted.com/talks/ann_lee_ocean_life?kind=own", "ted:ann_lee_ocean_life"],
];
for (const [url, id] of CASES) {
  test(`${id}: subtitr topiladi va dublyaj yonadi`, async () => {
    const t = await open(url);
    await t.at("idle").click();
    await t.at("active").waitFor({ timeout: 10_000 });
    const [first] = t.dubs();
    assert.equal(first.data.videoId, id);
    assert.equal(first.data.videoTitle, "Ocean life");
    assert.match(first.data.captions[0].text, /^This is the sentence number 0/);
    // Asl ovoz pasayadi, to'xtatilganda joyiga qaytadi.
    await t.page.waitForFunction(() => document.querySelector("video").volume < 0.3);
    await t.at("active").click();
    await t.page.waitForFunction(() => document.querySelector("video").volume === 1);
    assert.deepEqual(
      await t.page.evaluate(() => [...document.querySelector("video").textTracks].map((x) => x.mode)),
      url.includes("track") ? ["disabled", "disabled"] : []
    );
    await t.page.close();
  });
}

test("subtitrsiz videoda serverga so'rov ketmaydi va sabab aytiladi", async () => {
  const t = await open("https://www.udemy.com/course/ocean/learn/lecture/777?kind=none");
  await t.at("idle").click();
  await t.at("error").waitFor({ timeout: 10_000 });
  assert.match(await t.at("error").innerText(), /subtitr topilmadi/);
  assert.equal(t.dubs().length, 0);
  assert.equal(await t.page.locator("video").evaluate((v) => v.paused), false);
  await t.page.close();
});

test("keyingi darsga o'tilganda eski dublyaj to'xtaydi", async () => {
  const t = await open("https://www.udemy.com/course/ocean/learn/lecture/1?kind=own");
  await t.at("idle").click();
  await t.at("active").waitFor({ timeout: 10_000 });
  await t.page.evaluate(() => history.pushState({}, "", "/course/ocean/learn/lecture/2?kind=own"));
  await t.at("idle").waitFor({ timeout: 5000 });
  await t.page.evaluate(() => history.pushState({}, "", "/course/ocean/"));
  await t.page.locator("#ovozchi-floating-root").waitFor({ state: "detached", timeout: 5000 });
  await t.page.close();
});

test("ruxsat berilmagan saytda kengaytma ishlamaydi", async () => {
  const t = await open("https://vimeo.com/123456?kind=track");
  await t.page.waitForTimeout(1200);
  assert.equal(await t.page.locator("#ovozchi-floating-root").count(), 0);
  await t.page.close();
});
