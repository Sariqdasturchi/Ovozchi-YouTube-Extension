// Video sites other than YouTube. Runs just before content.js and gives it
// what differs per site: the video's id, title, player and subtitles.
// Only sites whose videos come with subtitles are here.
(() => {
  const lastPart = (re) => (url) => url.pathname.match(re)?.[1] || null;

  // The id names the lesson, not the page: it stays the same between visits.
  const SITES = [
    {
      name: "coursera",
      host: /(^|\.)coursera\.org$/,
      // Inside a course, or the open preview page of a lecture.
      id: lastPart(/^\/(?:learn\/[^/]+\/lecture|lecture\/[^/]+)\/([\w-]+)/),
    },
    {
      name: "udemy",
      host: /(^|\.)udemy\.com$/,
      id: lastPart(/\/learn\/lecture\/(\d+)/),
    },
    { name: "ted", host: /(^|\.)ted\.com$/, id: lastPart(/^\/talks\/([\w-]+)/) },
    {
      name: "vimeo",
      host: /(^|\.)vimeo\.com$/,
      id: lastPart(/^\/(?:[\w-]+\/)*?(\d{5,})(?:\/|$)/),
    },
  ];

  const site = SITES.find((s) => s.host.test(window.location.hostname));
  if (!site) return;

  const CAPTIONS_WAIT_MS = 6000;

  function videoId() {
    const id = site.id(new URL(window.location.href));
    return id ? `${site.name}:${id.slice(0, 100)}` : null;
  }

  /** The biggest video on the page: previews and backgrounds are smaller. */
  function video() {
    let best = null;
    let bestArea = 200 * 100;
    for (const el of document.querySelectorAll("video")) {
      const { width, height } = el.getBoundingClientRect();
      if (width * height > bestArea) {
        best = el;
        bestArea = width * height;
      }
    }
    return best;
  }

  /** The outermost box of the player: it also holds the controls. */
  function player() {
    const el = video();
    if (!el) return null;
    const full = document.fullscreenElement;
    if (full && full !== el && full.contains(el)) return full;
    const size = el.getBoundingClientRect();
    let box = el.parentElement;
    for (let up = box; up && up !== document.body; up = up.parentElement) {
      const r = up.getBoundingClientRect();
      if (r.width > size.width * 1.1 || r.height > size.height * 1.25) break;
      box = up;
    }
    return box;
  }

  function title() {
    const heading = document.querySelector("h1")?.textContent?.trim();
    return (heading || document.title || "")
      .replace(/\s*[|-]\s*(?:Coursera|Udemy|TED(?: Talk)?|Vimeo)\s*$/i, "")
      .trim();
  }

  function plainText(text) {
    return String(text)
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&(?:lrm|rlm);/g, "")
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
  }

  function seconds(stamp) {
    return stamp.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
  }

  function parseVtt(body) {
    const cues = [];
    for (const block of body.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
      const lines = block.split("\n");
      const at = lines.findIndex((line) => line.includes("-->"));
      if (at < 0) continue;
      const time = lines[at].match(/([\d:.]+)\s*-->\s*([\d:.]+)/);
      const text = plainText(lines.slice(at + 1).join(" "));
      if (!time || !text) continue;
      cues.push({ start: seconds(time[1]), end: seconds(time[2]), text });
    }
    return cues;
  }

  /** Whether the lines are for this video, and for most of it. */
  function covers(cues, el) {
    if (!cues.length) return false;
    const end = cues[cues.length - 1].end;
    if (!Number.isFinite(el.duration)) return true;
    return end >= el.duration * 0.5 && end <= el.duration + 10;
  }

  const ENGLISH_RE = /\b(?:the|and|you|that|this|is|of|to)\b/gi;
  function looksEnglish(cues) {
    const text = cues.slice(0, 60).map((c) => c.text).join(" ");
    return (text.match(ENGLISH_RE) || []).length > text.split(" ").length * 0.08;
  }

  function pickTrack(tracks) {
    const usable = tracks.filter((t) => t.kind === "subtitles" || t.kind === "captions");
    const by = (code) => usable.find((t) => (t.language || "").toLowerCase().startsWith(code));
    return by("en") || by("ru") || usable[0] || null;
  }

  /** Lines of the subtitle track that belongs to the video element itself. */
  function trackCues(track) {
    return [...(track.cues || [])]
      .map((cue) => ({ start: cue.startTime, end: cue.endTime, text: plainText(cue.text || "") }))
      .filter((cue) => cue.text);
  }

  let files = [];
  window.addEventListener("message", (event) => {
    if (event.source !== window || event.data?.source !== "ovozchi-hook") return;
    if (event.data.type === "VTT_FILES" && Array.isArray(event.data.files)) {
      files = event.data.files.map(String);
    }
  });

  /** Subtitle lines of the video: [{ start, end, text }], empty if none. */
  async function captions() {
    const el = video();
    if (!el) return [];
    const changed = []; // [track, the viewer's own mode]
    const until = Date.now() + CAPTIONS_WAIT_MS;
    let parsedFrom = null;
    let parsed = [];
    try {
      while (Date.now() < until) {
        const track = pickTrack([...el.textTracks]);
        if (track) {
          // The browser loads the lines of a track only when it is in use.
          if (track.mode === "disabled") {
            changed.push([track, track.mode]);
            track.mode = "hidden";
          }
          const cues = trackCues(track);
          if (covers(cues, el)) return cues;
        }

        window.postMessage(
          { source: "ovozchi-content", type: "LIST_VTT" },
          window.location.origin
        );
        await new Promise((resolve) => setTimeout(resolve, 150));
        if (files.join().length !== parsedFrom) {
          parsedFrom = files.join().length;
          parsed = files.map(parseVtt).reverse(); // newest first
        }
        const fitting = parsed.filter((cues) => covers(cues, el));
        const best = fitting.find(looksEnglish) || fitting[0];
        if (best) return best;
      }
      return [];
    } finally {
      for (const [track, mode] of changed) track.mode = mode;
    }
  }

  globalThis.__ovozchiSite = { videoId, video, player, title, captions };
})();
