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

  // Captions the player loaded, newest last. With subtitles always on they
  // arrive before content.js runs, and the player does not load them twice.
  const loaded = new Map(); // videoId -> { url, body }

  function videoIdOf(url) {
    try {
      const params = new URL(url, window.location.origin).searchParams;
      // "tlang" is YouTube's own machine translation: not usable for dubbing.
      return params.get("tlang") ? null : params.get("v");
    } catch {
      return null;
    }
  }

  function forward(url, body) {
    if (!body || !body.trim()) return;
    const videoId = videoIdOf(url);
    if (videoId) {
      loaded.delete(videoId);
      loaded.set(videoId, { url: String(url), body });
      if (loaded.size > 3) loaded.delete(loaded.keys().next().value);
    }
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
      const url = input && input.url ? input.url : String(input || "");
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

  /** Text of a finished request, whatever response type the player asked for. */
  function responseText(xhr) {
    if (xhr.responseType === "" || xhr.responseType === "text") {
      return xhr.responseText;
    }
    if (xhr.responseType === "json") return JSON.stringify(xhr.response);
    if (xhr.responseType === "arraybuffer") {
      return new TextDecoder().decode(xhr.response);
    }
    return "";
  }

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
            forward(url, responseText(this));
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

  // The viewer's own subtitle choice while ours is loaded:
  // undefined = nothing to restore, null = subtitles were off.
  let viewerTrack;

  /** Puts on-screen subtitles back the way the viewer had them. */
  function restoreCaptions() {
    if (viewerTrack === undefined) return;
    const track = viewerTrack;
    viewerTrack = undefined;
    try {
      const player = document.getElementById("movie_player");
      if (track) {
        player.setOption("captions", "track", track);
        return;
      }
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
      // A second request before the first is restored must not mistake our
      // track for the viewer's.
      if (viewerTrack === undefined) {
        viewerTrack = null;
        try {
          const current = player.getOption("captions", "track");
          if (current && current.languageCode) viewerTrack = current;
        } catch {
          // captions module is not loaded: subtitles are off
        }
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

      reply(true, { languageCode: track.languageCode });
    } catch (err) {
      reply(false, { reason: String(err && err.message ? err.message : err) });
    }
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== SOURCE_CONTENT) return;
    if (data.type === "LOAD_CAPTIONS") {
      const known = loaded.get(data.videoId);
      if (known) forward(known.url, known.body);
      else loadCaptionTrack(data.requestId);
    } else if (data.type === "RESTORE_CAPTIONS") {
      restoreCaptions();
    }
  });
})();
