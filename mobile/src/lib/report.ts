// Dublyaj boşlanmasa, sababini ovozchi.uz ga yuboradi: kim ekani yuborilmaydi
// (hisob, email va örnatiş raqami yöq), faqat xato kodi va telefon turi.
import Constants from "expo-constants";
import { Platform } from "react-native";
import { API_BASE, IS_PLAY } from "./config";

export interface Failure {
  /** Masalan NO_SUBTITLES, TIMEOUT, LOGIN_REQUIRED, START_TIMEOUT. */
  code: string;
  videoId: string;
  /** Sahifa ichidagi holat: subtitr neçta, skript qaçon işga tuşgan. */
  detail?: string;
}

const sent = new Set<string>();
const cut = (value: unknown, max: number) => String(value ?? "").slice(0, max);

export function reportFailure({ code, videoId, detail }: Failure): void {
  // Bitta video uçun bir xil xato ilova yopilgunça bir marta ketadi.
  const key = `${code}|${videoId}`;
  if (__DEV__ || sent.has(key) || sent.size >= 20) return;
  sent.add(key);

  const phone = Platform.constants as { Release?: string; Model?: string; Manufacturer?: string };
  const body = {
    code: cut(code, 40),
    videoId: cut(videoId, 11),
    detail: cut(detail, 300),
    appVersion: cut(Constants.expoConfig?.version, 20),
    versionCode: Constants.expoConfig?.android?.versionCode ?? 0,
    store: IS_PLAY ? "play" : "apk",
    os: Platform.OS,
    osVersion: cut(phone.Release ?? Platform.Version, 20),
    model: cut([phone.Manufacturer, phone.Model].filter(Boolean).join(" "), 60),
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  fetch(`${API_BASE}/api/ilova-xato`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: controller.signal,
  })
    .catch(() => {})
    .finally(() => clearTimeout(timer));
}
