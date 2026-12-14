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
  let selectedVoice = "elevenlabs-male";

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
  let cachedBrowserCaptions = [];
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
    btn.innerHTML = `${buildButtonIcon(mode)}<span>${label}</span>`;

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
    applyAudioDucking(video, false);
    if (btn) setButtonState(btn, "Ovozchi", "idle");
  }

  /**
   * Fetches a batch of dubbed segments starting from `fromTime`
   * (works identically for YouTube captions and Groq Whisper server transcripts).
   */
  function fetchDubBatch(
    videoId,
    video,
    fromTime,
    includeCaptions = false,
    maxSegments = LOOKAHEAD_BATCH_SEGMENTS
  ) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        {
          type: "OVOZCHI_REQUEST_DUB",
          videoId,
          videoTitle: getVideoTitle(),
          currentTime: fromTime,
          playbackRate: video.playbackRate,
          maxSegments,
          captions: includeCaptions ? cachedBrowserCaptions : undefined,
          voice: selectedVoice,
        },
        (response) => {
          if (chrome.runtime.lastError || !response || !response.ok) {
            resolve(null);
            return;
          }
          resolve(response.data);
        }
      );
    });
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

    const applyFitRate = () => {
      if (!audio.duration || !Number.isFinite(audio.duration)) {
        currentFitRatio = 1.0;
        audio.playbackRate = video.playbackRate;
        return;
      }
      const remainingSlot = Math.max(1.0, seg.end - video.currentTime);
      currentFitRatio = Math.min(1.45, Math.max(1.0, audio.duration / remainingSlot));
      audio.playbackRate = Math.min(2.0, Math.max(0.75, currentFitRatio * video.playbackRate));
    };

    const clearActive = () => {
      if (currentSegmentId === seg.id) {
        currentSegmentId = null;
        currentFitRatio = 1.0;
        dubAudio = null;
      }
    };

    audio.addEventListener("loadedmetadata", applyFitRate, { once: true });
    audio.addEventListener("playing", applyFitRate, { once: true });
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

  /**
   * Starts the 0ms Time-Lock Sync Loop + Lookahead Pre-fetching + Hard Catch-up.
   */
  function startTimeLockEngine(videoId, video, btn) {
    activeMode = "timelock";
    lastSyncTime = video.currentTime;
    setButtonState(btn, "Ovozchi • Sinxron", "active");

    if (syncInterval) clearInterval(syncInterval);
    syncInterval = setInterval(async () => {
      if (!isActive || activeMode !== "timelock") return;
      if (video.paused || isAdPlaying()) return;

      const now = video.currentTime;
      lastSyncTime = now;

      // 1. Hard Catch-up: if current segment overran > 0.45s into the next slot, cut to next immediately
      if (currentSegmentId) {
        const overdueNext = dubTimeline.find(
          (seg) =>
            !playedSegmentIds.has(seg.id) &&
            now >= seg.start + 0.45 &&
            now < seg.end - 0.3
        );
        if (overdueNext) {
          playTimeLockedSegment(overdueNext, video);
        }
      } else {
        // 2. Trigger exact segment matching video.currentTime
        const match = dubTimeline.find(
          (seg) =>
            !playedSegmentIds.has(seg.id) &&
            now >= seg.start - 0.15 &&
            now < seg.end - 0.25
        );
        if (match) {
          playTimeLockedSegment(match, video);
        }
      }

      // 3. Lookahead Pre-fetch: silently fetch next 5 segments well before buffer runs out
      if (
        hasMoreSegments &&
        !isFetchingAhead &&
        fetchedUpToTime - now <= LOOKAHEAD_SECONDS
      ) {
        isFetchingAhead = true;
        const data = await fetchDubBatch(
          videoId,
          video,
          fetchedUpToTime,
          false,
          LOOKAHEAD_BATCH_SEGMENTS
        );
        isFetchingAhead = false;

        if (!isActive || activeMode !== "timelock") return;
        if (data && Array.isArray(data.segments) && data.segments.length > 0) {
          mergeTimelineSegments(data.segments);
          const nextOffset = Number(data.nextOffsetTime ?? fetchedUpToTime);
          if (nextOffset > fetchedUpToTime + 0.1) {
            fetchedUpToTime = nextOffset;
            hasMoreSegments = Boolean(data.hasMore);
          } else {
            hasMoreSegments = false;
          }
        } else {
          hasMoreSegments = false;
        }
      }
    }, 80);
  }

  // --- Tier 3 Fallback: Live Web Audio + VAD (only if no captions AND no GROQ_API_KEY) ---

  function enqueueLiveAudio(audioSrc, video) {
    if (!audioSrc || !isActive) return;
    liveAudioQueue.push(audioSrc);
    if (!isPlayingLiveQueue) {
      playNextLiveInQueue(video);
    }
  }

  function playNextLiveInQueue(video) {
    if (!isActive || !liveAudioQueue.length) {
      isPlayingLiveQueue = false;
      return;
    }
    isPlayingLiveQueue = true;
    const src = liveAudioQueue.shift();
    dubAudio = new Audio(src);
    dubAudio.playbackRate = video ? video.playbackRate : 1;
    dubAudio.addEventListener("ended", () => playNextLiveInQueue(video), {
      once: true,
    });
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
      setButtonState(btn, "Xato: Audio oqim yo'q", "error");
      setTimeout(() => setButtonState(btn, "Ovozchi", "idle"), 4000);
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
        setButtonState(btn, "Xato: MediaRecorder", "error");
        return;
      }

      activeRecorder = recorder;
      const startedAt = Date.now();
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
              if (res && res.ok && res.data?.audioDataUrl) {
                enqueueLiveAudio(res.data.audioDataUrl, video);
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

  async function extractBrowserCaptions(videoId) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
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

      const merged = [];
      let cur = null;
      for (const seg of raw) {
        if (!cur) {
          cur = { ...seg };
        } else if (Math.max(cur.end, seg.end) - cur.start <= 5 && cur.text.length < 135) {
          cur.end = Math.max(cur.end, seg.end);
          cur.text = `${cur.text} ${seg.text}`.trim();
        } else {
          merged.push(cur);
          cur = { ...seg };
        }
      }
      if (cur) merged.push(cur);
      return merged;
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
      selectedVoice: "elevenlabs-male",
    });
    duckingVolume = Number(stored.duckingVolume ?? 0.15);
    selectedVoice = stored.selectedVoice || "elevenlabs-male";

    ensureAudioGraph(video);

    // Smart Pause-on-Start: briefly pause while buffering the first synced batch
    const wasPlaying = !video.paused;
    if (wasPlaying) {
      video.pause();
    }
    setButtonState(btn, "Buferlanmoqda...", "loading");

    // Try browser captions first, then pass to /api/dub (which also handles Groq Whisper!)
    cachedBrowserCaptions = await extractBrowserCaptions(videoId);
    const data = await fetchDubBatch(
      videoId,
      video,
      video.currentTime,
      true,
      INITIAL_BATCH_SEGMENTS
    );

    isLoading = false;
    if (!isActive) return;

    if (!isAdPlaying()) {
      applyAudioDucking(video, true);
    }

    if (data && Array.isArray(data.segments) && data.segments.length > 0) {
      dubTimeline = [];
      playedSegmentIds.clear();
      clearPreloadedAudios();
      mergeTimelineSegments(data.segments);
      fetchedUpToTime = Number(data.nextOffsetTime ?? video.currentTime);
      hasMoreSegments = Boolean(data.hasMore);

      // Resume video and start exact 0ms Time-Lock engine together!
      if (wasPlaying) {
        video.play().catch(() => {});
      }
      startTimeLockEngine(videoId, video, btn);
      return;
    }

    // Tier 3 Fallback: if no captions AND no GROQ_API_KEY configured on server
    if (wasPlaying) {
      video.play().catch(() => {});
    }
    startLiveAudioListening(video, btn);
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
    });

    video.addEventListener("play", () => {
      if (isActive && dubAudio && !isAdPlaying()) {
        dubAudio.play().catch(() => {});
      }
    });

    // Seek handling: only re-sync when user actually scrubs >= 1.5s (ignore YouTube internal buffer seeks)
    video.addEventListener("seeked", async () => {
      if (!isActive || activeMode !== "timelock") return;
      const videoId = getVideoId();
      if (!videoId) return;

      const targetTime = video.currentTime;
      if (Math.abs(targetTime - lastSyncTime) < 1.5) return;
      lastSyncTime = targetTime;

      stopCurrentAudio();

      // Clear played markers for segments at/after the manual seek position
      for (const seg of dubTimeline) {
        if (seg.end >= targetTime) {
          playedSegmentIds.delete(seg.id);
        }
      }

      // If user jumped beyond our buffered timeline, fetch from new position immediately
      const hasMatch = dubTimeline.some(
        (s) => targetTime >= s.start - 0.5 && targetTime < s.end
      );
      if (!hasMatch && !isFetchingAhead) {
        isFetchingAhead = true;
        const data = await fetchDubBatch(videoId, video, targetTime, false);
        isFetchingAhead = false;
        if (
          isActive &&
          activeMode === "timelock" &&
          data &&
          Array.isArray(data.segments) &&
          data.segments.length > 0
        ) {
          mergeTimelineSegments(data.segments);
          fetchedUpToTime = Math.max(
            fetchedUpToTime,
            Number(data.nextOffsetTime ?? targetTime)
          );
          hasMoreSegments = Boolean(data.hasMore);
        }
      }
    });

    const player = getPlayerElement();
    if (player && !adObserver) {
      adObserver = new MutationObserver(() => {
        if (!isActive) return;
        if (isAdPlaying()) {
          if (dubAudio) dubAudio.pause();
          applyAudioDucking(video, false);
        } else {
          applyAudioDucking(video, true);
          if (dubAudio && !video.paused) dubAudio.play().catch(() => {});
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
