// Google orqali kiriş (Supabase Auth), kengaytmadagi kabi. Farqi: PKCE
// işlatiladi, ya'ni brauzerdan qaytgan havolada token emas, bir martalik kod
// böladi va uni faqat şu ilova tokenga almaştira oladi.
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { API_BASE } from "./config";

const SESSION_KEY = "ovozchi.session";
/** Parol va SMS kod yozişga yetadi, lekin tugma abadiy aylanib qolmaydi. */
const BROWSER_WAIT_MS = 3 * 60 * 1000;

interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  email: string | null;
}

interface AuthConfig {
  authEnabled: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export type SignInResult =
  | { ok: true }
  | { ok: false; cancelled: boolean; error: string };

let configPromise: Promise<AuthConfig> | null = null;
let cached: Session | null | undefined;
let refreshing: Promise<Session | null> | null = null;

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function getConfig(): Promise<AuthConfig> {
  if (!configPromise) {
    configPromise = fetchWithTimeout(`${API_BASE}/api/auth/config`)
      .then((res) => {
        if (!res.ok) throw new Error("auth config");
        return res.json() as Promise<AuthConfig>;
      })
      .catch((err) => {
        configPromise = null;
        throw err;
      });
  }
  return configPromise;
}

async function readSession(): Promise<Session | null> {
  if (cached !== undefined) return cached;
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    cached = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    cached = null;
  }
  return cached;
}

async function saveSession(session: Session | null): Promise<void> {
  cached = session;
  try {
    if (session) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
    else await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {
    // Saqlanmasa ham ilova yopilguncha işlaydi.
  }
}

interface TokenReply {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
  user?: { email?: string };
}

function toSession(data: TokenReply, oldEmail: string | null = null): Session {
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    email: data.user?.email ?? oldEmail,
  };
}

async function refresh(session: Session): Promise<Session | null> {
  const config = await getConfig();
  const res = await fetchWithTimeout(
    `${config.supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
    {
      method: "POST",
      headers: { apikey: config.supabaseAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    }
  );
  if (!res.ok) {
    // Token bekor qilingan: hisobdan çiqamiz. Boşqa xatoda hisob qoladi.
    if ((res.status === 400 || res.status === 401) && cached === session) {
      await saveSession(null);
    }
    return null;
  }
  const next = toSession(await res.json(), session.email);
  // Şu orada foydalanuvçi çiqib ketgan bölsa, eski hisobni qaytarmaymiz.
  if (cached !== session) return null;
  await saveSession(next);
  return next;
}

export async function getAccessToken(): Promise<string | null> {
  const session = await readSession();
  if (!session) return null;
  if (session.expiresAt - Date.now() > 60_000) return session.accessToken;
  if (!refreshing) {
    refreshing = refresh(session)
      .catch(() => refresh(session))
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return (await refreshing)?.accessToken ?? null;
}

export async function getSessionEmail(): Promise<string | null> {
  return (await readSession())?.email ?? null;
}

export async function hasSession(): Promise<boolean> {
  return (await readSession()) !== null;
}

/**
 * Supabase'dagi "Redirect URLs" röyxatida `ovozchi://auth` bölişi kerak.
 *
 * iPhone'da kiriş oynasi (ASWebAuthenticationSession) qaytişni sxema böyiça özi
 * uşlaydi, şuning uçun bu manzil Expo Go içida ham işlaydi. Expo Go'ning
 * `exp://192.168…` manzili yaramaydi: Supabase IP manzilni (127.0.0.1 dan
 * taşqari) röyxatda bölsa ham rad etib, saytga yuboradi.
 */
export function getRedirectUrl(): string {
  if (Platform.OS === "ios") return "ovozchi://auth";
  return Linking.createURL("auth");
}

/** Android'dagi Expo Go'ga Google'dan qaytib bölmaydi (getRedirectUrl izohiga qarang). */
const signInUnsupported =
  Platform.OS === "android" && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Brauzer oynasini oçadi. Belgilangan vaqtda javob bölmasa, null qaytaradi. */
async function openBrowser(url: string, redirectTo: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      WebBrowser.openAuthSessionAsync(url, redirectTo),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          resolve(null);
          if (Platform.OS === "ios") WebBrowser.dismissAuthSession();
        }, BROWSER_WAIT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function base64Url(base64: string): string {
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function signInWithGoogle(): Promise<SignInResult> {
  const fail = (error: string, cancelled = false): SignInResult => ({
    ok: false,
    cancelled,
    error,
  });
  if (signInUnsupported) {
    return fail("Google bilan kiriş bu sinov ilovasida işlamaydi. Hozirça kirmasdan foydalaning.");
  }
  try {
    const config = await getConfig();
    if (!config.authEnabled) return fail("Kiriş hali yoqilmagan.");

    const verifier = Array.from(Crypto.getRandomBytes(48), (b) =>
      b.toString(16).padStart(2, "0")
    ).join("");
    const challenge = base64Url(
      await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      })
    );
    const redirectTo = getRedirectUrl();
    const url =
      `${config.supabaseUrl}/auth/v1/authorize?provider=google` +
      `&redirect_to=${encodeURIComponent(redirectTo)}` +
      `&code_challenge=${challenge}&code_challenge_method=s256`;

    const result = await openBrowser(url, redirectTo);
    if (!result) return fail("Kiriş çözilib ketdi. Qayta urinib köring.");
    if (result.type !== "success") return fail("Kiriş bekor qilindi.", true);

    const code = /[?&]code=([^&#]+)/.exec(result.url)?.[1];
    if (!code) return fail("Kiriş yakunlanmadi. Qayta urinib köring.");

    const res = await fetchWithTimeout(
      `${config.supabaseUrl}/auth/v1/token?grant_type=pkce`,
      {
        method: "POST",
        headers: { apikey: config.supabaseAnonKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          auth_code: decodeURIComponent(code),
          code_verifier: verifier,
        }),
      }
    );
    if (!res.ok) return fail("Kiriş yakunlanmadi. Qayta urinib köring.");
    await saveSession(toSession(await res.json()));
    return { ok: true };
  } catch {
    return fail("Serverga ulanib bölmadi. Internetni tekşiring.");
  }
}

export async function signOut(): Promise<void> {
  const session = await readSession();
  await saveSession(null);
  if (!session) return;
  try {
    const config = await getConfig();
    await fetchWithTimeout(
      `${config.supabaseUrl}/auth/v1/logout?scope=local`,
      {
        method: "POST",
        headers: {
          apikey: config.supabaseAnonKey,
          Authorization: `Bearer ${session.accessToken}`,
        },
      },
      5000
    );
  } catch {
    // Telefonda çiqildi, serverdagi token özi eskiradi.
  }
}
