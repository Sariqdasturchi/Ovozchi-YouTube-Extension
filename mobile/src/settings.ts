// Kengaytmadagi chrome.storage o'rniga: ovoz tanlovi va boshqa kichik
// sozlamalar telefonda saqlanadi.
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface Settings {
  selectedVoice: string;
  duckingVolume: number;
}

export interface StoredState {
  settings: Settings;
  local: Record<string, unknown>;
}

const SETTINGS_KEY = "ovozchi.settings";
const LOCAL_KEY = "ovozchi.local";

const DEFAULT_SETTINGS: Settings = {
  selectedVoice: "edge-male",
  duckingVolume: 0.15,
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export async function loadStoredState(): Promise<StoredState> {
  const [settings, local] = await Promise.all([
    readJson<Settings>(SETTINGS_KEY, DEFAULT_SETTINGS),
    readJson<Record<string, unknown>>(LOCAL_KEY, {}),
  ]);
  return { settings, local };
}

export function saveSettings(settings: Settings): void {
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)).catch(() => {});
}

export async function saveLocal(values: Record<string, unknown>): Promise<void> {
  const current = await readJson<Record<string, unknown>>(LOCAL_KEY, {});
  await AsyncStorage.setItem(
    LOCAL_KEY,
    JSON.stringify({ ...current, ...values })
  ).catch(() => {});
}
