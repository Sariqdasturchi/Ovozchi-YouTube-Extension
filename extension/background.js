const DEFAULT_API_BASE = "http://localhost:3000";

async function getApiBase() {
  const { apiBase } = await chrome.storage.sync.get({
    apiBase: DEFAULT_API_BASE,
  });
  return apiBase.replace(/\/$/, "");
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "OVOZCHI_REQUEST_DUB") {
    (async () => {
      try {
        const apiBase = await getApiBase();
        const response = await fetch(`${apiBase}/api/dub`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoId: message.videoId,
            videoTitle: message.videoTitle,
            currentTime: message.currentTime,
            playbackRate: message.playbackRate,
            maxSegments: message.maxSegments,
            captions: message.captions,
            voice: message.voice,
          }),
        });

        const data = await response.json();
        sendResponse({ ok: response.ok, data });
      } catch (err) {
        sendResponse({
          ok: false,
          error:
            err instanceof Error ? err.message : "Serverga ulanib bo'lmadi",
        });
      }
    })();

    return true;
  }

  if (message.type === "OVOZCHI_DUB_AUDIO") {
    (async () => {
      try {
        const apiBase = await getApiBase();
        const response = await fetch(`${apiBase}/api/dub-audio`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: message.audioBase64,
            mimeType: message.mimeType,
            videoTitle: message.videoTitle,
            voice: message.voice,
          }),
        });

        const data = await response.json();
        sendResponse({ ok: response.ok, data });
      } catch (err) {
        sendResponse({
          ok: false,
          error:
            err instanceof Error ? err.message : "Audio tahlilida xatolik",
        });
      }
    })();

    return true;
  }

  if (message.type === "OVOZCHI_HEALTH") {
    (async () => {
      try {
        const apiBase = await getApiBase();
        const res = await fetch(`${apiBase}/api/health`);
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
