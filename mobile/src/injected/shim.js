// Ilova pleyeridagi YouTube sahifasida ishlaydi (kengaytmaning content.js va
// page-hook.js bilan bir joyda). Vazifalari:
//  1. kengaytma kutadigan chrome.runtime / chrome.storage ni ilovaga ulash;
//  2. sahifada faqat videoning o'zini qoldirish;
//  3. ilova tugmalari buyruqlarini bajarish (window.__ovozchiApp);
//  4. video vaqti, joriy gap va ovoz balandligini ilovaga yuborib turish.
(() => {
  if (window.__ovozchiApp || window.top !== window) return;

  const settings = Object.assign(
    { selectedVoice: "edge-male", duckingVolume: 0.15 },
    window.__OVOZCHI_SETTINGS__ || {}
  );
  // Asl ovoz: "off" | "low" | "high". Android'da balandlik foizda tushadi.
  const LEVELS = { off: 0, low: 0.15, high: 0.4 };
  let original = settings.original in LEVELS ? settings.original : "low";
  settings.duckingVolume = LEVELS[original];
  const wantedId = new URLSearchParams(location.search).get("v");
  const pending = new Map();
  const changeListeners = [];
  let seq = 0;

  function post(data) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
    }
  }

  // YouTube ba'zan "robot emasligingizni tasdiqlang" yoki rozilik sahifasini
  // ochadi. Uni bekitmaymiz: ilova sahifani ko'rsatadi, odam o'zi tasdiqlaydi.
  if (!/^(m|www)\.youtube\.com$/.test(location.hostname)) {
    post({ kind: "gate" });
    return;
  }

  // Telefon ovozsiz rejimda bo'lsa ham video va dublyaj eshitilsin.
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";
  } catch {}

  // --- chrome.* o'rniga ---

  const withDefaults = (defaults, source) => {
    const out = Object.assign({}, defaults);
    for (const key of Object.keys(defaults || {})) {
      if (key in source) out[key] = source[key];
    }
    return out;
  };

  window.__ovozchiChrome = {
    runtime: {
      id: "ovozchi-app",
      lastError: undefined,
      sendMessage(message, callback) {
        const id = ++seq;
        if (callback) pending.set(id, callback);
        post({ kind: "bg", id, message });
      },
      onMessage: { addListener() {} },
      getURL: (path) => path,
    },
    storage: {
      sync: {
        get: async (defaults) => withDefaults(defaults, settings),
        set: async () => {},
      },
      local: {
        get: async (defaults) => Object.assign({}, defaults),
        set: async () => {},
      },
      onChanged: { addListener: (fn) => changeListeners.push(fn) },
    },
  };

  // --- Subtitr yo'qolmasin ---
  // Mobil YouTube subtitrni o'zi, ko'pincha content.js ishga tushishidan oldin
  // yuklaydi va o'sha trekni qayta so'ramaydi. Shuning uchun kelgan subtitr
  // saqlanadi va content.js so'raganda unga qayta beriladi.

  const captionsByVideo = new Map(); // videoId -> TIMEDTEXT xabari
  let captionUrl = ""; // pleyerning o'zi so'ragan, imzolangan oxirgi havola
  let captionTimers = [];

  function captionInfo(url) {
    try {
      const parsed = new URL(url, location.origin);
      if (!parsed.pathname.includes("/api/timedtext")) return null;
      // "tlang" YouTube'ning mashina tarjimasi: u kerak emas.
      if (parsed.searchParams.get("tlang")) return null;
      return { id: parsed.searchParams.get("v"), url: parsed };
    } catch {
      return null;
    }
  }

  // Hook kechiksa ham pleyer so'ragan havola brauzer jurnalida qoladi.
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const info = captionInfo(entry.name);
        if (info && info.id === wantedId) captionUrl = info.url.href;
      }
    }).observe({ type: "resource", buffered: true });
  } catch {}

  function stopCaptionTimers() {
    captionTimers.forEach(clearTimeout);
    captionTimers = [];
  }

  function refetchCaptions() {
    const info = captionUrl && captionInfo(captionUrl);
    if (!info) return;
    // Javobni page-hook.js ushlaydi va odatdagidek TIMEDTEXT qilib yuboradi.
    const url = location.origin + info.url.pathname + info.url.search;
    window.fetch(url, { credentials: "include" }).catch(() => {});
  }

  function reselectCaptions() {
    const player = getPlayer();
    try {
      const track = player.getOption("captions", "track");
      if (!track || !track.languageCode) return;
      player.setOption("captions", "track", {});
      player.setOption("captions", "track", track);
    } catch {}
  }

  // Sekin internetda YouTube'ning subtitr moduli 10 soniyadan uzoq yuklanadi.
  // Pleyer subtitrni so'ramaguncha 45 soniya, so'ragandan keyin yana 12 soniya
  // kutamiz. Subtitri umuman yo'q videoda page-hook.js darhol xabar beradi.
  window.__ovozchiCaptionDeadline = (done) => {
    const began = Date.now();
    let askedAt = 0;
    const timer = setInterval(() => {
      const now = Date.now();
      if (captionUrl && !askedAt) askedAt = now;
      if (now - began < 45000 && !(askedAt && now - askedAt > 12000)) return;
      clearInterval(timer);
      done();
    }, 500);
    return timer; // content.js uni clearTimeout bilan to'xtatadi: raqamlar umumiy
  };

  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data) return;
    const data = event.data;
    if (data.source === "ovozchi-hook" && data.type === "TIMEDTEXT" && !data.replayed) {
      const info = captionInfo(data.url);
      if (!info || !info.id) return;
      captionsByVideo.set(info.id, data);
      stopCaptionTimers();
    } else if (data.source === "ovozchi-content" && data.type === "LOAD_CAPTIONS") {
      stopCaptionTimers();
      const saved = captionsByVideo.get(wantedId);
      if (saved) {
        window.postMessage(Object.assign({}, saved, { replayed: true }), location.origin);
        return;
      }
      captionTimers = [
        setTimeout(refetchCaptions, 1500),
        setTimeout(reselectCaptions, 3500),
        setTimeout(refetchCaptions, 7000),
        ...[13000, 21000, 29000, 37000].flatMap((at) => [
          setTimeout(reselectCaptions, at),
          setTimeout(refetchCaptions, at + 3000),
        ]),
      ];
    } else if (data.source === "ovozchi-content" && data.type === "RESTORE_CAPTIONS") {
      stopCaptionTimers();
    }
  });

  // --- Faqat video ko'rinadi ---

  const CSS = `
    html, body { background: #000 !important; overflow: hidden !important; }
    body { visibility: hidden !important; }
    body *:not(#player-container-id):not(#player-container-id *) { visibility: hidden !important; }
    #player-container-id {
      visibility: visible !important; position: fixed !important; top: 0 !important; left: 0 !important;
      width: 100vw !important; height: 100vh !important; max-width: none !important;
      margin: 0 !important; padding: 0 !important; transform: none !important;
      z-index: 2147483000 !important; background: #000 !important;
    }
    #player-container-id #player, #player-container-id #movie_player {
      position: absolute !important; top: 0 !important; left: 0 !important; width: 100% !important;
      height: 100% !important; padding: 0 !important; margin: 0 !important; border-radius: 0 !important;
    }
    #player-container-id video { object-fit: contain !important; }
    #player-cinematics-container, #player-thumbnail-overlay, #player-endscreen-container,
    #ovozchi-floating-root, .ytp-ce-element, .ytp-pause-overlay, .ytp-unmute,
    .ytp-caption-window-container, .ytp-paid-content-overlay, .ytp-watermark { display: none !important; }
    html:not(.ovz-ad) #player-control-container { display: none !important; }
  `;
  function addStyle() {
    if (document.getElementById("ovz-style") || !document.documentElement) return;
    const style = document.createElement("style");
    style.id = "ovz-style";
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }
  addStyle();

  // --- Dublyaj audiosi: qaysi gap aytilayotganini bilish uchun ---

  let segments = []; // { start, end, uz, own, src }
  let line = null; // ekrandagi gap
  let speaking = null; // { audio, seg, peaks }
  const LEVELS_PER_SEC = 12;

  function addSegments(list) {
    for (const s of list) {
      const src = s.audioDataUrl || s.audioUrl || "";
      segments.push({ start: s.start, end: s.end, uz: s.textUz || "", own: s.textOriginal || "", src });
    }
    // Uzoq videoda xotira to'lib ketmasin.
    if (segments.length > 80) segments = segments.slice(-80);
  }

  let decoder = null;
  async function readPeaks(src) {
    const comma = src.indexOf(",");
    if (!src.startsWith("data:") || comma < 0) return null;
    const raw = atob(src.slice(comma + 1));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!decoder) decoder = new Offline(1, 1, 24000);
    const buffer = await new Promise((ok, no) => {
      const p = decoder.decodeAudioData(bytes.buffer, ok, no);
      if (p && p.catch) p.catch(no);
    });
    const data = buffer.getChannelData(0);
    const step = Math.floor(buffer.sampleRate / LEVELS_PER_SEC);
    const peaks = [];
    for (let at = 0; at < data.length; at += step) {
      let sum = 0;
      let n = 0;
      for (let i = at; i < Math.min(data.length, at + step); i += 8, n++) sum += data[i] * data[i];
      peaks.push(Math.sqrt(sum / Math.max(1, n)));
    }
    const top = Math.max(0.01, ...peaks);
    return peaks.map((p) => p / top);
  }

  // iPhone sahifaga ovoz balandligini o'zgartirtirmaydi (qiymat bir zumda
  // ortiga qaytadi), faqat o'chirish mumkin. Shuni bir marta aniqlab olamiz.
  let volumeLocked = false;
  {
    const probe = document.createElement("video");
    probe.volume = 0.5;
    setTimeout(() => (volumeLocked = probe.volume !== 0.5), 300);
  }

  const NativeAudio = window.Audio;
  function TrackedAudio(src) {
    const audio = src === undefined ? new NativeAudio() : new NativeAudio(src);
    if (volumeLocked) {
      // content.js asl video o'chirilganda dublyajni ham 0 qiladi: bu yerda kerak emas.
      Object.defineProperty(audio, "volume", { get: () => 1, set() {} });
    }
    if (src) {
      audio.addEventListener("playing", () => {
        lastSpoke = Date.now();
        applyMute();
        const seg = segments.find((s) => s.src === src);
        if (!seg || (speaking && speaking.audio === audio)) return;
        const current = { audio, seg, peaks: null };
        speaking = current;
        readPeaks(src).then((peaks) => (current.peaks = peaks), () => {});
      });
    }
    return audio;
  }
  TrackedAudio.prototype = NativeAudio.prototype;
  window.Audio = TrackedAudio;

  /** Nechta so'z aytib bo'lingan: so'z uzunligiga qarab taqsimlanadi. */
  function spokenWords(text, share) {
    const words = text.split(/\s+/).filter(Boolean);
    const total = words.reduce((n, w) => n + w.length + 1, 0);
    let passed = 0;
    let count = 0;
    for (const word of words) {
      if (passed / total > share) break;
      passed += word.length + 1;
      count += 1;
    }
    return count;
  }

  // --- Pleyer ---

  const getPlayer = () => document.getElementById("movie_player");
  const getVideo = () =>
    document.querySelector("video.html5-main-video") || document.querySelector("#movie_player video");
  const isAd = () => Boolean(getPlayer() && getPlayer().classList.contains("ad-showing"));

  function dubButton() {
    const host = document.getElementById("ovozchi-floating-root");
    return host && host.shadowRoot ? host.shadowRoot.querySelector("button") : null;
  }

  function call(name, ...args) {
    const player = getPlayer();
    try {
      if (player && typeof player[name] === "function") return player[name](...args);
    } catch {}
    return undefined;
  }

  let lastSpoke = 0;
  let mutedByUs = false;

  /** iPhone uchun: dublyaj paytida asl ovozni o'chirish yoki qaytarish. */
  function applyMute() {
    if (!volumeLocked) return;
    const video = getVideo();
    if (!video) return;
    const button = dubButton();
    const dubbing = Boolean(button && button.dataset.mode === "active") && !isAd();
    const quiet =
      dubbing && (original === "off" || (original === "low" && Date.now() - lastSpoke < 500));
    if (quiet) {
      mutedByUs = true;
      if (!video.muted) video.muted = true;
    } else if (mutedByUs) {
      mutedByUs = false;
      call("unMute");
      video.muted = false;
    }
  }

  // Xato bo'lsa sababini bilish uchun: skript qachon ishga tushgan, subtitr kelganmi.
  const bootState = document.readyState;
  function diagnose() {
    const response = call("getPlayerResponse") || {};
    const captions = response.captions && response.captions.playerCaptionsTracklistRenderer;
    const tracks = (captions && captions.captionTracks) || [];
    const saved = captionsByVideo.get(wantedId);
    const chromeVersion = /Chrome\/([\d.]+)/.exec(navigator.userAgent);
    return [
      `boot=${bootState}`,
      `ready=${document.readyState}`,
      `content=${window.__ovozchiContentStarted ? 1 : 0}`,
      `tracks=${tracks.length}`,
      `url=${captionUrl ? 1 : 0}`,
      `caps=${saved ? saved.body.length : 0}`,
      `status=${(response.playabilityStatus && response.playabilityStatus.status) || ""}`,
      `chrome=${chromeVersion ? chromeVersion[1] : ""}`,
    ].join(";");
  }

  let wantDub = Boolean(window.__OVOZCHI_DUB__);
  let wantPlay = true;
  let ended = false;
  let startedAt = 0;

  function play() {
    wantPlay = true;
    const video = getVideo();
    if (ended) {
      ended = false;
      call("seekTo", 0, true);
    }
    if (!mutedByUs) call("unMute");
    if (video && video.readyState >= 2) video.play().catch(() => {});
    else call("playVideo");
  }

  function pause() {
    wantPlay = false;
    call("pauseVideo");
    const video = getVideo();
    if (video && !video.paused) video.pause();
  }

  window.__ovozchiApp = {
    reply(id, response) {
      const callback = pending.get(id);
      pending.delete(id);
      const list = response && response.data && response.data.segments;
      if (Array.isArray(list)) addSegments(list);
      if (callback) callback(response);
    },
    setVoice(voice) {
      const oldValue = settings.selectedVoice;
      if (oldValue === voice) return;
      settings.selectedVoice = voice;
      for (const fn of changeListeners) {
        try {
          fn({ selectedVoice: { oldValue, newValue: voice } }, "sync");
        } catch {}
      }
    },
    setOriginal(level) {
      if (!(level in LEVELS)) return;
      original = level;
      const oldValue = settings.duckingVolume;
      settings.duckingVolume = LEVELS[level];
      for (const fn of changeListeners) {
        try {
          fn({ duckingVolume: { oldValue, newValue: LEVELS[level] } }, "sync");
        } catch {}
      }
      applyMute();
    },
    play,
    pause,
    seek(time) {
      ended = false;
      const video = getVideo();
      if (!video || isAd()) return;
      if (call("seekTo", time, true) === undefined && Math.abs(video.currentTime - time) > 1) {
        video.currentTime = time;
      }
    },
    setDub(on) {
      wantDub = on;
      const button = dubButton();
      const mode = button ? button.dataset.mode : "idle";
      const running = mode === "active" || mode === "loading";
      if (button && on !== running) {
        button.dataset.action = ""; // xato tugmasidagi eski amal emas, yangi urinish
        button.click();
      }
    },
  };

  // --- Holatni ilovaga yuborish ---

  let last = "";
  let lastTime = -1;
  let brokenSince = 0;
  let lastTry = 0;

  function checkProblem() {
    const response = call("getPlayerResponse");
    const status = response && response.playabilityStatus && response.playabilityStatus.status;
    if (status && status !== "OK") return status;
    const player = getPlayer();
    return player && player.classList.contains("ytp-error") ? "ERROR" : "";
  }

  function tick() {
    addStyle();
    const video = getVideo();
    const ad = isAd();
    document.documentElement.classList.toggle("ovz-ad", ad);
    if (!video) return;

    const time = ad ? null : video.currentTime;
    const duration = ad || !Number.isFinite(video.duration) ? 0 : video.duration;

    // Mobil YouTube videoni ba'zan ovozsiz yoki to'xtagan holda ochadi.
    if (wantPlay && !startedAt) {
      call("unMute");
      if (video.muted) video.muted = false;
      // Sahifaning o'zi boshlay olmasligi mumkin (masalan, quvvat tejash
      // rejimida), ilovadan kelgan buyruq esa o'tadi. Tez-tez chaqirilsa, har
      // buyruq oldingisini bekor qiladi, shuning uchun oraliq bor.
      if (video.paused && Date.now() - lastTry > 1500) {
        lastTry = Date.now();
        post({ kind: "needplay" });
      }
      if (!video.paused && video.readyState >= 2) startedAt = Date.now();
    }

    // Oxirida to'xtaymiz: YouTube o'zi keyingi videoga o'tib ketmasin.
    if (!ad && duration > 5 && duration - video.currentTime < 0.5 && !ended) {
      ended = true;
      pause();
    }

    // O'ynab turgan video birdan bo'shab qolsa, ilova uni o'sha joydan qayta ochadi.
    if (startedAt && !ad && !ended && !duration && video.readyState === 0) {
      if (!brokenSince) brokenSince = Date.now();
      else if (Date.now() - brokenSince > 6000) {
        brokenSince = Date.now();
        post({ kind: "broken" });
      }
    } else {
      brokenSince = 0;
    }

    const button = dubButton();
    if (wantDub && button && startedAt && button.dataset.mode === "idle" && !ended) {
      wantDub = false; // avtomatik boshlash faqat bir marta
      button.click();
    }
    const mode = button ? button.dataset.mode : "idle";

    let level = 0;
    let spoken = 0;
    if (speaking) {
      const { audio, seg, peaks } = speaking;
      const active = !audio.paused && !audio.ended && mode !== "idle";
      if (active) {
        lastSpoke = Date.now();
        line = seg;
        const at = audio.currentTime;
        level = peaks
          ? peaks[Math.min(peaks.length - 1, Math.floor(at * LEVELS_PER_SEC))] || 0
          : 0.45 + 0.35 * Math.sin(at * 9);
      }
      if (line === seg) {
        const length = Number.isFinite(audio.duration) && audio.duration ? audio.duration : 0;
        spoken = audio.ended || !length ? 999 : spokenWords(seg.uz, audio.currentTime / length);
      }
      if (audio.ended || (!audio.src && audio.paused)) spoken = 999;
    }
    if (time !== null && (mode !== "active" || !speaking)) {
      // Asl ovozda yoki o'tkazib yuborilgandan keyin gap vaqt bo'yicha topiladi.
      line = segments.find((s) => time >= s.start - 0.2 && time < s.end + 1) || null;
      if (mode !== "active") spoken = 999;
    } else if (time !== null && line && (time < line.start - 2 || time > line.end + 6)) {
      line = null;
    }

    applyMute();

    const state = {
      kind: "state",
      mode,
      label: button ? button.querySelector("span").textContent : "",
      ad,
      ended,
      paused: video.paused && !ended,
      started: Boolean(startedAt),
      line: line ? { uz: line.uz, own: line.own } : null,
      spoken,
      level: Math.round(level * 10) / 10,
      problem: checkProblem(),
    };
    if (state.mode === "error" || state.problem) state.diag = diagnose();
    const key = JSON.stringify(state);
    if (key !== last) {
      last = key;
      post(state);
    }
    if (time !== null && duration > 0 && Math.abs(time - lastTime) >= 0.5) {
      lastTime = time;
      post({ kind: "time", time, duration });
    }
  }
  setInterval(tick, 90);

  // --- Boshqa videoga o'tib ketish ---

  function checkNavigation() {
    const id = new URLSearchParams(location.search).get("v");
    if (id === wantedId && location.pathname === "/watch") return;
    post({ kind: "left", videoId: id });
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
})();
