import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { deleteMe, getMe, type Me } from "./api";
import * as auth from "./auth";
import { IS_PLAY } from "./config";
import { getHistory, loadHistory, subscribeHistory } from "./history";
import { loadPlans } from "./plans";
import { loadPopular } from "./popular";

export type Voice = "edge-male" | "edge-female" | "voicelab-male" | "voicelab-female";

export const isNatural = (voice: Voice): boolean => voice.startsWith("voicelab");

export function voiceName(voice: Voice): string {
  if (isNatural(voice)) return "Tabiiy";
  return voice === "edge-female" ? "Madina" : "Sardor";
}

/** Tabiiy ovoz yopiq bölsa, server ham şu juftini işlatadi. */
export function allowedVoice(voice: Voice, me: Me | null): Voice {
  if (!isNatural(voice) || canUseNatural(me)) return voice;
  return voice.endsWith("female") ? "edge-female" : "edge-male";
}

/** Tölangan tarif: Premium yoki (keyinçalik) Pro. */
export function isPaid(me: Me | null): boolean {
  return Boolean(me && me.plan !== "free");
}

export function canUseNatural(me: Me | null): boolean {
  return Boolean(me && (!me.enforced || isPaid(me)));
}

/** Dublyaj paytida videoning öz ovozi. */
export type Original = "off" | "low" | "high";
export const ORIGINALS: Original[] = ["off", "low", "high"];
const ORIGINAL_KEY = "ovozchi.original";
const SETTINGS_KEY = "ovozchi.settings";
const WELCOMED_KEY = "ovozchi.welcomed";
const VOICES: Voice[] = ["edge-male", "edge-female", "voicelab-male", "voicelab-female"];

interface Store {
  ready: boolean;
  welcomed: boolean;
  setWelcomed: (value: boolean) => void;
  voice: Voice;
  setVoice: (voice: Voice) => void;
  original: Original;
  setOriginal: (value: Original) => void;
  me: Me | null;
  signedIn: boolean;
  refreshMe: () => Promise<Me | null>;
  signIn: () => Promise<auth.SignInResult>;
  signOut: () => Promise<void>;
  /** Xato matnini qaytaradi, öçgan bölsa null. */
  deleteAccount: () => Promise<string | null>;
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("StoreProvider yöq");
  return store;
}

export function useHistory() {
  return useSyncExternalStore(subscribeHistory, getHistory, getHistory);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [welcomed, setWelcomedState] = useState(false);
  const [voice, setVoiceState] = useState<Voice>("edge-male");
  const [original, setOriginalState] = useState<Original>("low");
  const [me, setMe] = useState<Me | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const request = useRef(0);

  const refreshMe = useCallback(async () => {
    const id = ++request.current;
    const next = await getMe();
    // Kiriş yoki çiqişdan oldingi kech javob yangisini bosib ketmasin.
    if (id !== request.current) return next;
    if (next) setMe(next);
    setSignedIn(await auth.hasSession());
    return next;
  }, []);

  useEffect(() => {
    (async () => {
      const [rawSettings, rawWelcomed, rawOriginal, session] = await Promise.all([
        AsyncStorage.getItem(SETTINGS_KEY).catch(() => null),
        AsyncStorage.getItem(WELCOMED_KEY).catch(() => null),
        AsyncStorage.getItem(ORIGINAL_KEY).catch(() => null),
        auth.hasSession(),
        loadHistory(),
        loadPopular(),
        IS_PLAY ? undefined : loadPlans(),
      ]);
      try {
        const saved = JSON.parse(rawSettings || "{}").selectedVoice;
        if (VOICES.includes(saved)) setVoiceState(saved);
      } catch {
        // buzilgan yozuv: odatdagi ovoz qoladi
      }
      const savedOriginal = ORIGINALS.find((o) => o === rawOriginal);
      if (savedOriginal) setOriginalState(savedOriginal);
      setWelcomedState(rawWelcomed === "1" || session);
      setSignedIn(session);
      setReady(true);
      refreshMe();
    })();
  }, [refreshMe]);

  // Telegram'dagi tölovdan yoki boşqa ilovadan qaytganda tarif yangilanadi.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshMe();
    });
    return () => sub.remove();
  }, [refreshMe]);

  const setWelcomed = useCallback((value: boolean) => {
    setWelcomedState(value);
    AsyncStorage.setItem(WELCOMED_KEY, value ? "1" : "0").catch(() => {});
  }, []);

  const setVoice = useCallback((next: Voice) => {
    setVoiceState(next);
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ selectedVoice: next })).catch(() => {});
  }, []);

  const setOriginal = useCallback((next: Original) => {
    setOriginalState(next);
    AsyncStorage.setItem(ORIGINAL_KEY, next).catch(() => {});
  }, []);

  const signIn = useCallback(async () => {
    const result = await auth.signInWithGoogle();
    if (result.ok) {
      setSignedIn(true);
      await refreshMe();
    }
    return result;
  }, [refreshMe]);

  const signOut = useCallback(async () => {
    setMe(null);
    setSignedIn(false);
    await auth.signOut();
    await refreshMe();
  }, [refreshMe]);

  const deleteAccount = useCallback(async () => {
    const res = await deleteMe();
    if (!res.ok) {
      // 405: server hali yangilanmagan.
      if (res.status === 405) return "Hozirça öçirib bölmadi. Yordamga yozing.";
      return res.error ?? "Hisobni öçirib bölmadi. Qayta urinib köring.";
    }
    await signOut();
    return null;
  }, [signOut]);

  const value = useMemo<Store>(
    () => ({
      ready,
      welcomed,
      setWelcomed,
      voice,
      setVoice,
      original,
      setOriginal,
      me,
      signedIn,
      refreshMe,
      signIn,
      signOut,
      deleteAccount,
    }),
    [ready, welcomed, setWelcomed, voice, setVoice, original, setOriginal, me, signedIn, refreshMe, signIn, signOut, deleteAccount]
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function minutesLeft(me: Me | null): number | null {
  if (!me || !me.enforced || me.edgeRemainingTodaySec === null) return null;
  return Math.max(0, Math.floor(me.edgeRemainingTodaySec / 60));
}

export function formatUzs(amount: number): string {
  return `${String(Math.round(amount)).replace(/\B(?=(\d{3})+$)/g, " ")} söm`;
}
