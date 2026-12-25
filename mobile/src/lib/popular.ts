import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE } from "./config";
import type { Video } from "./youtube";

/**
 * "Şu hafta köp tinglangan" videolar: serverda admin tasdiqlagan röyxat.
 * Server javob bermasa oxirgi saqlangani, u ham bölmasa tayyor tavsiyalar qoladi.
 */
const KEY = "ovozchi.popular";
const FRESH_MS = 30 * 60 * 1000;
const NOTE = "Şu hafta köp tinglangan";

let saved: Video[] = [];
let checkedAt = 0;

function clean(raw: unknown): Video[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((v) => {
    const id = String(v?.id ?? "");
    const title = typeof v?.title === "string" ? v.title.trim() : "";
    if (!/^[A-Za-z0-9_-]{11}$/.test(id) || !title || seen.has(id)) return [];
    seen.add(id);
    return [{ id, title, note: NOTE }];
  });
}

export async function loadPopular(): Promise<void> {
  try {
    saved = clean(JSON.parse((await AsyncStorage.getItem(KEY)) ?? "[]"));
  } catch {
    saved = [];
  }
}

export const getPopular = (): Video[] => saved;

export async function refreshPopular(): Promise<Video[]> {
  if (Date.now() - checkedAt < FRESH_MS) return saved;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // Kim söraganini yubormaymiz: javob hammaga bir xil.
    const res = await fetch(`${API_BASE}/api/mashhur`, { signal: controller.signal });
    if (res.ok) {
      saved = clean((await res.json())?.videos);
      checkedAt = Date.now();
      AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
    } else if (res.status === 404) {
      // Serverda bu röyxat (hali) yöq: eskisini ham körsatmaymiz.
      saved = [];
      checkedAt = Date.now();
      AsyncStorage.removeItem(KEY).catch(() => {});
    }
  } catch {
    // Internet yöq: saqlangan röyxat qoladi.
  } finally {
    clearTimeout(timer);
  }
  return saved;
}
