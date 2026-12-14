// Runs in the YouTube page's own JavaScript world (manifest "world": "MAIN").
// YouTube now signs caption requests with a token (pot) that only the player
// can produce, so instead of fetching captions ourselves we:
//  1. listen to the caption (timedtext) responses the player itself loads, and
//  2. on request, ask the player to load a caption track.
// The caption text is forwarded to content.js with window.postMessage.
(() => {
  if (window.__ovozchiHookInstalled) return;
  window.__ovozchiHookInstalled = true;

  const SOURCE_HOOK = "ovozchi-hook";
  const SOURCE_CONTENT = "ovozchi-content";

  function isTimedTextUrl(url) {
    return typeof url === "string" && url.includes("/api/timedtext");
  }

  function forward(url, body) {
    if (!body || !body.trim()) return;
    window.postMessage(
      { source: SOURCE_HOOK, type: "TIMEDTEXT", url: String(url), body },
      window.location.origin
    );
  }

  // --- fetch hook ---
  const originalFetch = window.fetch;
  window.fetch = function (...args) {
    const promise = originalFetch.apply(this, args);
    try {
      const input = args[0];
      const url = typeof input === "string" ? input : input && input.url;
      if (isTimedTextUrl(url)) {
        promise
          .then((res) => res.clone().text())
          .then((text) => forward(url, text))
          .catch(() => {});
      }
    } catch {
      // never break the page
    }
    return promise;
  };

  // --- XHR hook ---
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__ovozchiUrl = url;
    return originalOpen.call(this, method, url, ...rest);
  };
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    try {
      const url = String(this.__ovozchiUrl || "");
      if (isTimedTextUrl(url)) {
        this.addEventListener("load", () => {
          try {
            const text =
              this.responseType === "" || this.responseType === "text"
                ? this.responseText
                : typeof this.response === "string"
                  ? this.response
                  : "";
            forward(url, text);
          } catch {
            // ignore
          }
        });
      }
    } catch {
      // never break the page
    }
    return originalSend.apply(this, args);
  };

  let captionsWereOn = true;

  /** Turns on-screen subtitles off again if we were the ones who enabled them. */
  function restoreCaptions() {
    if (captionsWereOn) return;
    captionsWereOn = true;
    try {
      const player = document.getElementById("movie_player");
      player.setOption("captions", "track", {});
      player.unloadModule("captions");
    } catch {
      // ignore
    }
  }

  function pickTrack(tracks) {
    return (
      tracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ||
      tracks.find((t) => (t.languageCode || "").startsWith("en")) ||
      tracks.find((t) => (t.languageCode || "").startsWith("ru")) ||
      tracks[0]
    );
  }

  /**
   * Asks the player to load a caption track, which makes it request the
   * (signed) timedtext URL that our hooks capture. If captions were off,
   * content.js sends RESTORE_CAPTIONS once it has the text.
   */
  function loadCaptionTrack(requestId) {
    const reply = (ok, extra = {}) =>
      window.postMessage(
        { source: SOURCE_HOOK, type: "CAPTIONS_REQUESTED", requestId, ok, ...extra },
        window.location.origin
      );

    try {
      const player = document.getElementById("movie_player");
      if (!player || typeof player.getPlayerResponse !== "function") {
        reply(false, { reason: "no-player" });
        return;
      }

      const response = player.getPlayerResponse() || {};
      const tracks =
        response.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      if (!tracks.length) {
        reply(false, { reason: "no-tracks" });
        return;
      }

      const track = pickTrack(tracks);
      let wasOn = false;
      try {
        const current = player.getOption("captions", "track");
        wasOn = Boolean(current && current.languageCode);
      } catch {
        wasOn = false;
      }

      try {
        player.loadModule("captions");
      } catch {
        // already loaded
      }
      player.setOption("captions", "track", {
        languageCode: track.languageCode,
        ...(track.kind ? { kind: track.kind } : {}),
      });

      captionsWereOn = wasOn;
      reply(true, { languageCode: track.languageCode, wasOn });
    } catch (err) {
      reply(false, { reason: String(err && err.message ? err.message : err) });
    }
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== SOURCE_CONTENT) return;
    if (data.type === "LOAD_CAPTIONS") {
      loadCaptionTrack(data.requestId);
    } else if (data.type === "RESTORE_CAPTIONS") {
      restoreCaptions();
    }
  });
})();
