(() => {
  const CONTAINER_ID = "ovozchi-floating-root";
  // Set by sites.js on the other video sites; null on YouTube.
  const site = globalThis.__ovozchiSite || null;

  // Silence-based VAD chunking boundaries (fallback mode only)
  const MIN_CHUNK_MS = 3500;
  const MAX_CHUNK_MS = 9500;
  const SILENCE_HOLD_MS = 350;
  const SILENCE_RMS_THRESHOLD = 0.022;

  // Lookahead pre-fetch threshold (seconds before buffered timeline runs out)
  const LOOKAHEAD_SECONDS = 20;
  // Waiting between attempts after a failed lookahead never grows past this:
  // it must stay below the lookahead, or speech is lost after a short outage.
  const LOOKAHEAD_MAX_DELAY_MS = 8000;
  // Pauses before a failed start is tried again, and when to stop trying.
  const START_RETRY_MS = [1500, 3500];
  const START_GIVE_UP_MS = 40000;
  // How long the video may wait when it reaches speech that is not dubbed yet.
  const UNDERRUN_MAX_MS = 8000;
  const UNDERRUN_PAUSE_EVERY_MS = 30000;
  // Dubbed speech is never played faster than this.
  const MAX_SPEECH_RATE = 2.5;
  const INITIAL_BATCH_SEGMENTS = 2;
  const LOOKAHEAD_BATCH_SEGMENTS = 5;

  let isActive = false;
  let isLoading = false;
  let activeMode = null; // "timelock" | "live-audio" | null
  let duckingVolume = 0.15;
  let selectedVoice = "edge-male";

  // Time-Lock timeline state (0ms sync engine)
  let dubTimeline = [];
  let playedSegmentIds = new Set();
  let preloadedAudios = new Map();
  let currentSegmentId = null;
  let currentFitRatio = 1.0;
  let fetchedUpToTime = 0;
  let lastSyncTime = 0;
  let hasMoreSegments = true;
  let isFetchingAhead = false;
  let lookaheadFailures = 0;
  let nextLookaheadAt = 0;
  let cachedBrowserCaptions = [];
  let unduckTimer = null;
  let errorResetTimer = null;
  let syncInterval = null;

  // Playback state
  let dubAudio = null;
  let liveAudioQueue = [];
  let isPlayingLiveQueue = false;

  // Web Audio API split graph (100% clean stream to Gemini, 15% ducked to user)
  let captureDest = null;
  let analyser = null;
  // A <video> can be connected to Web Audio only once, so graphs are kept.
  const audioGraphs = new WeakMap();
  // The viewer's own volume, saved while we lower it without a Web Audio graph.
  let volumeBeforeDucking = null;

  // VAD & MediaRecorder state (fallback mode)
  let activeRecorder = null;
  let vadInterval = null;
  let retryTimer = null;
  let adObserver = null;

  // Bumped on every start and stop, so a start that is still waiting for
  // captions or the server can tell that it was cancelled.
  let runId = 0;
  // True while the video is paused by us (not by the viewer) for buffering.
  let pausedForBuffer = false;
  let liveFailures = 0;

  /** False after the extension was updated or removed while this tab was open. */
  function isExtensionAlive() {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  }

  /** Sends a message to the background script; never throws. */
  function sendToBackground(message) {
    return new Promise((resolve) => {
      if (!isExtensionAlive()) {
        resolve({ ok: false, code: "RELOAD" });
        return;
      }
      try {
        chrome.runtime.sendMessage(message, (response) => {
          if (chrome.runtime.lastError || !response) {
            resolve({ ok: false, code: "NETWORK_ERROR" });
            return;
          }
          resolve(response);
        });
      } catch {
        resolve({ ok: false, code: "RELOAD" });
      }
    });
  }

  /** Whether asking again may help. Not for used-up minutes and bad requests. */
  function isTemporary(result) {
    if (["LIMIT_REACHED", "NO_CAPTIONS", "RELOAD"].includes(result.code)) return false;
    return !result.status || result.status === 429 || result.status >= 500;
  }

  function getVideoId() {
    if (site) return site.videoId();
    const params = new URLSearchParams(window.location.search);
    return params.get("v");
  }

  function getVideoTitle() {
    if (site) return site.title();
    const heading = document.querySelector(
      "h1.ytd-watch-metadata yt-formatted-string"
    );
    return (heading?.textContent || document.title || "").trim();
  }

  function getVideoElement() {
    if (site) return site.video();
    return document.querySelector("video.html5-main-video");
  }

  function getPlayerElement() {
    if (site) return site.player();
    return document.querySelector(".html5-video-player");
  }

  function isAdPlaying() {
    if (site) return false;
    const player = getPlayerElement();
    return Boolean(player && player.classList.contains("ad-showing"));
  }

  function ensureAudioGraph(video) {
    // Elsewhere the video may come from another host or be protected: Web Audio
    // would then make it silent. Its own volume is lowered instead.
    if (!video || site) return false;

    let graph = audioGraphs.get(video);
    if (!graph) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return false;
      const ctx = new AudioContextCtor();
      try {
        const source = ctx.createMediaElementSource(video);
        const speaker = ctx.createGain();
        source.connect(speaker);
        speaker.connect(ctx.destination);
        const capture = ctx.createMediaStreamDestination();
        const meter = ctx.createAnalyser();
        meter.fftSize = 1024;
        source.connect(meter);
        source.connect(capture);
        graph = { ctx, speaker, capture, meter };
        audioGraphs.set(video, graph);
      } catch {
        ctx.close().catch(() => {});
        return false;
      }
    }

    if (graph.ctx.state === "suspended") graph.ctx.resume().catch(() => {});
    captureDest = graph.capture;
    analyser = graph.meter;
    return true;
  }

  function applyAudioDucking(video, enable) {
    if (!video) return;
    const graph = audioGraphs.get(video);
    if (graph) {
      const target = enable ? duckingVolume : 1.0;
      graph.speaker.gain.setTargetAtTime(target, graph.ctx.currentTime, 0.08);
      return;
    }
    // No Web Audio: change the element volume, but always give back the level
    // the viewer had chosen and never touch it when we did not lower it.
    if (enable) {
      if (volumeBeforeDucking === null) volumeBeforeDucking = video.volume;
      video.volume = volumeBeforeDucking * duckingVolume;
    } else if (volumeBeforeDucking !== null) {
      video.volume = volumeBeforeDucking;
      volumeBeforeDucking = null;
    }
  }

  /** Dubbed speech follows the volume and mute state of the YouTube player. */
  function dubVolume(video) {
    if (!video) return 1;
    if (video.muted) return 0;
    // The slider value: video.volume also contains YouTube's own loudness
    // correction, which must not make the dubbed voice quieter.
    const slider = document
      .querySelector(".html5-video-player .ytp-volume-panel")
      ?.getAttribute("aria-valuenow");
    const level = slider ? Number(slider) / 100 : NaN;
    if (Number.isFinite(level)) return Math.min(1, Math.max(0, level));
    return volumeBeforeDucking ?? video.volume;
  }

  /** Lowers the original audio while dubbed speech is playing. */
  function duckWhileSpeaking(video) {
    if (unduckTimer) {
      clearTimeout(unduckTimer);
      unduckTimer = null;
    }
    if (!isAdPlaying()) applyAudioDucking(video, true);
  }

  /** Restores the original audio shortly after dubbed speech stops. */
  function scheduleUnduck(video) {
    if (unduckTimer) clearTimeout(unduckTimer);
    unduckTimer = setTimeout(() => {
      unduckTimer = null;
      if (!dubAudio || dubAudio.paused) applyAudioDucking(video, false);
    }, 450);
  }

  /**
   * Shows an error on the button for a few seconds. With an `action`
   * ("reload" | "pricing") it stays until the viewer clicks it.
   */
  function showError(btn, message, action = "") {
    if (!btn) return;
    setButtonState(btn, message, "error");
    btn.dataset.action = action;
    if (errorResetTimer) clearTimeout(errorResetTimer);
    errorResetTimer = null;
    if (action) return;
    errorResetTimer = setTimeout(() => {
      errorResetTimer = null;
      if (!isActive) setButtonState(btn, "Ovozchi", "idle");
    }, 6000);
  }

  function showResultError(btn, result) {
    const code = result && result.code;
    showError(
      btn,
      describeError(result),
      code === "RELOAD" ? "reload" : code === "LIMIT_REACHED" ? "pricing" : ""
    );
  }

  function getCurrentRms() {
    if (!analyser) return 1;
    const buffer = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buffer);
    let sum = 0;
    for (let i = 0; i < buffer.length; i++) {
      sum += buffer[i] * buffer[i];
    }
    return Math.sqrt(sum / buffer.length);
  }

  // Rules that depend on the player's own classes live outside the shadow root.
  const HOST_CSS = `
    #${CONTAINER_ID} { transition: opacity .2s ease; }
    .ytp-fullscreen > #${CONTAINER_ID} { top: 72px !important; }
    /* Hides together with the player controls, except when it has news. */
    .ytp-autohide > #${CONTAINER_ID}[data-quiet]:not(:focus-within) { opacity: 0; }
    #${CONTAINER_ID}[data-quiet][data-still]:not(:focus-within) { opacity: 0; }
  `;

  const BUTTON_CSS = `
    button {
      display: inline-flex; align-items: center; gap: 9px;
      height: 40px; max-width: 420px; padding: 0 16px 0 6px; margin: 0;
      border: 0; border-radius: 999px; cursor: pointer;
      font: 700 14px/1 Nunito, ui-rounded, system-ui, -apple-system, "Segoe UI", sans-serif;
      white-space: nowrap;
      background: rgba(11, 11, 12, .92); color: #fff;
      box-shadow: 0 2px 14px rgba(0, 0, 0, .4);
      transition: background-color .18s ease, color .18s ease;
    }
    button:hover { background: #232327; }
    button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    span { overflow: hidden; text-overflow: ellipsis; line-height: 1.4; }
    svg { flex: none; display: block; width: 28px; height: 28px; }
    .tile { fill: #c6f432; }
    .bar { fill: #0b0b0c; transform-box: fill-box; transform-origin: center; }
    button[data-mode="active"] { background: #c6f432; color: #0b0b0c; }
    button[data-mode="active"]:hover { background: #d7fa66; }
    button[data-mode="active"] .tile { fill: #0b0b0c; }
    button[data-mode="active"] .bar { fill: #c6f432; }
    button[data-mode="error"] { background: #fff; color: #0b0b0c; }
    button[data-mode="error"] .tile { fill: #0b0b0c; }
    button[data-mode="error"] .bar { fill: #fff; }
    @media (prefers-reduced-motion: no-preference) {
      button[data-mode="active"] .bar { animation: speak 1.1s ease-in-out infinite; }
      button[data-mode="loading"] .bar { animation: speak .7s ease-in-out infinite; }
      .bar:nth-of-type(3) { animation-delay: -.35s !important; }
      .bar:nth-of-type(4) { animation-delay: -.7s !important; }
    }
    @keyframes speak { 50% { transform: scaleY(.55); } }
  `;

  function buildLogo() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    svg.setAttribute("aria-hidden", "true");
    const rect = (className, x, y, width, height, rx) => {
      const el = document.createElementNS(ns, "rect");
      el.setAttribute("class", className);
      Object.entries({ x, y, width, height, rx }).forEach(([k, v]) =>
        el.setAttribute(k, String(v))
      );
      svg.appendChild(el);
    };
    rect("tile", 0, 0, 64, 64, 32);
    rect("bar", 17, 15, 7.5, 34, 3.75);
    rect("bar", 28, 21, 7.5, 22, 3.75);
    rect("bar", 39, 26, 7.5, 12, 3.75);
    return svg;
  }

  // The button hides with the player controls only for people who have
  // already used it once; newcomers always see it.
  let hasUsedDubbing = false;

  const BUTTON_HINTS = {
    idle: "Videoni özbekça tinglaş",
    loading: "Bekor qiliş uçun bosing",
    active: "Dublyajni töxtatiş",
  };

  function setButtonState(btn, label, mode = "idle") {
    if (!btn) return;
    btn.dataset.mode = mode;
    btn.dataset.action = "";
    btn.querySelector("span").textContent = label;
    btn.title = BUTTON_HINTS[mode] || label;
    btn.setAttribute("aria-pressed", String(mode === "active"));
    const host = document.getElementById(CONTAINER_ID);
    if (host) {
      host.toggleAttribute(
        "data-quiet",
        mode === "active" || (mode === "idle" && hasUsedDubbing)
      );
    }
  }

  function stopCurrentAudio() {
    if (dubAudio) {
      const audio = dubAudio;
      dubAudio = null; // first, so its own events are ignored
      audio.pause();
      audio.src = "";
    }
    currentSegmentId = null;
    currentFitRatio = 1.0;
  }

  function clearPreloadedAudios() {
    for (const audio of preloadedAudios.values()) {
      try {
        audio.pause();
        audio.src = "";
      } catch {}
    }
    preloadedAudios.clear();
  }

  function preloadSegmentAudio(seg) {
    const src = seg.audioDataUrl || seg.audioUrl;
    if (!src || preloadedAudios.has(seg.id)) return;
    const audio = new Audio(src);
    audio.preload = "auto";
    try {
      audio.load();
    } catch {}
    preloadedAudios.set(seg.id, audio);
    if (preloadedAudios.size > 16) {
      const oldestId = preloadedAudios.keys().next().value;
      if (oldestId && oldestId !== currentSegmentId) {
        const oldAudio = preloadedAudios.get(oldestId);
        if (oldAudio) oldAudio.src = "";
        preloadedAudios.delete(oldestId);
      }
    }
  }

  function stopAllDubbing(video, btn, { resume = true } = {}) {
    runId += 1;
    isActive = false;
    isLoading = false;
    activeMode = null;

    dubTimeline = [];
    playedSegmentIds.clear();
    clearPreloadedAudios();
    fetchedUpToTime = 0;
    hasMoreSegments = true;
    isFetchingAhead = false;
    lookaheadFailures = 0;
    nextLookaheadAt = 0;
    timelineEpoch += 1;
    seekBuffering = null;
    liveAudioQueue = [];
    isPlayingLiveQueue = false;
    liveFailures = 0;
    liveQuietUntil = 0;

    if (syncInterval) {
      clearInterval(syncInterval);
      syncInterval = null;
    }
    if (vadInterval) {
      clearInterval(vadInterval);
      vadInterval = null;
    }
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (activeRecorder && activeRecorder.state !== "inactive") {
      try {
        activeRecorder.stop();
      } catch {}
    }
    activeRecorder = null;

    stopCurrentAudio();
    if (unduckTimer) {
      clearTimeout(unduckTimer);
      unduckTimer = null;
    }
    applyAudioDucking(video, false);
    if (btn) setButtonState(btn, "Ovozchi", "idle");

    // Never leave the video paused because of us.
    if (resume) resumeAfterBuffering(video);
    pausedForBuffer = false;
  }

  function pauseForBuffering(video) {
    if (video.paused) return;
    pausedForBuffer = true;
    video.pause();
  }

  function resumeAfterBuffering(video) {
    if (!pausedForBuffer) return;
    pausedForBuffer = false;
    if (video && video.paused) video.play().catch(() => {});
  }

  /**
   * Fetches a batch of dubbed segments starting from `fromTime`.
   * When captions were read in the browser, only the small upcoming window is
   * sent; otherwise the server finds captions itself (YouTube or Whisper).
   * Resolves to { ok, data, code, error }.
   */
  function fetchDubBatch(
    videoId,
    video,
    fromTime,
    maxSegments = LOOKAHEAD_BATCH_SEGMENTS
  ) {
    let captions;
    let captionsHasMore = false;
    let contextBefore = "";
    let contextAfter = "";
    if (cachedBrowserCaptions.length) {
      const remaining = cachedBrowserCaptions.filter(
        (seg) => seg.end > fromTime + 0.15
      );
      // Batches end at the same sentences for every viewer (5th, 10th, ...),
      // also after a seek, so the server can reuse audio it has already made.
      const index = cachedBrowserCaptions.length - remaining.length;
      captions = remaining.slice(
        0,
        maxSegments === LOOKAHEAD_BATCH_SEGMENTS
          ? maxSegments - (index % maxSegments)
          : maxSegments
      );
      captionsHasMore = remaining.length > captions.length;
      // Neighbouring sentences help Gemini keep the meaning across segments.
      const firstIdx = cachedBrowserCaptions.indexOf(captions[0]);
      contextBefore = cachedBrowserCaptions
        .slice(Math.max(0, firstIdx - 2), Math.max(0, firstIdx))
        .map((seg) => seg.text)
        .join(" ")
        .slice(-400);
      contextAfter = (remaining[captions.length]?.text || "").slice(0, 300);
      if (!captions.length) {
        return Promise.resolve({
          ok: true,
          data: { segments: [], hasMore: false, nextOffsetTime: fromTime },
        });
      }
    }

    return sendToBackground({
      type: "OVOZCHI_REQUEST_DUB",
      videoId,
      videoTitle: getVideoTitle(),
      currentTime: fromTime,
      playbackRate: video.playbackRate,
      maxSegments,
      captions,
      captionsHasMore,
      contextBefore,
      contextAfter,
      voice: selectedVoice,
    });
  }

  /** Drops segments far behind the playhead so their audio can be freed. */
  function pruneTimeline(now) {
    if (dubTimeline.length < 40) return;
    const keepFrom = now - 60;
    const kept = [];
    for (const seg of dubTimeline) {
      if (seg.end < keepFrom && seg.id !== currentSegmentId) {
        const audio = preloadedAudios.get(seg.id);
        if (audio) audio.src = "";
        preloadedAudios.delete(seg.id);
        playedSegmentIds.delete(seg.id);
      } else {
        kept.push(seg);
      }
    }
    dubTimeline = kept;
  }

  function mergeTimelineSegments(newSegments) {
    for (const seg of newSegments) {
      const isDuplicate = dubTimeline.some(
        (s) => s.id === seg.id || Math.abs(s.start - seg.start) < 0.4
      );
      if (!isDuplicate) {
        dubTimeline.push(seg);
        preloadSegmentAudio(seg);
      }
    }
    dubTimeline.sort((a, b) => a.start - b.start);
  }

  /**
   * Plays a single segment locked to its exact [start, end] video slot,
   * automatically adjusting playbackRate (1.0x–1.32x) so Uzbek speech never drifts behind.
   */
  function playTimeLockedSegment(seg, video) {
    stopCurrentAudio();
    currentSegmentId = seg.id;
    playedSegmentIds.add(seg.id);

    const src = seg.audioDataUrl || seg.audioUrl;
    if (!src) {
      currentSegmentId = null;
      return;
    }

    const audio = preloadedAudios.get(seg.id) || new Audio(src);
    preloadedAudios.delete(seg.id);
    audio.currentTime = 0;
    audio.volume = dubVolume(video);
    dubAudio = audio;

    // When entering a segment late (after a seek), skip the same share of the
    // dubbed audio so speech stays aligned with the video instead of lagging.
    let lateStartApplied = false;
    const applyLateStart = () => {
      if (lateStartApplied) return;
      lateStartApplied = true;
      const slot = seg.end - seg.start;
      const late = video.currentTime - seg.start;
      if (late > 0.6 && slot > 0 && Number.isFinite(audio.duration)) {
        const share = Math.min(0.9, late / slot);
        try {
          audio.currentTime = audio.duration * share;
        } catch {
          // not seekable yet
        }
      }
    };

    const applyFitRate = () => {
      if (!audio.duration || !Number.isFinite(audio.duration)) {
        currentFitRatio = 1.0;
        audio.playbackRate = video.playbackRate;
        return;
      }
      applyLateStart();
      const remainingSlot = Math.max(1.0, seg.end - video.currentTime);
      const remainingAudio = Math.max(0.1, audio.duration - audio.currentTime);
      currentFitRatio = Math.min(1.45, Math.max(1.0, remainingAudio / remainingSlot));
      audio.playbackRate = Math.min(
        MAX_SPEECH_RATE,
        Math.max(0.75, currentFitRatio * video.playbackRate)
      );
    };

    const clearActive = () => {
      if (dubAudio === audio) {
        currentSegmentId = null;
        currentFitRatio = 1.0;
        dubAudio = null;
        scheduleUnduck(video);
      }
    };

    audio.addEventListener("loadedmetadata", applyFitRate, { once: true });
    audio.addEventListener("playing", applyFitRate, { once: true });
    audio.addEventListener("playing", () => duckWhileSpeaking(video));
    audio.addEventListener("ended", clearActive, { once: true });
    audio.addEventListener("error", clearActive, { once: true });

    if (audio.readyState >= 1) {
      applyFitRate();
    } else {
      audio.playbackRate = video.playbackRate;
    }

    if (!video.paused && !isAdPlaying()) {
      audio.play().catch((err) => {
        // Paused right after starting: the "play" listener continues it.
        if (err?.name !== "AbortError") clearActive();
      });
    }
  }

  // Bumped on every seek, so responses requested before the seek are ignored.
  let timelineEpoch = 0;
  // Set after a seek into an unbuffered part: the video waits for dubbing.
  let seekBuffering = null; // { until: number } | null
  const SEEK_BUFFER_MAX_MS = 15000;
  // Scrubbing makes many seeks in a row: ask only for the place it stops at.
  const SEEK_SETTLE_MS = 500;

  function finishSeekBuffering(video, btn) {
    if (!seekBuffering) return;
    seekBuffering = null;
    setButtonState(btn, "Özbekça", "active");
    resumeAfterBuffering(video);
  }

  let nextUnderrunPauseAt = 0;

  /**
   * The video reached speech whose dubbing is still being made: waits for it
   * like for a slow connection, instead of silently skipping the sentence.
   * Not when the server is failing, and not again and again.
   */
  function waitForLateDub(video, btn, now) {
    if (
      seekBuffering ||
      !isFetchingAhead ||
      lookaheadFailures > 0 ||
      Date.now() < nextUnderrunPauseAt ||
      now < fetchedUpToTime - 0.1 ||
      !cachedBrowserCaptions.some(
        (seg) => seg.start >= fetchedUpToTime - 0.3 && seg.start <= now + 0.1 && seg.end > now + 0.5
      )
    ) {
      return;
    }
    nextUnderrunPauseAt = Date.now() + UNDERRUN_PAUSE_EVERY_MS;
    seekBuffering = { until: Date.now() + UNDERRUN_MAX_MS };
    pauseForBuffering(video);
    setButtonState(btn, "Tayyorlanmoqda...", "loading");
  }

  /**
   * Starts the time-lock sync loop: plays each dubbed segment in its exact
   * video slot and keeps fetching ahead of the playhead.
   */
  function startTimeLockEngine(videoId, video, btn) {
    activeMode = "timelock";
    lastSyncTime = video.currentTime;
    setButtonState(btn, "Özbekça", "active");

    if (syncInterval) clearInterval(syncInterval);
    syncInterval = setInterval(async () => {
      if (!isActive || activeMode !== "timelock") return;
      // During an ad the video element reports the ad's own time.
      if (isAdPlaying()) return;

      const now = video.currentTime;
      const playing = !video.paused;

      if (playing) {
        lastSyncTime = now;

        if (currentSegmentId) {
          // Hard catch-up: if the current segment overran into the next slot, cut to it
          const overdueNext = dubTimeline.find(
            (seg) =>
              !playedSegmentIds.has(seg.id) &&
              now >= seg.start + 0.45 &&
              now < seg.end - 0.3
          );
          if (overdueNext) playTimeLockedSegment(overdueNext, video);
        } else {
          const match = dubTimeline.find(
            (seg) =>
              !playedSegmentIds.has(seg.id) &&
              now >= seg.start - 0.15 &&
              now < seg.end - 0.25
          );
          if (match) playTimeLockedSegment(match, video);
          else waitForLateDub(video, btn, now);
        }
      }

      // Give up waiting after a seek if the server is too slow.
      if (seekBuffering && Date.now() > seekBuffering.until) {
        finishSeekBuffering(video, btn);
      }

      // Lookahead: runs while paused too, so a seek can buffer before playing.
      // Never request text that is already behind the playhead.
      const fromTime = Math.max(fetchedUpToTime, now);
      if (
        hasMoreSegments &&
        !isFetchingAhead &&
        Date.now() >= nextLookaheadAt &&
        fromTime - now <= LOOKAHEAD_SECONDS * Math.max(1, video.playbackRate)
      ) {
        const epoch = timelineEpoch;
        const run = runId;
        const voice = selectedVoice;
        isFetchingAhead = true;
        const result = await fetchDubBatch(
          videoId,
          video,
          fromTime,
          seekBuffering ? INITIAL_BATCH_SEGMENTS : LOOKAHEAD_BATCH_SEGMENTS
        );
        if (epoch !== timelineEpoch) {
          // The user seeked meanwhile. The batch is paid for: keep it, so that
          // going back does not wait. After a voice change it is of no use.
          if (isActive && run === runId && voice === selectedVoice && result.ok) {
            mergeTimelineSegments(result.data?.segments || []);
          }
          return;
        }
        isFetchingAhead = false;

        if (!isActive || activeMode !== "timelock") return;

        if (
          !result.ok &&
          (result.code === "LIMIT_REACHED" || result.code === "RELOAD")
        ) {
          // Minutes are used up or the extension was updated: stop, say why.
          stopAllDubbing(video, null);
          showResultError(btn, result);
          return;
        }

        if (!result.ok) {
          // Temporary failure: retry later instead of stopping dubbing.
          lookaheadFailures += 1;
          const delay = Math.min(
            LOOKAHEAD_MAX_DELAY_MS,
            2000 * 2 ** (lookaheadFailures - 1)
          );
          nextLookaheadAt = Date.now() + delay;
          if (lookaheadFailures >= 3) {
            setButtonState(btn, "Qayta ulanmoqda...", "loading");
          }
          return;
        }

        if (lookaheadFailures >= 3 && !seekBuffering) {
          setButtonState(btn, "Özbekça", "active");
        }
        lookaheadFailures = 0;
        nextLookaheadAt = 0;

        const data = result.data || {};
        if (Array.isArray(data.segments) && data.segments.length > 0) {
          mergeTimelineSegments(data.segments);
        }
        const nextOffset = Number(data.nextOffsetTime ?? fromTime);
        if (nextOffset > fromTime + 0.1) {
          fetchedUpToTime = nextOffset;
          hasMoreSegments = Boolean(data.hasMore);
        } else {
          fetchedUpToTime = fromTime;
          hasMoreSegments = false;
        }

        finishSeekBuffering(video, btn);
      }

      pruneTimeline(now);
    }, 80);
  }

  /**
   * Handles a user seek: works out how much dubbing is already buffered from
   * the new position and, if none, pauses the video until the next batch is ready.
   */
  function handleSeek(video, btn) {
    if (!isActive || activeMode !== "timelock" || isAdPlaying()) return;

    const targetTime = video.currentTime;
    if (Math.abs(targetTime - lastSyncTime) < 1.5) return;
    lastSyncTime = targetTime;

    timelineEpoch += 1;
    isFetchingAhead = false;
    lookaheadFailures = 0;
    nextLookaheadAt = 0;
    hasMoreSegments = true;

    stopCurrentAudio();
    scheduleUnduck(video);

    for (const seg of dubTimeline) {
      if (seg.end >= targetTime) playedSegmentIds.delete(seg.id);
    }

    // Continue from the end of the contiguous buffered run at the new position.
    let bufferedTo = null;
    for (const seg of dubTimeline) {
      if (seg.end <= targetTime) continue;
      if (bufferedTo === null) {
        if (seg.start - targetTime > 1.0) break;
        bufferedTo = seg.end;
      } else if (seg.start - bufferedTo <= 3) {
        bufferedTo = Math.max(bufferedTo, seg.end);
      } else {
        break;
      }
    }

    if (bufferedTo !== null) {
      fetchedUpToTime = bufferedTo;
      finishSeekBuffering(video, btn);
      return;
    }

    fetchedUpToTime = targetTime;
    nextLookaheadAt = Date.now() + SEEK_SETTLE_MS;
    pauseForBuffering(video);
    seekBuffering = { until: Date.now() + SEEK_BUFFER_MAX_MS };
    setButtonState(btn, "Tayyorlanmoqda...", "loading");
  }

  /** Applies a voice chosen in the popup to everything not spoken yet. */
  function changeVoice(voice) {
    selectedVoice = voice;
    if (!isActive || activeMode !== "timelock") return;
    const video = getVideoElement();
    if (!video) return;

    timelineEpoch += 1;
    isFetchingAhead = false;
    lookaheadFailures = 0;
    nextLookaheadAt = 0;
    hasMoreSegments = true;
    clearPreloadedAudios();
    dubTimeline = dubTimeline.filter((seg) => playedSegmentIds.has(seg.id));
    const current = dubTimeline.find((seg) => seg.id === currentSegmentId);
    fetchedUpToTime = current ? current.end : lastSyncTime;
  }

  // --- Tier 3 Fallback: Live Web Audio + VAD (only if no captions AND no GROQ_API_KEY) ---

  // Live mode is always a few seconds behind; these limits stop the delay
  // from growing over time.
  const LIVE_MAX_LAG_SECONDS = 14;
  const LIVE_MAX_RATE = 1.5;
  const LIVE_MAX_FAILURES = 6;
  // Nothing is sent until this moment after a failure.
  let liveQuietUntil = 0;
  // Bumped on a seek in live mode.
  let liveEpoch = 0;

  function enqueueLiveAudio(audioSrc, video, chunkVideoTime) {
    if (!audioSrc || !isActive) return;
    liveAudioQueue.push({ src: audioSrc, videoTime: chunkVideoTime });
    if (!isPlayingLiveQueue) {
      playNextLiveInQueue(video);
    }
  }

  function playNextLiveInQueue(video) {
    if (!isActive || !liveAudioQueue.length) {
      isPlayingLiveQueue = false;
      if (video) scheduleUnduck(video);
      return;
    }
    // Drop translations that are already too far behind the video.
    while (
      liveAudioQueue.length > 1 &&
      video &&
      Number.isFinite(liveAudioQueue[0].videoTime) &&
      video.currentTime - liveAudioQueue[0].videoTime > LIVE_MAX_LAG_SECONDS
    ) {
      liveAudioQueue.shift();
    }

    isPlayingLiveQueue = true;
    const item = liveAudioQueue.shift();
    const audio = new Audio(item.src);
    audio.volume = dubVolume(video);
    dubAudio = audio;
    // Speed up when items are waiting, so the queue catches up.
    const catchUp = Math.min(LIVE_MAX_RATE, 1 + 0.15 * liveAudioQueue.length);
    dubAudio.playbackRate = Math.min(
      2,
      (video ? video.playbackRate : 1) * catchUp
    );
    dubAudio.addEventListener("playing", () => duckWhileSpeaking(video));
    let finished = false;
    const goOn = () => {
      // Also stopCurrentAudio() makes an "error": then it is not ours any more.
      if (finished || dubAudio !== audio) return;
      finished = true;
      scheduleUnduck(video);
      playNextLiveInQueue(video);
    };
    audio.addEventListener("ended", goOn, { once: true });
    audio.addEventListener("error", goOn, { once: true });
    // While paused the item stays loaded: the "play" listener starts it.
    if (video && !video.paused && !isAdPlaying()) {
      audio.play().catch((err) => {
        if (err?.name !== "AbortError") goOn();
      });
    }
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || "");
        resolve(result.split(",")[1] || "");
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function startLiveAudioListening(video, btn) {
    activeMode = "live-audio";
    const run = runId;
    const graphReady = ensureAudioGraph(video);
    const stream =
      graphReady && captureDest
        ? captureDest.stream
        : typeof video.captureStream === "function"
          ? new MediaStream(video.captureStream().getAudioTracks())
          : null;

    if (!stream || !stream.getAudioTracks().length) {
      stopAllDubbing(video, btn);
      showError(btn, "Bu videoning ovozini olib bölmadi");
      return;
    }

    const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/webm";

    setButtonState(btn, "Özbekça, jonli", "active");

    const recordNextChunk = () => {
      if (!isActive || activeMode !== "live-audio") return;

      if (video.paused || isAdPlaying()) {
        retryTimer = setTimeout(recordNextChunk, 800);
        return;
      }

      const chunks = [];
      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      } catch {
        stopAllDubbing(video, btn);
        showError(btn, "Bu videoning ovozini olib bölmadi");
        return;
      }

      activeRecorder = recorder;
      const startedAt = Date.now();
      const chunkVideoTime = video.currentTime;
      let silenceStartedAt = null;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        if (vadInterval) {
          clearInterval(vadInterval);
          vadInterval = null;
        }
        if (!isActive || activeMode !== "live-audio") return;

        recordNextChunk();

        if (!chunks.length) return;
        const blob = new Blob(chunks, { type: preferredMime });
        if (blob.size < 1800 || Date.now() < liveQuietUntil) return;
        const epoch = liveEpoch;

        try {
          const audioBase64 = await blobToBase64(blob);
          const res = await sendToBackground({
            type: "OVOZCHI_DUB_AUDIO",
            audioBase64,
            mimeType: preferredMime,
            videoTitle: getVideoTitle(),
            voice: selectedVoice,
          });
          if (run !== runId) return;
          if (res.ok) {
            liveFailures = 0;
            if (res.data?.audioDataUrl) {
              // Speech of the place the viewer has left is not played.
              if (epoch === liveEpoch) {
                enqueueLiveAudio(res.data.audioDataUrl, video, chunkVideoTime);
              }
            }
            return;
          }
          liveFailures += 1;
          // Give a busy server a rest; the next pieces will be translated.
          liveQuietUntil = Date.now() + Math.min(15000, 3000 * liveFailures);
          if (
            liveFailures >= LIVE_MAX_FAILURES ||
            ["LIMIT_REACHED", "RELOAD"].includes(res.code)
          ) {
            stopAllDubbing(video, null);
            showResultError(btn, res);
          }
        } catch {}
      };

      try {
        recorder.start();
      } catch {
        stopAllDubbing(video, null);
        showError(btn, "Bu videoning ovozini olib bölmadi");
        return;
      }

      vadInterval = setInterval(() => {
        if (!isActive || recorder.state === "inactive") {
          clearInterval(vadInterval);
          vadInterval = null;
          return;
        }

        const elapsed = Date.now() - startedAt;
        if (elapsed >= MAX_CHUNK_MS) {
          try {
            recorder.stop();
          } catch {}
          return;
        }

        if (elapsed >= MIN_CHUNK_MS) {
          const rms = getCurrentRms();
          if (rms < SILENCE_RMS_THRESHOLD) {
            if (!silenceStartedAt) {
              silenceStartedAt = Date.now();
            } else if (Date.now() - silenceStartedAt >= SILENCE_HOLD_MS) {
              try {
                recorder.stop();
              } catch {}
            }
          } else {
            silenceStartedAt = null;
          }
        }
      }, 100);
    };

    recordNextChunk();
  }

  // --- Captions captured from the YouTube player (see page-hook.js) ---

  const playerCaptions = new Map(); // videoId -> merged segments
  const captionWaiters = new Set();

  // Caption lines are rebuilt into whole sentences so Gemini never translates
  // half a sentence. A caption line often holds the end of one sentence and
  // the start of the next ("names. Now, this is how it would look"), so lines
  // are split into words with interpolated times and regrouped on sentence
  // ends. Tracks without punctuation (auto captions) are split on speech
  // pauses. Hard limits keep each segment short enough to dub in time.
  const SENTENCE_END_RE = /[.!?\u2026\u3002\uff01\uff1f][\u201d"')\]]*$/;
  // "Mr.", "e.g.", "B.C.": a dot that does not end the sentence.
  const ABBREVIATION_RE =
    /^["'(]*(?:(?:[a-z]\.)+|(?:mr|mrs|ms|dr|prof|st|vs|etc|jr|sr|no|inc|ltd|approx)\.)$/i;
  const CLAUSE_END_RE = /[,;:\u2014-]$/;
  const MERGE_MAX_SECONDS = 9;
  const MERGE_MAX_CHARS = 220;
  const MERGE_MIN_SECONDS = 1.2;
  const UNPUNCTUATED_TARGET_SECONDS = 5;
  const PAUSE_GAP_SECONDS = 0.4;
  // A silence this long always ends a segment.
  const LONG_PAUSE_SECONDS = 3;

  /** Removes sound labels ("[Music]", "♪") and speaker marks (">>"). */
  function cleanCaptionText(text) {
    return text
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\((?:music|applause|laughter|laughs|cheering)[^)]*\)/gi, " ")
      .replace(/[\u266a\u266b\u200b]|>>+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /** Words of an auto-caption event, which carries the time of every word. */
  function timedWords(ev) {
    if (!ev.segs.some((s) => s.tOffsetMs)) return null;
    const words = [];
    for (const s of ev.segs) {
      const start = (ev.tStartMs + (s.tOffsetMs || 0)) / 1000;
      for (const word of cleanCaptionText(s.utf8 || "").split(" ")) {
        if (word) words.push({ word, start });
      }
    }
    return words;
  }

  function captionWords(raw) {
    const words = [];
    raw.forEach((seg, lineIdx) => {
      const next = raw[lineIdx + 1];
      // Lines on screen often overlap (auto captions show two at a time).
      const lineEnd = next ? Math.min(seg.end, next.start) : seg.end;
      if (seg.words) {
        seg.words.forEach(({ word, start }, i) => {
          const limit = seg.words[i + 1]?.start ?? next?.start ?? seg.end;
          const spoken = start + 0.25 + word.length * 0.07;
          const end = Math.max(start + 0.05, Math.min(spoken, limit));
          words.push({ word, start, end });
        });
        return;
      }
      const parts = seg.text.split(/\s+/).filter(Boolean);
      const total = parts.reduce((n, w) => n + w.length + 1, 0) || 1;
      const span = Math.max(0.1, lineEnd - seg.start);
      let offset = 0;
      for (const word of parts) {
        const start = seg.start + (offset / total) * span;
        offset += word.length + 1;
        words.push({ word, start, end: seg.start + (offset / total) * span });
      }
    });
    words.forEach((w, i) => {
      w.gapAfter = words[i + 1] ? words[i + 1].start - w.end : 0;
    });
    return words;
  }

  /** Best place to cut a segment that got too long: comma, else a pause. */
  function cutIndex(words, lastClauseIdx) {
    if (
      lastClauseIdx > 0 &&
      words[lastClauseIdx].end - words[0].start >= MERGE_MIN_SECONDS
    ) {
      return lastClauseIdx;
    }
    let best = words.length - 1;
    let bestGap = 0.15;
    for (let i = Math.floor(words.length / 2); i < words.length; i++) {
      if (words[i].gapAfter > bestGap) {
        bestGap = words[i].gapAfter;
        best = i;
      }
    }
    return best;
  }

  function mergeRawCaptions(raw) {
    const punctuated =
      raw.length > 0 &&
      raw.filter((seg) => /[.!?\u2026\u3002\uff01\uff1f]/.test(seg.text)).length / raw.length > 0.15;
    const words = captionWords(raw);
    const merged = [];
    let cur = null;
    let lastClauseIdx = -1; // word index inside cur after which a comma falls

    const flush = (upTo) => {
      // Emit cur.words[0..upTo] and keep the rest as the start of a new segment.
      const head = cur.words.slice(0, upTo + 1);
      const tail = cur.words.slice(upTo + 1);
      merged.push({
        start: head[0].start,
        end: head[head.length - 1].end,
        text: head.map((w) => w.word).join(" "),
      });
      cur = tail.length ? { words: tail } : null;
      lastClauseIdx = -1;
    };

    for (const w of words) {
      if (!cur) cur = { words: [] };
      cur.words.push(w);
      const idx = cur.words.length - 1;
      if (CLAUSE_END_RE.test(w.word)) lastClauseIdx = idx;

      const duration = w.end - cur.words[0].start;
      const chars = cur.words.reduce((n, x) => n + x.word.length + 1, 0);
      const boundary = punctuated
        ? SENTENCE_END_RE.test(w.word) &&
          !ABBREVIATION_RE.test(w.word) &&
          duration >= MERGE_MIN_SECONDS
        : duration >= UNPUNCTUATED_TARGET_SECONDS && w.gapAfter >= PAUSE_GAP_SECONDS;

      if (boundary || w.gapAfter >= LONG_PAUSE_SECONDS) {
        flush(idx);
      } else if (duration > MERGE_MAX_SECONDS || chars > MERGE_MAX_CHARS) {
        // Too long: cut at the last comma if there is one, else here.
        flush(cutIndex(cur.words, lastClauseIdx));
      }
    }
    if (cur && cur.words.length) flush(cur.words.length - 1);

    // A leftover of a word or two is too short to dub: join it to its neighbour.
    return merged.reduce((out, seg) => {
      const prev = out[out.length - 1];
      if (
        prev &&
        seg.end - seg.start < MERGE_MIN_SECONDS &&
        seg.start - prev.end < 1 &&
        prev.text.length + seg.text.length < MERGE_MAX_CHARS * 1.5
      ) {
        prev.end = seg.end;
        prev.text += ` ${seg.text}`;
      } else {
        out.push(seg);
      }
      return out;
    }, []);
  }

  function cleanSiteCaptions(lines) {
    return lines
      .map((line) => ({ ...line, text: cleanCaptionText(line.text) }))
      .filter((line) => line.text)
      .sort((a, b) => a.start - b.start);
  }

  /** Parses a timedtext body in json3 or srv3/XML format. */
  function parseTimedText(body) {
    const raw = [];
    const trimmed = body.trim();

    if (trimmed.startsWith("{")) {
      const json = JSON.parse(trimmed);
      for (const ev of json.events || []) {
        if (!ev.segs || typeof ev.tStartMs !== "number") continue;
        const text = cleanCaptionText(ev.segs.map((s) => s.utf8 || "").join(""));
        if (!text) continue;
        const start = ev.tStartMs / 1000;
        raw.push({
          start,
          end: start + (ev.dDurationMs || 2500) / 1000,
          text,
          words: timedWords(ev),
        });
      }
    } else if (trimmed.startsWith("<")) {
      const doc = new DOMParser().parseFromString(trimmed, "text/xml");
      // srv3: <p t="ms" d="ms">, srv1: <text start="s" dur="s">
      for (const p of doc.querySelectorAll("p")) {
        const text = cleanCaptionText(p.textContent || "");
        const t = Number(p.getAttribute("t"));
        if (!text || !Number.isFinite(t)) continue;
        const d = Number(p.getAttribute("d")) || 2500;
        raw.push({ start: t / 1000, end: (t + d) / 1000, text });
      }
      for (const node of doc.querySelectorAll("text")) {
        const text = cleanCaptionText(node.textContent || "");
        const start = Number(node.getAttribute("start"));
        if (!text || !Number.isFinite(start)) continue;
        const dur = Number(node.getAttribute("dur")) || 2.5;
        raw.push({ start, end: start + dur, text });
      }
    }

    raw.sort((a, b) => a.start - b.start);
    return mergeRawCaptions(raw);
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== "ovozchi-hook") return;
    if (data.type === "CAPTIONS_REQUESTED" && !data.ok) {
      // The player has no caption tracks: stop waiting right away.
      for (const waiter of captionWaiters) waiter(null);
      return;
    }
    if (data.type !== "TIMEDTEXT") return;
    try {
      const url = new URL(data.url, window.location.origin);
      const videoId = url.searchParams.get("v");
      // "tlang" is YouTube's own machine translation: dub from the original.
      if (!videoId || url.searchParams.get("tlang")) return;
      const segments = parseTimedText(String(data.body || ""));
      if (!segments.length) return;
      playerCaptions.set(videoId, segments);
      for (const waiter of captionWaiters) waiter(videoId);
    } catch {
      // ignore unparsable caption bodies
    }
  });

  /**
   * Gets captions for the video: from what the player already loaded, or by
   * asking the player to load a track; falls back to a direct fetch.
   */
  async function getCaptionsForVideo(videoId) {
    if (site) return mergeRawCaptions(cleanSiteCaptions(await site.captions()));
    const known = playerCaptions.get(videoId);
    if (known && known.length) return known;

    const captured = await new Promise((resolve) => {
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        captionWaiters.delete(onCaptions);
        clearTimeout(timer);
        window.postMessage(
          { source: "ovozchi-content", type: "RESTORE_CAPTIONS" },
          window.location.origin
        );
        resolve(value);
      };
      const onCaptions = (id) => {
        if (id === null) finish([]);
        else if (id === videoId) finish(playerCaptions.get(videoId) || []);
      };
      const timer = setTimeout(() => finish([]), 5000);
      captionWaiters.add(onCaptions);
      window.postMessage(
        {
          source: "ovozchi-content",
          type: "LOAD_CAPTIONS",
          videoId,
          requestId: `${videoId}-${Date.now()}`,
        },
        window.location.origin
      );
    });

    if (captured.length) return captured;
    return extractBrowserCaptions(videoId);
  }

  async function extractBrowserCaptions(videoId) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
        credentials: "include",
        signal: controller.signal,
      });
      const html = await res.text();
      const match = html.match(/"captionTracks":(\[[\s\S]*?\])/);
      if (!match) return [];
      const tracks = JSON.parse(match[1]);
      if (!tracks.length) return [];

      const track =
        tracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ||
        tracks.find((t) => t.languageCode.startsWith("en")) ||
        tracks.find((t) => t.languageCode.startsWith("ru")) ||
        tracks[0];

      const url = track.baseUrl.includes("fmt=")
        ? track.baseUrl.replace(/fmt=[^&]+/, "fmt=json3")
        : `${track.baseUrl}&fmt=json3`;

      const capRes = await fetch(url, {
        credentials: "include",
        signal: controller.signal,
      });
      const textBody = await capRes.text();
      if (!textBody.trim()) return [];

      return parseTimedText(textBody);
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  /** Resolves when no ad is playing, or when the start was cancelled. */
  async function waitForAdEnd(isCancelled) {
    while (isAdPlaying() && !isCancelled()) {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }

  async function toggleDubbing(btn) {
    const video = getVideoElement();
    const videoId = getVideoId();
    if (!video || !videoId) return;

    // Also cancels a start that is still loading.
    if (isActive) {
      stopAllDubbing(video, btn);
      return;
    }

    const action = btn.dataset.action;
    if (action === "reload") {
      window.location.reload();
      return;
    }
    if (action === "pricing") {
      setButtonState(btn, "Ovozchi", "idle");
      window.open("https://ovozchi.uz/narxlar", "_blank", "noopener");
      return;
    }

    try {
      await startDubbing(video, videoId, btn);
    } catch {
      stopAllDubbing(video, null);
      showResultError(btn, isExtensionAlive() ? null : { code: "RELOAD" });
    }
  }

  async function startDubbing(video, videoId, btn) {
    if (errorResetTimer) clearTimeout(errorResetTimer);
    errorResetTimer = null;
    isActive = true;
    isLoading = true;
    runId += 1;
    const run = runId;
    const isCancelled = () => run !== runId;

    ensureAudioGraph(video);

    if (isAdPlaying()) {
      setButtonState(btn, "Reklama tugaşi kutilmoqda", "loading");
      await waitForAdEnd(isCancelled);
      if (isCancelled()) return;
    }

    // Smart Pause-on-Start: briefly pause while buffering the first synced batch
    pauseForBuffering(video);
    setButtonState(btn, "Tayyorlanmoqda...", "loading");

    const stored = await chrome.storage.sync.get({
      duckingVolume: 0.15,
      selectedVoice: "edge-male",
    });
    if (isCancelled()) return;
    duckingVolume = Number(stored.duckingVolume ?? 0.15);
    selectedVoice = stored.selectedVoice || "edge-male";

    // Read captions in the browser first; the server finds them itself otherwise
    const captions = await getCaptionsForVideo(videoId);
    if (isCancelled()) return;
    cachedBrowserCaptions = captions;
    if (site && !captions.length) {
      // The server can look for subtitles only on YouTube.
      stopAllDubbing(video, null);
      showError(btn, "Bu videoda subtitr topilmadi");
      return;
    }
    // A short failure must not cancel the start: the same request is sent again,
    // so a repeat of work the server has already done costs nothing.
    const fromTime = video.currentTime;
    const startedAt = Date.now();
    let result;
    for (let attempt = 0; ; attempt++) {
      result = await fetchDubBatch(videoId, video, fromTime, INITIAL_BATCH_SEGMENTS);
      if (isCancelled()) return;
      const pause = START_RETRY_MS[attempt];
      if (
        result.ok ||
        pause === undefined ||
        !isTemporary(result) ||
        Date.now() - startedAt + pause > START_GIVE_UP_MS
      ) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, pause));
      if (isCancelled()) return;
    }

    isLoading = false;
    const data = result.ok ? result.data || {} : null;

    // Nothing to say in the first sentences, but the speech goes on after them.
    const goesOn =
      data && data.hasMore && Number(data.nextOffsetTime) > fromTime + 0.1;

    if (data && Array.isArray(data.segments) && (data.segments.length > 0 || goesOn)) {
      dubTimeline = [];
      playedSegmentIds.clear();
      clearPreloadedAudios();
      mergeTimelineSegments(data.segments);
      fetchedUpToTime = Number(data.nextOffsetTime ?? video.currentTime);
      hasMoreSegments = Boolean(data.hasMore);
      lookaheadFailures = 0;
      nextLookaheadAt = 0;
      nextUnderrunPauseAt = 0;
      rememberFirstUse();

      // Resume video and start the time-lock engine together
      resumeAfterBuffering(video);
      startTimeLockEngine(videoId, video, btn);
      return;
    }

    if (data) {
      // Nothing left to dub from this position (e.g. end of video)
      stopAllDubbing(video, null);
      showError(btn, "Bu joydan keyin nutq topilmadi");
      return;
    }

    // Live audio fallback only when the server could not get any text.
    if (result.code === "NO_CAPTIONS" && !site) {
      rememberFirstUse();
      resumeAfterBuffering(video);
      startLiveAudioListening(video, btn);
      return;
    }

    stopAllDubbing(video, null);
    showResultError(btn, result);
  }

  function rememberFirstUse() {
    if (hasUsedDubbing) return;
    hasUsedDubbing = true;
    chrome.storage.local.set({ hasUsedDubbing: true }).catch(() => {});
  }

  function describeError(result) {
    switch (result && result.code) {
      case "RATE_LIMITED":
        return "Sörovlar köp. Bir daqiqadan keyin urinib köring";
      case "LIMIT_REACHED":
        return "Daqiqalar tugadi. Tariflar";
      case "RELOAD":
        return "Yangilandi. Sahifani qayta oçiş";
      case "NETWORK_ERROR":
      case "TIMEOUT":
      case "UPSTREAM_ERROR":
        return "Server bilan aloqa yöq";
      case "TRANSLATION_FAILED":
        return "Tarjima vaqtinça işlamayapti";
      case "TTS_FAILED":
        return "Ovoz yaratiş vaqtinça işlamayapti";
      default: {
        // Show the code so problems can be reported precisely.
        const detail = (result && (result.code || result.status)) || "?";
        return `Xatolik (${detail}). Qayta urinib köring`;
      }
    }
  }

  function attachVideoSyncListeners(video) {
    if (!video || video.dataset.ovozchiBound) return;
    video.dataset.ovozchiBound = "true";

    video.addEventListener("ratechange", () => {
      if (dubAudio) {
        dubAudio.playbackRate = Math.min(
          MAX_SPEECH_RATE,
          Math.max(0.75, currentFitRatio * video.playbackRate)
        );
      }
    });

    video.addEventListener("volumechange", () => {
      // The slider's value is updated just after this event.
      setTimeout(() => {
        if (dubAudio) dubAudio.volume = dubVolume(video);
      }, 60);
    });

    video.addEventListener("pause", () => {
      if (dubAudio) dubAudio.pause();
      if (isActive) scheduleUnduck(video);
    });

    video.addEventListener("play", () => {
      pausedForBuffer = false;
      if (isActive && dubAudio && !isAdPlaying()) {
        dubAudio.play().catch(() => {});
      }
    });

    // Seek handling: only re-sync when user actually scrubs >= 1.5s (ignore YouTube internal buffer seeks)
    video.addEventListener("seeked", () => {
      if (isActive && activeMode === "live-audio" && !isAdPlaying()) {
        // Queued live translations belong to the old position.
        liveEpoch += 1;
        liveAudioQueue = [];
        isPlayingLiveQueue = false;
        stopCurrentAudio();
        scheduleUnduck(video);
      }
      handleSeek(video, currentButton);
    });

    const player = getPlayerElement();
    if (player && !adObserver) {
      adObserver = new MutationObserver(() => {
        if (!isActive) return;
        if (isAdPlaying()) {
          if (dubAudio) dubAudio.pause();
          applyAudioDucking(video, false);
        } else if (dubAudio && !video.paused) {
          dubAudio.play().catch(() => {});
        }
      });
      adObserver.observe(player, {
        attributes: true,
        attributeFilter: ["class"],
      });
    }
  }

  let currentButton = null;

  function ensureFloatingButton() {
    const videoId = getVideoId();
    const existing = document.getElementById(CONTAINER_ID);

    if (!videoId) {
      if (existing) existing.remove();
      return;
    }

    const player = getPlayerElement();
    const video = getVideoElement();
    if (!player || !video) return;

    boundVideo = video;
    attachVideoSyncListeners(video);

    if (existing) return;

    const host = document.createElement("div");
    host.id = CONTAINER_ID;
    Object.assign(host.style, {
      position: "absolute",
      top: "16px",
      right: "16px",
      zIndex: "9999",
      pointerEvents: "auto",
    });
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = BUTTON_CSS;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.append(buildLogo(), document.createElement("span"));
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      // Otherwise the space key would switch dubbing instead of the video.
      if (e.detail > 0) btn.blur();
      toggleDubbing(btn);
    });
    // Keep clicks away from the player (double click means full screen there).
    for (const type of ["dblclick", "mousedown", "mouseup", "pointerdown"]) {
      host.addEventListener(type, (e) => e.stopPropagation());
    }

    root.append(style, btn);
    const hostStyle = document.createElement("style");
    hostStyle.textContent = HOST_CSS;
    host.appendChild(hostStyle);
    if (site && getComputedStyle(player).position === "static") {
      player.style.position = "relative";
    }
    player.appendChild(host);
    currentButton = btn;
    setButtonState(btn, "Ovozchi", "idle");
  }

  // The connection is back: do not wait for the next planned attempt.
  window.addEventListener("online", () => {
    if (lookaheadFailures > 0) nextLookaheadAt = 0;
  });

  let boundVideo = null;

  function onNavigate() {
    const video = boundVideo || getVideoElement();
    stopAllDubbing(video, null, { resume: false });
    cachedBrowserCaptions = [];
    const existing = document.getElementById(CONTAINER_ID);
    if (existing) existing.remove();
    setTimeout(ensureFloatingButton, 400);
  }

  window.addEventListener("yt-navigate-finish", onNavigate);

  if (site) {
    // These sites change the lesson without loading a new page.
    let shownId = getVideoId();
    setInterval(() => {
      const id = getVideoId();
      const replaced = isActive && boundVideo && !boundVideo.isConnected;
      if (id === shownId && !replaced) return;
      shownId = id;
      onNavigate();
    }, 500);

    // Only what is inside the full screen element can be seen.
    document.addEventListener("fullscreenchange", () => {
      const host = document.getElementById(CONTAINER_ID);
      const player = getPlayerElement();
      if (host && player && host.parentElement !== player) player.appendChild(host);
    });

    // The button leaves the picture when the mouse rests, like the controls.
    let stillTimer = null;
    document.addEventListener("mousemove", () => {
      const host = document.getElementById(CONTAINER_ID);
      if (!host) return;
      host.removeAttribute("data-still");
      clearTimeout(stillTimer);
      stillTimer = setTimeout(() => host.setAttribute("data-still", ""), 3000);
    }, { passive: true });

    // Players remember the volume: do not leave them with the lowered one.
    window.addEventListener("pagehide", () => applyAudioDucking(boundVideo, false));
  }

  const bodyObserver = new MutationObserver(() => {
    if (getVideoId() && !document.getElementById(CONTAINER_ID)) {
      ensureFloatingButton();
    }
  });
  bodyObserver.observe(document.body, { childList: true, subtree: true });

  // Popup settings apply to the video that is playing right now.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    if (changes.duckingVolume) {
      duckingVolume = Number(changes.duckingVolume.newValue ?? 0.15);
      if (isActive && dubAudio && !dubAudio.paused) {
        applyAudioDucking(getVideoElement(), true);
      }
    }
    if (changes.selectedVoice) {
      changeVoice(changes.selectedVoice.newValue || "edge-male");
    }
  });

  // The popup asks what this tab is doing.
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "OVOZCHI_TAB_STATE") return;
    sendResponse({
      hasVideo: Boolean(getVideoId()),
      state: isLoading ? "loading" : isActive ? "active" : "idle",
    });
  });

  chrome.storage.local
    .get({ hasUsedDubbing: false })
    .then((stored) => {
      hasUsedDubbing = Boolean(stored.hasUsedDubbing);
      if (currentButton && currentButton.dataset.mode === "idle") {
        setButtonState(currentButton, "Ovozchi", "idle");
      }
    })
    .catch(() => {});

  ensureFloatingButton();
})();
