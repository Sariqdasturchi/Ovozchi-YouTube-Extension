// Chrome stops a service worker when a response takes more than 30 seconds,
// so every request gives up before that and reports a proper error.
const MAX_WAIT_MS = 28000;

const DEFAULT_API_BASE = "https://ovozchi.uz";

async function getApiBase() {
  const { apiBase } = await chrome.storage.sync.get({
    apiBase: DEFAULT_API_BASE,
  });
  return String(apiBase || DEFAULT_API_BASE).replace(/\/$/, "");
}

// --- Anonymous install id (Bepul tarif limiti shu ID bo'yicha) ---

async function getInstallId() {
  const { installId } = await chrome.storage.local.get({ installId: "" });
  if (installId) return installId;
  const created = crypto.randomUUID();
  await chrome.storage.local.set({ installId: created });
  return created;
}

chrome.runtime.onInstalled.addListener(() => {
  getInstallId().catch(() => {});
  syncSites().catch(() => {});
});

// --- Other video sites: each one works after the viewer allows it in the popup ---

const OPTIONAL_SITES = chrome.runtime.getManifest().optional_host_permissions || [];

async function allowedSites() {
  const { origins = [] } = await chrome.permissions.getAll();
  return OPTIONAL_SITES.filter((site) => origins.includes(site));
}

let siteSync = Promise.resolve();

/** Runs our scripts on exactly the sites that are allowed now. */
function syncSites() {
  siteSync = siteSync.catch(() => {}).then(async () => {
    const matches = await allowedSites();
    const old = await chrome.scripting.getRegisteredContentScripts();
    if (old.length) await chrome.scripting.unregisterContentScripts();
    if (!matches.length) return;
    await chrome.scripting.registerContentScripts([
      {
        id: "sites-hook",
        matches,
        js: ["vtt-hook.js"],
        runAt: "document_start",
        world: "MAIN",
      },
      { id: "sites", matches, js: ["sites.js", "content.js"], runAt: "document_idle" },
    ]);
  });
  return siteSync;
}

// The popup may close while Chrome asks for permission, so the rest is here.
chrome.permissions.onAdded.addListener(async ({ origins = [] }) => {
  const added = OPTIONAL_SITES.filter((site) => origins.includes(site));
  if (!added.length) return;
  await syncSites();
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true, url: added });
  for (const tab of tabs) chrome.tabs.reload(tab.id);
});
chrome.permissions.onRemoved.addListener(() => {
  syncSites().catch(() => {});
});

// --- Google sign-in (Supabase Auth), needed for Premium ---

let authConfigPromise = null;

async function getAuthConfig() {
  if (!authConfigPromise) {
    authConfigPromise = (async () => {
      const apiBase = await getApiBase();
      const res = await fetch(`${apiBase}/api/auth/config`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error("auth config failed");
      return res.json();
    })().catch((err) => {
      authConfigPromise = null;
      throw err;
    });
  }
  return authConfigPromise;
}

async function saveSession(session) {
  await chrome.storage.local.set({ authSession: session });
}

async function readSession() {
  const { authSession } = await chrome.storage.local.get({ authSession: null });
  return authSession;
}

function sessionFromParams(params) {
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (!accessToken || !refreshToken) return null;
  const expiresIn = Number(params.get("expires_in")) || 3600;
  return {
    accessToken,
    refreshToken,
    expiresAt: Date.now() + expiresIn * 1000,
  };
}

async function refreshSession(session) {
  const config = await getAuthConfig();
  const res = await fetch(
    `${config.supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
    {
      method: "POST",
      headers: {
        apikey: config.supabaseAnonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
      signal: AbortSignal.timeout(10000),
    }
  );
  if (!res.ok) {
    // Refresh token revoked or expired: sign out locally.
    if (res.status === 400 || res.status === 401) await saveSession(null);
    return null;
  }
  const data = await res.json();
  const next = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    email: (data.user && data.user.email) || session.email || null,
  };
  await saveSession(next);
  return next;
}

let refreshPromise = null;

/**
 * Returns a valid access token, refreshing it when it is about to expire.
 * Throws when the person is signed in but the token cannot be renewed right
 * now: as a guest they would be told that their minutes are over.
 */
async function getAccessToken() {
  const session = await readSession();
  if (!session) return null;
  if (session.expiresAt - Date.now() > 60_000) return session.accessToken;
  if (!refreshPromise) {
    // One retry: without a token a Premium user would be treated as free.
    refreshPromise = refreshSession(session)
      .catch(() => refreshSession(session))
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  const next = await refreshPromise;
  if (next) return next.accessToken;
  if (session.expiresAt > Date.now()) return session.accessToken;
  if (await readSession()) throw new Error("session refresh failed");
  return null; // signed out
}

async function signInWithGoogle() {
  const config = await getAuthConfig();
  if (!config.authEnabled) {
    return { ok: false, error: "Kiriş hali yoqilmagan." };
  }
  const redirectTo = chrome.identity.getRedirectURL();
  const url =
    `${config.supabaseUrl}/auth/v1/authorize?provider=google` +
    `&redirect_to=${encodeURIComponent(redirectTo)}`;

  const resultUrl = await chrome.identity.launchWebAuthFlow({
    url,
    interactive: true,
  });
  const hash = new URL(resultUrl).hash.replace(/^#/, "");
  const session = sessionFromParams(new URLSearchParams(hash));
  if (!session) return { ok: false, error: "Kiriş yakunlanmadi." };

  // Read the email for display.
  try {
    const res = await fetch(`${config.supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${session.accessToken}`,
      },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) session.email = (await res.json()).email || null;
  } catch {}

  await saveSession(session);
  return { ok: true, email: session.email || null };
}

/**
 * "Premium" tugmasi: Google orqali kirilmagan bo'lsa avval kirish so'raladi,
 * keyin to'lov boti shu hisobga bog'langan havola bilan ochiladi.
 * Bot hali sozlanmagan bo'lsa, kengaytmaning to'lov sahifasi ochiladi.
 */
async function openPaymentBot(mode = "") {
  let session = await readSession();
  if (!session) {
    try {
      const res = await signInWithGoogle();
      if (!res.ok) return res;
    } catch {
      return { ok: false, error: "Kiriş bekor qilindi yoki xato." };
    }
    session = await readSession();
    if (!session) return { ok: false, error: "Kiriş yakunlanmadi." };
  }
  const link = await getJson(
    `/api/billing/bot-link${mode === "minutes" ? "?mode=minutes" : ""}`,
    10000
  );
  if (link && link.ok && link.data && link.data.url) {
    await chrome.tabs.create({ url: link.data.url });
    return { ok: true, via: "telegram" };
  }
  if (link && link.status === 501) {
    await chrome.tabs.create({ url: chrome.runtime.getURL("pay.html") });
    return { ok: true, via: "page" };
  }
  return { ok: false, error: (link && link.error) || "Tölov botini oçib bölmadi." };
}

async function signOut() {
  const session = await readSession();
  await saveSession(null);
  if (!session) return;
  try {
    const config = await getAuthConfig();
    await fetch(`${config.supabaseUrl}/auth/v1/logout`, {
      method: "POST",
      headers: {
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${session.accessToken}`,
      },
      signal: AbortSignal.timeout(5000),
    });
  } catch {}
}

