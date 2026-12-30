// Runs in the page's own JavaScript world on the sites the viewer turned on
// (see sites.js). Players that draw subtitles themselves load them as WebVTT
// files; a copy of each file is kept and handed to sites.js when it asks.
(() => {
  if (window.__ovozchiVttHook) return;
  window.__ovozchiVttHook = true;

  const MAX_FILES = 12;
  const MAX_CHARS = 2_000_000;
  const files = new Map(); // url -> text

  const mayBeCaptions = (url) =>
    /vtt|subtitle|caption|text_?track|transcript/i.test(url);

  function keep(url, text) {
    if (!/^\uFEFF?WEBVTT/.test(text) || text.length > MAX_CHARS) return;
    files.delete(url);
    files.set(url, text);
    if (files.size > MAX_FILES) files.delete(files.keys().next().value);
  }

  const originalFetch = window.fetch;
  window.fetch = function (...args) {
    const promise = originalFetch.apply(this, args);
    try {
      const url = String(args[0]?.url || args[0] || "");
      if (mayBeCaptions(url)) {
        promise
          .then((res) => res.clone().text())
          .then((text) => keep(url, text))
          .catch(() => {});
      }
    } catch {
      // never break the page
    }
    return promise;
  };

  const urls = new WeakMap();
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    urls.set(this, String(url));
    return originalOpen.call(this, method, url, ...rest);
  };
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    const url = urls.get(this) || "";
    if (mayBeCaptions(url)) {
      this.addEventListener("load", () => {
        try {
          if (this.responseType === "" || this.responseType === "text") {
            keep(url, this.responseText);
          } else if (this.responseType === "arraybuffer") {
            keep(url, new TextDecoder().decode(this.response));
          }
        } catch {
          // ignore
        }
      });
    }
    return originalSend.apply(this, args);
  };

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.data?.source !== "ovozchi-content") return;
    if (event.data.type !== "LIST_VTT") return;
    window.postMessage(
      { source: "ovozchi-hook", type: "VTT_FILES", files: [...files.values()] },
      window.location.origin
    );
  });
})();
