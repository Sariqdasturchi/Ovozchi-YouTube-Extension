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

  // Mobil YouTube pleyeri barmoq bosishlarini o'zi tutib oladi va "click"
  // hodisasi Ovozchi tugmasigacha yetmaydi. Shuning uchun tugmaga tekkan
  // bosishni eng birinchi bo'lib ushlab, tugmani o'zimiz bosamiz.
  const ROOT_ID = "ovozchi-floating-root";
  function findButton() {
    const host = document.getElementById(ROOT_ID);
    const root = host && (host.shadowRoot || host);
    return root ? root.querySelector("button") : null;
  }
  // Tugma ustida pleyerning shaffof qatlami bo'lsa ham ishlashi uchun
  // bosilgan nuqta tugma chegarasida ekanini tekshiramiz.
  function buttonAt(event) {
    const button = findButton();
    if (!button) return null;
    const touch =
      (event.changedTouches && event.changedTouches[0]) ||
      (event.touches && event.touches[0]) ||
      event;
    if (typeof touch.clientX !== "number") return null;
    const r = button.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const inside =
      touch.clientX >= r.left - 6 &&
      touch.clientX <= r.right + 6 &&
      touch.clientY >= r.top - 6 &&
      touch.clientY <= r.bottom + 6;
    return inside ? button : null;
  }
  function onTouch(event) {
    const button = buttonAt(event);
    if (!button) return;
    event.stopImmediatePropagation();
    if (event.cancelable) event.preventDefault();
    if (event.type === "touchend") {
      lastSyntheticTap = Date.now();
      button.click();
    }
  }
  let lastSyntheticTap = 0;
  // Brauzer baribir o'zining "click"ini yuborsa, tugma ikki marta bosilmasin.
  window.addEventListener(
    "click",
    (event) => {
      if (!event.isTrusted || Date.now() - lastSyntheticTap > 700) return;
      if (!buttonAt(event)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
    },
    true
  );
  for (const type of ["touchstart", "touchmove", "touchend"]) {
    window.addEventListener(type, onTouch, { capture: true, passive: false });
  }
  for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup"]) {
    window.addEventListener(
      type,
      (event) => {
        if (buttonAt(event)) event.stopImmediatePropagation();
      },
      true
    );
  }
  setInterval(checkNavigation, 1000);
  post({ kind: "nav", videoId: lastVideo });
})();
