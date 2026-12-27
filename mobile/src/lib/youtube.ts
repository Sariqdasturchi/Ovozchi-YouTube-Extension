// YouTube qidiruvi va havolalari. Kalit kerak emas: YouTube'ning özi
// brauzerga beradigan natijalar sahifasi öqiladi.

export interface Video {
  id: string;
  title: string;
  /** Kanal nomi yoki "Ingliz tilida". */
  note: string;
  durationSec?: number;
}

const ID = "[A-Za-z0-9_-]{11}";
const LINK = new RegExp(
  `(?:youtu\\.be/|youtube(?:-nocookie)?\\.com/(?:shorts/|live/|embed/|v/|watch\\?(?:[^\\s#]*&)?v=))(${ID})(?![A-Za-z0-9_-])`,
  "i"
);

export function parseVideoId(text: string): string | null {
  return LINK.exec(text)?.[1] ?? null;
}

export function thumbnail(id: string, quality: "hq720" | "hqdefault" = "hq720"): string {
  return `https://i.ytimg.com/vi/${id}/${quality}.jpg`;
}

/** 754 -> "12:34" */
export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

const DESKTOP_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

function toSeconds(text: string | undefined): number | undefined {
  if (!text || !/^\d+(:\d{2}){1,2}$/.test(text)) return undefined;
  return text.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
}

// YouTube javobining tuzilişi hujjatlanmagan, şuning uçun erkin tur.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

function textOf(node: Json): string {
  if (!node) return "";
  if (typeof node.simpleText === "string") return node.simpleText;
  return (node.runs || []).map((r: Json) => r.text || "").join("");
}

function collect(node: Json, out: Video[], seen: Set<string>): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collect(item, out, seen);
    return;
  }
  const v = node.videoRenderer;
  if (v?.videoId) {
    const durationSec = toSeconds(textOf(v.lengthText));
    // Vaqti yöq natija jonli efir: uni hozirça dublyaj qilib bölmaydi.
    if (durationSec && !seen.has(v.videoId)) {
      seen.add(v.videoId);
      out.push({
        id: v.videoId,
        title: textOf(v.title),
        note: textOf(v.ownerText) || textOf(v.longBylineText),
        durationSec,
      });
    }
    return;
  }
  for (const key of Object.keys(node)) collect(node[key], out, seen);
}

export function parseResults(html: string): Video[] {
  const at = html.indexOf("ytInitialData = {");
  if (at < 0) throw new Error("no results data");
  const from = html.indexOf("{", at);
  const to = html.indexOf(";</script>", from);
  if (to < 0) throw new Error("no results end");
  const data = JSON.parse(html.slice(from, to));
  const out: Video[] = [];
  collect(data.contents, out, new Set());
  return out;
}

const CACHE_MS = 10 * 60 * 1000;
const PAUSE_MS = 60 * 1000;
const searches = new Map<string, { at: number; videos: Video[] }>();
const known = new Map<string, Video>();
let pausedUntil = 0;

/** YouTube soröv köpligidan vaqtinça çeklagan. */
export class YouTubeBusyError extends Error {}

/** Çeklov kelsa, bir daqiqa YouTube'ga umuman soröv yubormaymiz. */
async function ask(url: string, init: RequestInit): Promise<Response> {
  if (Date.now() < pausedUntil) throw new YouTubeBusyError();
  const res = await fetch(url, init);
  if (res.status === 429 || res.url.includes("google.com/sorry")) {
    pausedUntil = Date.now() + PAUSE_MS;
    throw new YouTubeBusyError();
  }
  return res;
}

export async function searchVideos(query: string, signal: AbortSignal): Promise<Video[]> {
  const key = query.toLowerCase().replace(/\s+/g, " ");
  const saved = searches.get(key);
  if (saved && Date.now() - saved.at < CACHE_MS) return saved.videos;
  const res = await ask(
    `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%253D%253D&hl=en`,
    { headers: { "User-Agent": DESKTOP_UA, "Accept-Language": "en" }, signal }
  );
  if (!res.ok) throw new Error(`search ${res.status}`);
  const videos = parseResults(await res.text());
  if (videos.length) {
    if (searches.size >= 30) searches.delete(searches.keys().next().value as string);
    searches.delete(key);
    searches.set(key, { at: Date.now(), videos });
  }
  return videos;
}

/** Havola orqali oçilgan videoning nomi; topilmasa null. */
export async function fetchVideo(id: string, signal?: AbortSignal): Promise<Video | null> {
  const saved = known.get(id);
  if (saved) return saved;
  const res = await ask(
    `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`,
    { signal }
  );
  // 401/403: egasi boşqa saytlarda körsatişni yopgan, lekin video bor.
  if (res.status === 401 || res.status === 403) return { id, title: "YouTube videosi", note: "" };
  if (!res.ok) return null;
  const data = await res.json();
  const video = { id, title: String(data.title || "YouTube videosi"), note: String(data.author_name || "") };
  known.set(id, video);
  return video;
}

/** Asosiy ekrandagi tavsiyalar: subtitri bor, qisqaroq videolar. */
export const PICKS: Video[] = [
  { id: "yYt_psQXvEM", title: "Okean tubidagi ov", note: "Ingliz tilida", durationSec: 334 },
  { id: "Cyl3X88KEgg", title: "Nega Quyoş tizimidan çiqolmaymiz", note: "Ingliz tilida", durationSec: 764 },
  { id: "iszTT9U4OA8", title: "Tokioning mazali köçalari", note: "Ingliz tilida", durationSec: 1147 },
  { id: "idrbwnWLJ7w", title: "Tun böyi uxlamasangiz nima böladi", note: "Ingliz tilida", durationSec: 337 },
  { id: "vG-Bgdxb7L8", title: "Alp toğlari qanday paydo bölgan", note: "Ingliz tilida", durationSec: 1045 },
  { id: "LPZh9BOjkQs", title: "Sun’iy intellekt qanday gapiradi", note: "Ingliz tilida", durationSec: 478 },
  { id: "cmGMlzXlbUQ", title: "Çaqmoqda pişirilgan göşt", note: "Ingliz tilida", durationSec: 1503 },
];