/**
 * Headers that tell the server who is asking (for limits). With `strict` it
 * throws instead of asking as a guest when sign-in cannot be renewed.
 */
async function identityHeaders({ strict = false } = {}) {
  const headers = { "X-Ovozchi-Install": await getInstallId() };
  const token = await getAccessToken().catch((err) => {
    if (strict) throw err;
    return null;
  });
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/**
 * POSTs JSON to the Ovozchi API with a timeout and returns a uniform result:
 * { ok, status, data, code, error }
 */
async function postJson(path, payload, timeoutMs) {
  const apiBase = await getApiBase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${apiBase}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(await identityHeaders({ strict: true })),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let data = null;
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
  } catch (err) {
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

/** GETs JSON from the Ovozchi API with identity headers (same result shape as postJson). */
async function getJson(path, timeoutMs) {
  const apiBase = await getApiBase();
  try {
    const response = await fetch(`${apiBase}${path}`, {
      headers: await identityHeaders(),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    let data = null;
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
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      code: "NETWORK_ERROR",
      error: "Serverga ulanib bölmadi.",
    };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "OVOZCHI_REQUEST_DUB") {
    postJson(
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
      MAX_WAIT_MS
    ).then(sendResponse);
    return true;
  }

  if (message.type === "OVOZCHI_DUB_AUDIO") {
    postJson(
      "/api/dub-audio",
      {
        audioBase64: message.audioBase64,
        mimeType: message.mimeType,
        videoTitle: message.videoTitle,
        voice: message.voice,
      },
      MAX_WAIT_MS
    ).then(sendResponse);
    return true;
  }

  if (message.type === "OVOZCHI_ME") {
    (async () => {
      try {
        const apiBase = await getApiBase();
        const res = await fetch(`${apiBase}/api/me`, {
          headers: await identityHeaders(),
          signal: AbortSignal.timeout(8000),
        });
        const data = await res.json();
        const session = await readSession();
        sendResponse({
          ok: res.ok,
          data,
          localEmail: session ? session.email || null : null,
        });
      } catch {
        sendResponse({ ok: false });
      }
    })();
    return true;
  }

  if (message.type === "OVOZCHI_SIGN_IN") {
    signInWithGoogle()
      .then(sendResponse)
      .catch(() =>
        sendResponse({ ok: false, error: "Kiriş bekor qilindi yoki xato." })
      );
    return true;
  }

  if (message.type === "OVOZCHI_SIGN_OUT") {
    signOut().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === "OVOZCHI_PAY_OPTIONS") {
    getJson("/api/billing/checkout", 10000).then(sendResponse);
    return true;
  }

  if (message.type === "OVOZCHI_CHECKOUT") {
    postJson(
      "/api/billing/checkout",
      { productId: message.productId, provider: message.provider },
      15000
    ).then(sendResponse);
    return true;
  }

  if (message.type === "OVOZCHI_OPEN_BOT") {
    openPaymentBot(message.mode === "minutes" ? "minutes" : "").then(sendResponse);
    return true;
  }

  if (message.type === "OVOZCHI_MANUAL_CLAIM") {
    postJson(
      "/api/billing/manual/claim",
      { orderId: message.orderId, receipt: message.receipt || null },
      MAX_WAIT_MS
    ).then(sendResponse);
    return true;
  }

  if (message.type === "OVOZCHI_ORDER") {
    getJson(
      `/api/billing/order?id=${encodeURIComponent(String(message.orderId))}`,
      10000
    ).then(sendResponse);
    return true;
  }

  if (message.type === "OVOZCHI_HEALTH") {
    (async () => {
      try {
        const apiBase = await getApiBase();
        const res = await fetch(`${apiBase}/api/health`, {
          signal: AbortSignal.timeout(8000),
        });
        const data = await res.json();
        sendResponse({ ok: res.ok, data });
      } catch {
        sendResponse({ ok: false });
      }
    })();
    return true;
  }

  return false;
});
