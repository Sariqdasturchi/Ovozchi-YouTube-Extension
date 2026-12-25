// Kengaytmaning background.js qiladigan ishini ilovada bajaradi: ovozchi.uz
// serveriga so'rov yuboradi. Ilova so'rovlarida Origin sarlavhasi bo'lmaydi,
// shuning uchun server ularni kengaytma so'rovlari kabi qabul qiladi.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";

export const API_BASE = "https://ovozchi.uz";

const INSTALL_ID_KEY = "ovozchi.installId";
let installIdPromise: Promise<string> | null = null;

/** Bepul tarif limiti shu anonim ID bo'yicha hisoblanadi. */
export function getInstallId(): Promise<string> {
  if (!installIdPromise) {
    installIdPromise = (async () => {
      const saved = await AsyncStorage.getItem(INSTALL_ID_KEY);
      if (saved) return saved;
      const created = randomUUID();
      await AsyncStorage.setItem(INSTALL_ID_KEY, created);
      return created;
    })();
  }
  return installIdPromise;
}

async function identityHeaders(): Promise<Record<string, string>> {
  return { "X-Ovozchi-Install": await getInstallId() };
}

export interface ApiResult {
  ok: boolean;
  status: number;
  data: unknown;
  code: string | null;
  error: string | null;
}

async function request(
  path: string,
  init: RequestInit,
  timeoutMs: number
): Promise<ApiResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...(init.headers || {}), ...(await identityHeaders()) },
      signal: controller.signal,
    });
    let data: any = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    return {
      ok: response.ok,
      status: response.status,
      data,
      code: data && data.code ? data.code : null,
      error: data && data.error ? data.error : null,
    };
  } catch (err: any) {
    const aborted = err && err.name === "AbortError";
    return {
      ok: false,
      status: 0,
      data: null,
      code: aborted ? "TIMEOUT" : "NETWORK_ERROR",
      error: aborted ? "Server javob bermadi." : "Serverga ulanib bölmadi.",
    };
  } finally {
    clearTimeout(timer);
  }
}

function postJson(path: string, payload: unknown, timeoutMs: number) {
  return request(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );
}

export interface Me {
  edgeRemainingTodaySec?: number;
  [key: string]: unknown;
}

export async function getMe(): Promise<Me | null> {
  const res = await request("/api/me", { method: "GET" }, 8000);
  return res.ok ? (res.data as Me) : null;
}

/**
 * content.js `chrome.runtime.sendMessage` orqali yuboradigan xabarlarga
 * javob. Javob shakli kengaytmaning background.js javobi bilan bir xil.
 */
export async function handleExtensionMessage(message: any): Promise<unknown> {
  switch (message?.type) {
    case "OVOZCHI_REQUEST_DUB":
      return postJson(
        "/api/dub",
        {
          videoId: message.videoId,
          videoTitle: message.videoTitle,
          currentTime: message.currentTime,
          playbackRate: message.playbackRate,
          maxSegments: message.maxSegments,
          captions: message.captions,
          captionsHasMore: message.captionsHasMore,
          contextBefore: message.contextBefore,
          contextAfter: message.contextAfter,
          voice: message.voice,
        },
        28000
      );
    case "OVOZCHI_DUB_AUDIO":
      return postJson(
        "/api/dub-audio",
        {
          audioBase64: message.audioBase64,
          mimeType: message.mimeType,
          videoTitle: message.videoTitle,
          voice: message.voice,
        },
        28000
      );
    case "OVOZCHI_ME": {
      const res = await request("/api/me", { method: "GET" }, 8000);
      return { ok: res.ok, data: res.data, localEmail: null };
    }
    default:
      return { ok: false, code: "UNSUPPORTED", error: "Ilovada hali yo'q." };
  }
}
