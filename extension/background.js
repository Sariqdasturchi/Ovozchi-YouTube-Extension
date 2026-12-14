const DEFAULT_API_BASE = "https://ovozchi.uz";

async function getApiBase() {
  const { apiBase } = await chrome.storage.sync.get({
    apiBase: DEFAULT_API_BASE,
  });
  return String(apiBase || DEFAULT_API_BASE).replace(/\/$/, "");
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
      headers: { "Content-Type": "application/json" },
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
      error: aborted ? "Server javob bermadi." : "Serverga ulanib bo'lmadi.",
    };
  } finally {
    clearTimeout(timer);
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
      90000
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
      45000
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
