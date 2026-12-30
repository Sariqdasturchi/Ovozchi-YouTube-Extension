// Kengaytmaning background.js qiladigan işini ilovada bajaradi: ovozchi.uz
// serveriga sörov yuboradi. Ilova sörovlarida Origin sarlavhasi bölmaydi,
// şuning uçun server ularni kengaytma sörovlari kabi qabul qiladi.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { getAccessToken } from "./auth";
import { API_BASE } from "./config";

const INSTALL_ID_KEY = "ovozchi.installId";
let installIdPromise: Promise<string> | null = null;

/** Bepul tarif limiti şu anonim ID böyiça hisoblanadi. */
function getInstallId(): Promise<string> {
  if (!installIdPromise) {
    installIdPromise = (async () => {
      const saved = await AsyncStorage.getItem(INSTALL_ID_KEY);
      if (saved) return saved;
      const created = randomUUID();
      await AsyncStorage.setItem(INSTALL_ID_KEY, created);
      return created;
    })().catch((err) => {
      installIdPromise = null;
      throw err;
    });
  }
  return installIdPromise;
}

async function identityHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "X-Ovozchi-Install": await getInstallId(),
  };
  const token = await getAccessToken().catch(() => null);
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export interface ApiResult<D = unknown> {
  ok: boolean;
  status: number;
  data: D | null;
  code: string | null;
  error: string | null;
}

async function request<D>(
  path: string,
  init: RequestInit,
  timeoutMs: number
): Promise<ApiResult<D>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...(init.headers || {}), ...(await identityHeaders()) },
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => null)) as
      | (D & { code?: string; error?: string })
      | null;
    return {
      ok: response.ok,
      status: response.status,
      data,
      code: data?.code ?? null,
      error: data?.error ?? null,
    };
  } catch (err) {
    const aborted = (err as Error)?.name === "AbortError";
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

function getJson<D>(path: string, timeoutMs = 10000) {
  return request<D>(path, { method: "GET", cache: "no-store" }, timeoutMs);
}

function postJson<D>(path: string, payload: unknown, timeoutMs: number) {
  return request<D>(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );
}

// --- Tarif va qolgan daqiqalar ---

export interface Me {
  enforced: boolean;
  plan: "free" | "premium" | "pro";
  /** Pro'da `plan` ham "premium" bölib keladi. */
  tier?: "free" | "premium" | "pro";
  signedIn: boolean;
  email: string | null;
  premiumUntil: string | null;
  naturalRemainingSec: number | null;
  /** Oylik tabiiy ovozdan qolgani, paketlarsiz. */
  naturalMonthlyLeftSec?: number;
  /** Sotib olingan qöşimça paketlar. */
  extraSec?: number;
  edgeRemainingTodaySec: number | null;
  edgeDailyLimitSec: number;
  edgePeriod: "day" | "month";
  /** Faqat Bepul tarifda: şu kalendar oydan qolgani. */
  freeMonthlyLeftSec?: number;
  limits?: Record<string, number>;
}

export async function getMe(): Promise<Me | null> {
  const res = await getJson<Me>("/api/me", 8000);
  return res.ok ? res.data : null;
}

/** Hisobni butunlay öçiradi. Internet sekin bölsa ham server işni tugatadi. */
export function deleteMe() {
  return request<{ ok: boolean }>("/api/me", { method: "DELETE" }, 20000);
}

export async function getVoiceHealth(): Promise<Record<string, boolean>> {
  const res = await getJson<{ voices?: Record<string, boolean> }>("/api/health", 8000);
  return res.data?.voices ?? {};
}

// --- Tölov ---

export type ProductId = "premium_month" | "premium_year" | "pro_month";

export interface PayOptions {
  providers: string[];
  manualVia: "telegram" | "card";
  products: { id: string; title: string; priceUzs: number }[];
}

export function getPayOptions() {
  return getJson<PayOptions>("/api/billing/checkout");
}

export interface Checkout {
  orderId: number;
  redirectUrl?: string;
}

export function createCheckout(productId: ProductId, provider: string) {
  return postJson<Checkout>("/api/billing/checkout", { productId, provider }, 15000);
}

export async function getOrderStatus(orderId: number): Promise<string | null> {
  const res = await getJson<{ status?: string }>(`/api/billing/order?id=${orderId}`);
  return res.ok ? (res.data?.status ?? null) : null;
}

/** Qöşimça daqiqa paketlari Telegram botda sotiladi. */
export function getMinutesBotLink() {
  return getJson<{ url?: string }>("/api/billing/bot-link?mode=minutes");
}

// --- Dublyaj ---

/**
 * content.js `chrome.runtime.sendMessage` orqali yuboradigan xabarlarga
 * javob. Javob şakli kengaytmaning background.js javobi bilan bir xil.
 */
export async function handleExtensionMessage(
  message: Record<string, unknown> | undefined
): Promise<ApiResult<unknown>> {
  if (message?.type === "OVOZCHI_REQUEST_DUB") {
    const payload = { ...message, type: undefined };
    const result = await postJson("/api/dub", payload, 28000);
    // Mobil aloqa bir lahza uzilsa, dublyaj şu bilan töxtab qolmasin.
    if (result.code !== "NETWORK_ERROR") return result;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return postJson("/api/dub", payload, 28000);
  }
  return {
    ok: false,
    status: 0,
    data: null,
    code: "UNSUPPORTED",
    error: "Ilovada hali yöq.",
  };
}
