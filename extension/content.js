(() => {
  const CONTAINER_ID = "ovozchi-floating-root";

  // Silence-based VAD chunking boundaries (fallback mode only)
  const MIN_CHUNK_MS = 3500;
  const MAX_CHUNK_MS = 9500;
  const SILENCE_HOLD_MS = 350;
  const SILENCE_RMS_THRESHOLD = 0.022;

  // Lookahead pre-fetch threshold (seconds before buffered timeline runs out)
  const LOOKAHEAD_SECONDS = 20;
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
  let audioCtx = null;
  let mediaSource = null;
  let speakerGain = null;
  let captureDest = null;
  let analyser = null;
  let boundVideoRef = null;

  // VAD & MediaRecorder state (fallback mode)
  let activeRecorder = null;
  let vadInterval = null;
  let retryTimer = null;
  let adObserver = null;

  function getVideoId() {
    const params = new URLSearchParams(window.location.search);
    return params.get("v");
  }

  function getVideoTitle() {
    const heading = document.querySelector(
      "h1.ytd-watch-metadata yt-formatted-string"
    );
    return (heading?.textContent || document.title || "").trim();
  }

  function getVideoElement() {
    return document.querySelector("video.html5-main-video");
  }

  function getPlayerElement() {
    return document.querySelector(".html5-video-player");
  }

  function isAdPlaying() {
    const player = getPlayerElement();
    return Boolean(player && player.classList.contains("ad-showing"));
  }

  function ensureAudioGraph(video) {
    if (!video) return false;
    if (boundVideoRef === video && audioCtx && speakerGain && captureDest) {
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return true;
    }

    try {
      const AudioContextCtor =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return false;

      audioCtx = new AudioContextCtor();
      mediaSource = audioCtx.createMediaElementSource(video);

      speakerGain = audioCtx.createGain();
      speakerGain.gain.value = 1.0;
      mediaSource.connect(speakerGain);
      speakerGain.connect(audioCtx.destination);

      captureDest = audioCtx.createMediaStreamDestination();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      mediaSource.connect(analyser);
      mediaSource.connect(captureDest);

      boundVideoRef = video;
      return true;
    } catch {
      return false;
    }
  }

  function applyAudioDucking(video, enable) {
    if (!video) return;
    if (speakerGain && audioCtx && boundVideoRef === video) {
      const target = enable ? duckingVolume : 1.0;
      speakerGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.08);
      return;
    }
    video.volume = enable ? Math.max(0.15, duckingVolume) : 1.0;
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

  function showError(btn, message) {
    if (!btn) return;
    setButtonState(btn, message, "error");
    if (errorResetTimer) clearTimeout(errorResetTimer);
    errorResetTimer = setTimeout(() => {
      errorResetTimer = null;
      if (!isActive) setButtonState(btn, "Ovozchi", "idle");
    }, 5000);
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

  function buildButtonIcon(mode) {
    const barColor = mode === "error" ? "#FECACA" : "#FFFFFF";
    const badgeBg = mode === "active" ? "rgba(255,255,255,0.18)" : mode === "error" ? "rgba(248,113,113,0.2)" : "#309B42";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="18" height="18" style="flex-shrink:0;display:block;"><rect x="1" y="1" width="62" height="62" rx="16" fill="${badgeBg}"/><rect x="17" y="15" width="7.5" height="34" rx="3.75" fill="${barColor}"/><rect x="28" y="21" width="7.5" height="22" rx="3.75" fill="${barColor}"/><rect x="39" y="26" width="7.5" height="12" rx="3.75" fill="${barColor}"/></svg>`;
  }

  function setButtonState(btn, label, mode = "idle") {
    if (!btn) return;
    btn.innerHTML = buildButtonIcon(mode);
    const labelEl = document.createElement("span");
    labelEl.textContent = label;
    btn.appendChild(labelEl);
    btn.title = mode === "error" ? label : "";

    if (mode === "active") {
      btn.style.background = "#309B42";
      btn.style.color = "#FFFFFF";
      btn.style.borderColor = "rgba(90, 210, 110, 0.6)";
      btn.style.boxShadow = "0 4px 20px rgba(48, 155, 66, 0.45)";
    } else if (mode === "loading") {
      btn.style.background = "rgba(15, 23, 18, 0.92)";
      btn.style.color = "#E4E4E7";
      btn.style.borderColor = "rgba(48, 155, 66, 0.45)";
      btn.style.boxShadow = "0 4px 16px rgba(0,0,0,0.45)";
    } else if (mode === "error") {
      btn.style.background = "rgba(127, 29, 29, 0.92)";
      btn.style.color = "#FECACA";
      btn.style.borderColor = "rgba(248, 113, 113, 0.5)";
      btn.style.boxShadow = "0 4px 16px rgba(0,0,0,0.45)";
    } else {
      btn.style.background = "rgba(9, 9, 11, 0.88)";
      btn.style.color = "#FAFAFA";
      btn.style.borderColor = "rgba(48, 155, 66, 0.4)";
      btn.style.boxShadow = "0 4px 18px rgba(0,0,0,0.45)";
    }
  }

  function stopCurrentAudio() {
    if (dubAudio) {
      dubAudio.pause();
      dubAudio.src = "";
      dubAudio = null;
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

  function stopAllDubbing(video, btn) {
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
      captions = remaining.slice(0, maxSegments);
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

    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        {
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
        },
        (response) => {
          if (chrome.runtime.lastError || !response) {
            resolve({
              ok: false,
              code: "NETWORK_ERROR",
              error: "Kengaytma serverga ulana olmadi.",
            });
            return;
          }
          resolve(response);
        }
      );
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
      audio.playbackRate = Math.min(2.0, Math.max(0.75, currentFitRatio * video.playbackRate));
    };

    const clearActive = () => {
      if (currentSegmentId === seg.id) {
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
      audio.play().catch(clearActive);
    }
  }

  // Bumped on every seek, so responses requested before the seek are ignored.
  let timelineEpoch = 0;
  // Set after a seek into an unbuffered part: the video waits for dubbing.
  let seekBuffering = null; // { pausedByUs: boolean, until: number } | null
  const SEEK_BUFFER_MAX_MS = 15000;

  function finishSeekBuffering(video, btn) {
    if (!seekBuffering) return;
    const { pausedByUs } = seekBuffering;
    seekBuffering = null;
    setButtonState(btn, "Ovozchi • Sinxron", "active");
    if (pausedByUs && video.paused) video.play().catch(() => {});
  }

  /**
   * Starts the time-lock sync loop: plays each dubbed segment in its exact
   * video slot and keeps fetching ahead of the playhead.
   */
  function startTimeLockEngine(videoId, video, btn) {
    activeMode = "timelock";
    lastSyncTime = video.currentTime;
    setButtonState(btn, "Ovozchi • Sinxron", "active");

    if (syncInterval) clearInterval(syncInterval);
    syncInterval = setInterval(async () => {
      if (!isActive || activeMode !== "timelock") return;

      const now = video.currentTime;
      const playing = !video.paused && !isAdPlaying();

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
        fromTime - now <= LOOKAHEAD_SECONDS
      ) {
        const epoch = timelineEpoch;
        isFetchingAhead = true;
        const result = await fetchDubBatch(
          videoId,
          video,
          fromTime,
          seekBuffering ? INITIAL_BATCH_SEGMENTS : LOOKAHEAD_BATCH_SEGMENTS
        );
        if (epoch !== timelineEpoch) return; // user seeked meanwhile
        isFetchingAhead = false;

        if (!isActive || activeMode !== "timelock") return;

        if (!result.ok && result.code === "LIMIT_REACHED") {
          // Daily/monthly minutes are used up: stop and say why.
          stopAllDubbing(video, null);
          showError(btn, describeError(result));
          return;
        }

        if (!result.ok) {
          // Temporary failure: retry later instead of stopping dubbing.
          lookaheadFailures += 1;
          const delay = Math.min(30000, 2000 * 2 ** (lookaheadFailures - 1));
          nextLookaheadAt = Date.now() + delay;
          if (lookaheadFailures >= 3) {
            setButtonState(btn, "Ovozchi • Qayta ulanmoqda...", "loading");
          }
          return;
        }

        if (lookaheadFailures >= 3 && !seekBuffering) {
          setButtonState(btn, "Ovozchi • Sinxron", "active");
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
    if (!isActive || activeMode !== "timelock") return;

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
      return;
    }

    fetchedUpToTime = targetTime;
    const pausedByUs = !video.paused;
    if (pausedByUs) video.pause();
    seekBuffering = { pausedByUs, until: Date.now() + SEEK_BUFFER_MAX_MS };
    setButtonState(btn, "Buferlanmoqda...", "loading");
  }

  // --- Tier 3 Fallback: Live Web Audio + VAD (only if no captions AND no GROQ_API_KEY) ---

  // Live mode is always a few seconds behind; these limits stop the delay
  // from growing over time.
  const LIVE_MAX_LAG_SECONDS = 14;
  const LIVE_MAX_RATE = 1.5;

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
    dubAudio = new Audio(item.src);
    // Speed up when items are waiting, so the queue catches up.
    const catchUp = Math.min(LIVE_MAX_RATE, 1 + 0.15 * liveAudioQueue.length);
    dubAudio.playbackRate = Math.min(
      2,
      (video ? video.playbackRate : 1) * catchUp
    );
    dubAudio.addEventListener("playing", () => duckWhileSpeaking(video));
    dubAudio.addEventListener(
      "ended",
      () => {
        scheduleUnduck(video);
        playNextLiveInQueue(video);
      },
      { once: true }
    );
    if (video && !video.paused && !isAdPlaying()) {
      dubAudio.play().catch(() => playNextLiveInQueue(video));
    } else {
      isPlayingLiveQueue = false;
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
    const graphReady = ensureAudioGraph(video);
    const stream =
      graphReady && captureDest
        ? captureDest.stream
        : typeof video.captureStream === "function"
          ? new MediaStream(video.captureStream().getAudioTracks())
          : null;

    if (!stream || !stream.getAudioTracks().length) {
      stopAllDubbing(video, btn);
      showError(btn, "Xato: Audio oqim yo'q");
      return;
    }

    const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/webm";

    setButtonState(btn, "Ovozchi • Jonli tahlil", "active");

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
        showError(btn, "Xato: MediaRecorder");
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
        if (blob.size < 1800) return;

        try {
          const audioBase64 = await blobToBase64(blob);
          chrome.runtime.sendMessage(
            {
              type: "OVOZCHI_DUB_AUDIO",
              audioBase64,
              mimeType: preferredMime,
              videoTitle: getVideoTitle(),
              voice: selectedVoice,
            },
            (res) => {
              if (!isActive || activeMode !== "live-audio") return;
              if (res && res.code === "LIMIT_REACHED") {
                showError(btn, describeError(res));
                stopAllDubbing(video, null);
                return;
              }
              if (res && res.code === "RATE_LIMITED") {
                showError(btn, "Limit: birozdan keyin urinib ko'ring");
                stopAllDubbing(video, null);
                return;
              }
              if (res && res.ok && res.data?.audioDataUrl) {
                enqueueLiveAudio(res.data.audioDataUrl, video, chunkVideoTime);
              }
            }
          );
        } catch {}
      };

      recorder.start();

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
  const SENTENCE_END_RE = /[.!?\u2026][\u201d"')\]]*$/;
  const CLAUSE_END_RE = /[,;:\u2014-]$/;
  const MERGE_MAX_SECONDS = 9;
  const MERGE_MAX_CHARS = 220;
  const MERGE_MIN_SECONDS = 1.2;
  const UNPUNCTUATED_TARGET_SECONDS = 5;
  const PAUSE_GAP_SECONDS = 0.4;

  function captionWords(raw) {
    const words = [];
    raw.forEach((seg, lineIdx) => {
      const parts = seg.text.split(/\s+/).filter(Boolean);
      const total = parts.reduce((n, w) => n + w.length + 1, 0) || 1;
      const span = Math.max(0.1, seg.end - seg.start);
      const next = raw[lineIdx + 1];
      let offset = 0;
      parts.forEach((word, i) => {
        const start = seg.start + (offset / total) * span;
        offset += word.length + 1;
        words.push({
          word,
          start,
          end: seg.start + (offset / total) * span,
          // Pause after this word (only known at caption line ends).
          gapAfter:
            i === parts.length - 1 && next ? next.start - seg.end : 0,
        });
      });
    });
    return words;
  }

  function mergeRawCaptions(raw) {
    const punctuated =
      raw.length > 0 &&
      raw.filter((seg) => /[.!?\u2026]/.test(seg.text)).length / raw.length > 0.15;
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
        ? SENTENCE_END_RE.test(w.word) && duration >= MERGE_MIN_SECONDS
        : duration >= UNPUNCTUATED_TARGET_SECONDS && w.gapAfter >= PAUSE_GAP_SECONDS;

      if (boundary) {
        flush(idx);
      } else if (duration > MERGE_MAX_SECONDS || chars > MERGE_MAX_CHARS) {
        // Too long: cut at the last comma if there is one, else here.
        flush(lastClauseIdx > 0 ? lastClauseIdx : idx);
      }
    }
    if (cur && cur.words.length) flush(cur.words.length - 1);
    return merged;
  }

  /** Parses a timedtext body in json3 or srv3/XML format. */
  function parseTimedText(body) {
    const raw = [];
    const trimmed = body.trim();

    if (trimmed.startsWith("{")) {
      const json = JSON.parse(trimmed);
      for (const ev of json.events || []) {
        if (!ev.segs || typeof ev.tStartMs !== "number") continue;
        const text = ev.segs
          .map((s) => s.utf8 || "")
          .join("")
          .replace(/\s+/g, " ")
          .trim();
        if (!text) continue;
        const start = ev.tStartMs / 1000;
        raw.push({ start, end: start + (ev.dDurationMs || 2500) / 1000, text });
      }
    } else if (trimmed.startsWith("<")) {
      const doc = new DOMParser().parseFromString(trimmed, "text/xml");
      // srv3: <p t="ms" d="ms">, srv1: <text start="s" dur="s">
      for (const p of doc.querySelectorAll("p")) {
        const text = (p.textContent || "").replace(/\s+/g, " ").trim();
        const t = Number(p.getAttribute("t"));
        if (!text || !Number.isFinite(t)) continue;
        const d = Number(p.getAttribute("d")) || 2500;
        raw.push({ start: t / 1000, end: (t + d) / 1000, text });
      }
      for (const node of doc.querySelectorAll("text")) {
        const text = (node.textContent || "").replace(/\s+/g, " ").trim();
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
      if (!videoId) return;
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

      const json = JSON.parse(textBody);
      const raw = [];
      for (const ev of json.events || []) {
        if (!ev.segs || typeof ev.tStartMs !== "number") continue;
        const text = ev.segs
          .map((s) => s.utf8 || "")
          .join("")
          .replace(/\s+/g, " ")
          .trim();
        if (!text) continue;
        const start = ev.tStartMs / 1000;
        const end = start + (ev.dDurationMs || 2500) / 1000;
        raw.push({ start, end, text });
      }

      return mergeRawCaptions(raw);
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  async function toggleDubbing(btn) {
    if (isLoading) return;
    const video = getVideoElement();
    const videoId = getVideoId();
    if (!video || !videoId) return;

    if (isActive) {
      stopAllDubbing(video, btn);
      return;
    }

    isActive = true;
    isLoading = true;

    const stored = await chrome.storage.sync.get({
      duckingVolume: 0.15,
      selectedVoice: "edge-male",
    });
    duckingVolume = Number(stored.duckingVolume ?? 0.15);
    selectedVoice = stored.selectedVoice || "edge-male";

    ensureAudioGraph(video);

    // Smart Pause-on-Start: briefly pause while buffering the first synced batch
    const wasPlaying = !video.paused;
    if (wasPlaying) {
      video.pause();
    }
    setButtonState(btn, "Buferlanmoqda...", "loading");

    // Read captions in the browser first; the server finds them itself otherwise
    cachedBrowserCaptions = await getCaptionsForVideo(videoId);
    const result = await fetchDubBatch(
      videoId,
      video,
      video.currentTime,
      INITIAL_BATCH_SEGMENTS
    );

    isLoading = false;
    if (!isActive) return;

    const data = result.ok ? result.data || {} : null;

    if (data && Array.isArray(data.segments) && data.segments.length > 0) {
      dubTimeline = [];
      playedSegmentIds.clear();
      clearPreloadedAudios();
      mergeTimelineSegments(data.segments);
      fetchedUpToTime = Number(data.nextOffsetTime ?? video.currentTime);
      hasMoreSegments = Boolean(data.hasMore);
      lookaheadFailures = 0;
      nextLookaheadAt = 0;

      // Resume video and start the time-lock engine together
      if (wasPlaying) {
        video.play().catch(() => {});
      }
      startTimeLockEngine(videoId, video, btn);
      return;
    }

    if (data) {
      // Nothing left to dub from this position (e.g. end of video)
      stopAllDubbing(video, null);
      if (wasPlaying) video.play().catch(() => {});
      showError(btn, "Bu joydan keyin nutq topilmadi");
      return;
    }

    // Live audio fallback only when the server could not get any text.
    if (result.code === "NO_CAPTIONS") {
      if (wasPlaying) {
        video.play().catch(() => {});
      }
      startLiveAudioListening(video, btn);
      return;
    }

    stopAllDubbing(video, null);
    if (wasPlaying) video.play().catch(() => {});
    showError(btn, describeError(result));
  }

  function describeError(result) {
    switch (result && result.code) {
      case "RATE_LIMITED":
        return "Limit: birozdan keyin urinib ko'ring";
      case "LIMIT_REACHED":
        return "Bugungi daqiqalar tugadi • ovozchi.uz/narxlar";
      case "NETWORK_ERROR":
      case "TIMEOUT":
        return "Server bilan aloqa yo'q";
      case "TRANSLATION_FAILED":
        return "Tarjima vaqtincha ishlamayapti";
      case "TTS_FAILED":
        return "Ovoz yaratish vaqtincha ishlamayapti";
      default: {
        // Show the code so problems can be reported precisely.
        const detail = (result && (result.code || result.status)) || "?";
        return `Xatolik (${detail}). Qayta urinib ko'ring`;
      }
    }
  }

  function attachVideoSyncListeners(video) {
    if (!video || video.dataset.ovozchiBound) return;
    video.dataset.ovozchiBound = "true";

    video.addEventListener("ratechange", () => {
      if (dubAudio) {
        dubAudio.playbackRate = Math.min(
          2.0,
          Math.max(0.75, currentFitRatio * video.playbackRate)
        );
      }
    });

    video.addEventListener("pause", () => {
      if (dubAudio) dubAudio.pause();
      if (isActive) scheduleUnduck(video);
    });

    video.addEventListener("play", () => {
      if (isActive && dubAudio && !isAdPlaying()) {
        dubAudio.play().catch(() => {});
      }
    });

    // Seek handling: only re-sync when user actually scrubs >= 1.5s (ignore YouTube internal buffer seeks)
    video.addEventListener("seeked", () => {
      handleSeek(video, document.querySelector(`#${CONTAINER_ID} button`));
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

    attachVideoSyncListeners(video);

    if (existing) return;

    const wrapper = document.createElement("div");
    wrapper.id = CONTAINER_ID;
    Object.assign(wrapper.style, {
      position: "absolute",
      top: "16px",
      right: "16px",
      zIndex: "9999",
      pointerEvents: "auto",
    });

    const btn = document.createElement("button");
    btn.type = "button";
    Object.assign(btn.style, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "7px",
      height: "36px",
      padding: "0 14px 0 9px",
      borderRadius: "9999px",
      border: "1px solid rgba(48, 155, 66, 0.4)",
      fontSize: "12px",
      fontWeight: "600",
      letterSpacing: "-0.01em",
      fontFamily: "system-ui, -apple-system, sans-serif",
      cursor: "pointer",
      transition: "all 0.2s ease",
      backdropFilter: "blur(12px)",
    });

    setButtonState(btn, "Ovozchi", "idle");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleDubbing(btn);
    });

    wrapper.appendChild(btn);
    player.appendChild(wrapper);
  }

  window.addEventListener("yt-navigate-finish", () => {
    const video = getVideoElement();
    stopAllDubbing(video, null);
    cachedBrowserCaptions = [];
    const existing = document.getElementById(CONTAINER_ID);
    if (existing) existing.remove();
    setTimeout(ensureFloatingButton, 400);
  });

  const bodyObserver = new MutationObserver(() => {
    if (getVideoId() && !document.getElementById(CONTAINER_ID)) {
      ensureFloatingButton();
    }
  });
  bodyObserver.observe(document.body, { childList: true, subtree: true });

  ensureFloatingButton();
})();
