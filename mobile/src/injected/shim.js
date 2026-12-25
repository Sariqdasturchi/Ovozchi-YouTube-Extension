// Ilova ichidagi YouTube sahifasida ishlaydi (kengaytmaning content.js va
// page-hook.js bilan bir joyda). Kengaytma kutadigan `chrome.runtime` va
// `chrome.storage` ni ilovaga ulab beradi: so'rovlar React Native tomoniga
// yuboriladi, u serverga murojaat qilib javobni qaytaradi.
(() => {
  if (window.__ovozchiApp) return;

  const settings = Object.assign(
    { selectedVoice: "edge-male", duckingVolume: 0.15 },
    window.__OVOZCHI_SETTINGS__ || {}
  );
  const local = Object.assign({}, window.__OVOZCHI_LOCAL__ || {});
  const pending = new Map();
  const changeListeners = [];
  let seq = 0;

  function post(data) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
    }
  }

  function withDefaults(defaults, source) {
    const out = Object.assign({}, defaults);
    for (const key of Object.keys(defaults || {})) {
      if (key in source) out[key] = source[key];
    }
    return out;
  }

  const runtime = {
    id: "ovozchi-app",
    lastError: undefined,
    sendMessage(message, callback) {
      const id = ++seq;
      if (callback) pending.set(id, callback);
      post({ kind: "bg", id, message });
    },
    onMessage: { addListener() {} },
    getURL: (path) => path,
  };

  const storage = {
    sync: {
      get: async (defaults) => withDefaults(defaults, settings),
      set: async () => {},
    },
    local: {
      get: async (defaults) => withDefaults(defaults, local),
      set: async (values) => {
        Object.assign(local, values);
        post({ kind: "local", values });
      },
    },
    onChanged: {
      addListener(fn) {
        changeListeners.push(fn);
      },
    },
  };

  window.__ovozchiChrome = { runtime, storage };

  window.__ovozchiApp = {
    reply(id, response) {
      const callback = pending.get(id);
      pending.delete(id);
      if (callback) callback(response);
    },
    setSettings(next) {
      const changes = {};
      for (const key of Object.keys(next)) {
        changes[key] = { oldValue: settings[key], newValue: next[key] };
      }
      Object.assign(settings, next);
      for (const fn of changeListeners) {
        try {
          fn(changes, "sync");
        } catch {}
      }
    },
  };

  // Mobil YouTube (m.youtube.com) "yt-navigate-finish" hodisasini
  // yubormaydi. Video almashganini o'zimiz sezib, shu hodisani chiqaramiz.
  const videoId = () => new URLSearchParams(location.search).get("v");
  let lastVideo = videoId();
  function checkNavigation() {
    const current = videoId();
    if (current === lastVideo) return;
    lastVideo = current;
    window.dispatchEvent(new Event("yt-navigate-finish"));
    post({ kind: "nav", videoId: current });
  }
  for (const method of ["pushState", "replaceState"]) {
    const original = history[method];
    history[method] = function (...args) {
      const result = original.apply(this, args);
      setTimeout(checkNavigation, 0);
      return result;
    };
  }
  window.addEventListener("popstate", checkNavigation);
  setInterval(checkNavigation, 1000);
  post({ kind: "nav", videoId: lastVideo });
})();
