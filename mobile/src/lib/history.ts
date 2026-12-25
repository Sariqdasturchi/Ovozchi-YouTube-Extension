import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Video } from "./youtube";

/** Körilgan videolar faqat telefonda saqlanadi. */
export interface Watched extends Video {
  positionSec: number;
  durationSec: number;
  at: number;
}

const KEY = "ovozchi.history";
const MAX = 60;

let items: Watched[] = [];
const listeners = new Set<() => void>();
let writeTimer: ReturnType<typeof setTimeout> | null = null;

function changed(): void {
  listeners.forEach((fn) => fn());
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => {});
  }, 300);
}

export async function loadHistory(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved = raw ? JSON.parse(raw) : [];
    if (Array.isArray(saved)) items = saved.filter((v) => v && typeof v.id === "string");
  } catch {
    items = [];
  }
  listeners.forEach((fn) => fn());
}

export function subscribeHistory(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getHistory = (): Watched[] => items;

export function findWatched(id: string): Watched | undefined {
  return items.find((v) => v.id === id);
}

export function remember(entry: Watched): void {
  items = [entry, ...items.filter((v) => v.id !== entry.id)].slice(0, MAX);
  changed();
}

export function forget(id: string): void {
  items = items.filter((v) => v.id !== id);
  changed();
}

/** Oxirigaça körilgan hisoblanadi: 15 soniyadan kam qolgan. */
export function isFinished(v: Watched): boolean {
  return v.durationSec > 0 && v.durationSec - v.positionSec < 15;
}

export function restLabel(v: Watched): string {
  if (isFinished(v)) return "Körib bölingan";
  const minutes = Math.ceil((v.durationSec - v.positionSec) / 60);
  return `${minutes} daqiqa qoldi`;
}
