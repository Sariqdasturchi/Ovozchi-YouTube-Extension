"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  Maximize,
  Pause,
  Settings,
  SkipForward,
  Subtitles,
  Volume1,
  Volume2,
} from "lucide-react";

/**
 * Bosh sahifadagi jonli demo: kengaytma YouTube pleyerida qanday
 * ishlashini ko'rsatadi. Tugma ko'rinishi va holat matnlari
 * extension/content.js dagi haqiqiy tugma bilan bir xil.
 */

type Phase = "idle" | "click" | "loading" | "active";

const LINES = [
  {
    en: "Caching audio chunks at the edge keeps playback perfectly synced.",
    uz: "Audio bo‘laklarni edge keshda saqlash ovozni video bilan aniq sinxron ushlab turadi.",
  },
  {
    en: "First, the server splits the transcript into short segments.",
    uz: "Avval server transkriptni qisqa bo‘laklarga ajratadi.",
  },
  {
    en: "Each segment is translated and voiced before you reach it.",
    uz: "Har bir bo‘lak siz unga yetib kelguningizcha tarjima qilinib, ovozlashtiriladi.",
  },
];

// Ssenariy davomiyligi (ms)
const IDLE_MS = 2600;
const CLICK_MS = 700;
const LOADING_MS = 1500;
const LINE_MS = 3400;

// VS Code (Dark+) ranglari bilan kod
const K = "text-[#C586C0]"; // import/await/if/return
const D = "text-[#569CD6]"; // const/async/function
const F = "text-[#DCDCAA]"; // funksiya nomlari
const V = "text-[#9CDCFE]"; // o'zgaruvchilar
const T = "text-[#4EC9B0]"; // turlar
const S = "text-[#CE9178]"; // satrlar
const C = "text-[#6A9955]"; // izohlar
const P = "text-[#D4D4D4]"; // qolganlari

const CODE: [string, string][][] = [
  [[K, "import"], [P, " { "], [V, "edge"], [P, " } "], [K, "from"], [S, " \"./edge\""], [P, ";"]],
  [],
  [[C, "// Audio bo‘laklarini edge keshda saqlaymiz"]],
  [[K, "export"], [D, " async function"], [F, " getChunk"], [P, "("], [V, "id"], [P, ": "], [T, "string"], [P, ") {"]],
  [[D, "  const"], [V, " cached"], [P, " = "], [K, "await"], [V, " edge"], [P, "."], [F, "get"], [P, "("], [V, "id"], [P, ");"]],
  [[K, "  if"], [P, " ("], [V, "cached"], [P, ") "], [K, "return"], [V, " cached"], [P, ";"]],
  [],
  [[D, "  const"], [V, " audio"], [P, " = "], [K, "await"], [F, " synthesize"], [P, "("], [V, "id"], [P, ");"]],
  [[K, "  await"], [V, " edge"], [P, "."], [F, "put"], [P, "("], [V, "id"], [P, ", "], [V, "audio"], [P, ", { "], [V, "ttl"], [P, ": "], ["text-[#B5CEA8]", "3600"], [P, " });"]],
  [[K, "  return"], [V, " audio"], [P, ";"]],
  [[P, "}"]],
]

const STEPS = [
  { id: 1, label: "Videoni oching" },
  { id: 2, label: "Ovozchi tugmasini bosing" },
  { id: 3, label: "O‘zbekcha tinglang" },
];

function OvozchiBadge({ mode }: { mode: "idle" | "loading" | "active" }) {
  const bg = mode === "active" ? "rgba(255,255,255,0.18)" : "#309B42";
  return (
    <svg viewBox="0 0 64 64" width="18" height="18" className="shrink-0">
      <rect x="1" y="1" width="62" height="62" rx="16" fill={bg} />
      <rect x="17" y="15" width="7.5" height="34" rx="3.75" fill="#fff" />
      <rect x="28" y="21" width="7.5" height="22" rx="3.75" fill="#fff" />
      <rect x="39" y="26" width="7.5" height="12" rx="3.75" fill="#fff" />
    </svg>
  );
}

export function YoutubeDemo() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [line, setLine] = useState(0);
  const [auto, setAuto] = useState(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  // Avtomatik ssenariy: kutish → bosish → buferlash → o'zbekcha ovoz → qaytadan
  useEffect(() => {
    if (!auto) return;
    const at = (ms: number, fn: () => void) =>
      timers.current.push(setTimeout(fn, ms));

    const run = () => {
      let t = 0;
      at(t, () => {
        setPhase("idle");
        setLine(0);
      });
      t += IDLE_MS;
      at(t, () => setPhase("click"));
      t += CLICK_MS;
      at(t, () => setPhase("loading"));
      t += LOADING_MS;
      at(t, () => setPhase("active"));
      LINES.forEach((_, i) => {
        if (i > 0) at(t + i * LINE_MS, () => setLine(i));
      });
      t += LINES.length * LINE_MS;
      at(t, run);
    };

    run();
    return clearTimers;
  }, [auto]);

  const handleButton = () => {
    clearTimers();
    setAuto(false);
    if (phase === "active" || phase === "loading") {
      setPhase("idle");
      return;
    }
    setPhase("loading");
    timers.current.push(
      setTimeout(() => {
        setPhase("active");
        setLine(0);
        LINES.forEach((_, i) => {
          if (i > 0)
            timers.current.push(setTimeout(() => setLine(i), i * LINE_MS));
        });
      }, LOADING_MS),
    );
  };

  const isActive = phase === "active";
  const isLoading = phase === "loading";
  const step = isActive ? 3 : phase === "idle" ? 1 : 2;
  const current = LINES[line];

  const btnLabel = isActive
    ? "Ovozchi • Sinxron"
    : isLoading
      ? "Buferlanmoqda..."
      : "Ovozchi";

  const btnStyle = isActive
    ? "bg-[#309B42] text-white border-[rgba(90,210,110,0.6)] shadow-[0_4px_20px_rgba(48,155,66,0.45)]"
    : isLoading
      ? "bg-[rgba(15,23,18,0.92)] text-zinc-200 border-[rgba(48,155,66,0.45)] shadow-[0_4px_16px_rgba(0,0,0,0.45)]"
      : "bg-[rgba(9,9,11,0.88)] text-zinc-50 border-[rgba(48,155,66,0.4)] shadow-[0_4px_18px_rgba(0,0,0,0.45)]";

  return (
    <div>
      <div className="glass-panel relative overflow-hidden rounded-2xl border border-white/[0.1] p-2 shadow-[0_32px_100px_-20px_rgba(0,0,0,0.95)] sm:p-3">
        {/* Brauzer oynasi paneli */}
        <div className="flex items-center gap-3 rounded-t-xl border border-b-0 border-white/[0.07] bg-[#141417] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
          </div>
          <div className="mx-auto flex min-w-0 max-w-md flex-1 items-center justify-center gap-2 rounded-md bg-black/40 px-3 py-1 font-mono text-[11px] text-zinc-400">
            <span className="truncate">youtube.com/watch?v=system-design</span>
          </div>
          <OvozchiBadge mode="idle" />
        </div>

        {/* YouTube pleyeri */}
        <div className="relative aspect-[4/3] overflow-hidden rounded-b-xl sm:aspect-video border border-white/[0.07] bg-black">
          {/* Video kadri: VS Code’da mavzu tushuntirilayotgan dars */}
          <div className="absolute inset-0 flex flex-col bg-[#1E1E1E] font-mono">
            {/* Sarlavha qatori */}
            <div className="flex h-[6%] min-h-5 items-center justify-center border-b border-black/40 bg-[#181818] text-[9px] text-zinc-500 sm:text-[11px]">
              cache.ts — ovozchi-server — Visual Studio Code
            </div>
            <div className="flex min-h-0 flex-1">
              {/* Activity bar */}
              <div className="flex w-[4.5%] min-w-5 flex-col items-center gap-[9%] bg-[#181818] pt-[2%]">
                {[1, 0, 0, 0].map((on, i) => (
                  <span
                    key={i}
                    className={`block aspect-square w-[45%] rounded-[3px] ${
                      on ? "bg-zinc-300/80" : "bg-zinc-600/60"
                    }`}
                  />
                ))}
              </div>
              {/* Explorer */}
              <div className="hidden w-[19%] flex-col gap-1 border-r border-black/40 bg-[#181818] px-2 pt-2 text-[11px] text-zinc-400 sm:flex">
                <p className="text-[10px] tracking-wider text-zinc-500 uppercase">
                  Explorer
                </p>
                <p className="text-zinc-300">▾ src</p>
                <p className="pl-3">▾ lib</p>
                <p className="rounded-sm bg-[#37373D] pl-6 text-white">
                  <span className="text-[#3178C6]">TS</span> cache.ts
                </p>
                <p className="pl-6">
                  <span className="text-[#3178C6]">TS</span> stream.ts
                </p>
                <p className="pl-6">
                  <span className="text-[#3178C6]">TS</span> tts.ts
                </p>
                <p className="pl-3">
                  <span className="text-[#3178C6]">TS</span> server.ts
                </p>
                <p className="pl-3 text-zinc-500">package.json</p>
              </div>
              {/* Muharrir */}
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex h-[8%] min-h-5 items-end bg-[#181818] text-[9px] sm:text-[11px]">
                  <span className="flex h-full items-center gap-1.5 border-t border-t-[#0078D4] bg-[#1E1E1E] px-3 text-white">
                    <span className="text-[#3178C6]">TS</span> cache.ts
                  </span>
                  <span className="flex h-full items-center gap-1.5 px-3 text-zinc-500">
                    <span className="text-[#3178C6]">TS</span> stream.ts
                  </span>
                </div>
                <div className="relative flex-1 overflow-hidden pt-[2%] text-[8.5px] leading-[1.65] sm:text-[12.5px]">
                  {CODE.map((ln, i) => (
                    <div
                      key={i}
                      className={`flex whitespace-pre ${
                        i === 5 ? "bg-white/[0.06]" : ""
                      }`}
                    >
                      <span className="w-[2.6em] shrink-0 pr-[1em] text-right text-[#6E7681]">
                        {i + 1}
                      </span>
                      <span>
                        {ln.map(([cls, t], j) => (
                          <span key={j} className={cls}>
                            {t}
                          </span>
                        ))}
                        {i === 5 && (
                          <motion.span
                            className="ml-px inline-block h-[1.1em] w-[1.5px] translate-y-[0.2em] bg-white"
                            animate={{ opacity: [1, 0, 1] }}
                            transition={{ duration: 1, repeat: Infinity }}
                          />
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Spiker — green screen uslubida kod ustida (striming darslikdagidek) */}
          <motion.div
            className="pointer-events-none absolute right-[2%] bottom-0 z-[5] aspect-square w-[34%] origin-bottom sm:w-[27%]"
            animate={{ y: [0, -1.5, 0, -0.5, 0], rotate: [0, 0.4, 0, -0.3, 0], scale: [1, 1.006, 1, 1.004, 1] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <Image
              src="/demo/presenter.png"
              alt="Darslikni tushuntirayotgan spiker"
              fill
              sizes="(min-width: 640px) 280px, 34vw"
              className={`object-contain object-bottom brightness-[0.88] contrast-[1.06] saturate-[0.92] transition-[filter] duration-500 ${
                isActive
                  ? "drop-shadow-[0_0_14px_rgba(67,184,86,0.35)]"
                  : "drop-shadow-[0_8px_24px_rgba(0,0,0,0.55)]"
              }`}
            />
          </motion.div>

          {/* Ovozchi tugmasi — kengaytma qo'yadigan joyda (o'ng yuqori) */}
          <div className="absolute top-3 right-3 z-20 sm:top-4 sm:right-4">
            <motion.button
              type="button"
              onClick={handleButton}
              animate={{ scale: phase === "click" ? 0.94 : 1 }}
              transition={{ duration: 0.15 }}
              className={`relative inline-flex h-9 items-center gap-[7px] rounded-full border pr-3.5 pl-[9px] text-xs font-semibold tracking-[-0.01em] backdrop-blur-md transition-colors duration-200 ${btnStyle}`}
            >
              <OvozchiBadge
                mode={isActive ? "active" : isLoading ? "loading" : "idle"}
              />
              <span>{btnLabel}</span>
              {phase === "idle" && auto && (
                <span className="absolute -inset-1 animate-ping rounded-full border border-[#43B856]/50" />
              )}
            </motion.button>

            {/* Sichqoncha ko'rsatkichi */}
            <AnimatePresence>
              {auto && (phase === "idle" || phase === "click") && (
                <motion.svg
                  key="cursor"
                  viewBox="0 0 24 24"
                  className="pointer-events-none absolute size-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
                  initial={{ x: -140, y: 120, opacity: 0 }}
                  animate={{ x: 30, y: 22, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.6, delay: 0.6, ease: "easeInOut" }}
                  style={{ top: 0, left: 0 }}
                >
                  <path
                    d="M4 2l15 9-6.5 1.6L9 19z"
                    fill="#fff"
                    stroke="#000"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                </motion.svg>
              )}
            </AnimatePresence>
          </div>

          {/* Subtitr / o'zbekcha ovoz matni */}
          <div className="absolute right-[30%] bottom-[17%] left-0 z-10 flex justify-center px-3 sm:right-[24%] sm:bottom-[15%]">
            <AnimatePresence mode="wait">
              {isActive ? (
                <motion.div
                  key={`uz-${line}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="flex max-w-full items-center gap-2.5 rounded-lg bg-black/75 px-3 py-1.5 text-left"
                >
                  <span className="flex h-4 shrink-0 items-end gap-[2px]">
                    {[0.5, 1, 0.7].map((h, i) => (
                      <motion.span
                        key={i}
                        className="w-[3px] rounded-full bg-[#43B856]"
                        animate={{ height: [`${h * 40}%`, "100%", `${h * 40}%`] }}
                        transition={{
                          duration: 0.6 + i * 0.15,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                      />
                    ))}
                  </span>
                  <span className="text-[11px] leading-snug text-white sm:text-base">
                    {current.uz}
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key="en"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="max-w-full rounded bg-black/75 px-2.5 py-1 text-xs leading-snug text-zinc-100 sm:text-base"
                >
                  {LINES[0].en}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* YouTube boshqaruv paneli */}
          <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pt-8 pb-2 sm:px-4">
            <div className="relative h-[3px] w-full rounded-full bg-white/25">
              <div className="absolute inset-y-0 left-0 w-[18%] rounded-full bg-white/40" />
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full bg-[#FF0033]"
                animate={{ width: isActive ? "17.8%" : "17.6%" }}
              />
              <span className="absolute top-1/2 left-[17.8%] size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FF0033]" />
            </div>
            <div className="mt-2 flex items-center justify-between text-white">
              <div className="flex items-center gap-3 sm:gap-4">
                <Pause className="size-4 fill-white sm:size-5" />
                <SkipForward className="hidden size-4 fill-white sm:block" />
                <div className="flex items-center gap-1.5">
                  {isActive ? (
                    <Volume1 className="size-4 sm:size-5" />
                  ) : (
                    <Volume2 className="size-4 sm:size-5" />
                  )}
                  <AnimatePresence>
                    {isActive && (
                      <motion.span
                        initial={{ opacity: 0, x: -4 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0 }}
                        className="hidden rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300 sm:inline"
                      >
                        Asl ovoz 15%
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <span className="font-mono text-[10px] text-zinc-200 sm:text-xs">
                  4:18 / 24:10
                </span>
              </div>
              <div className="flex items-center gap-3 sm:gap-4">
                <Subtitles className="size-4 sm:size-5" />
                <Settings className="size-4 sm:size-5" />
                <Maximize className="hidden size-4 sm:block sm:size-5" />
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Qadamlar */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs sm:gap-3 sm:text-sm">
        {STEPS.map((s, i) => (
          <div key={s.id} className="flex items-center gap-2 sm:gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 transition-colors duration-300 ${
                step === s.id
                  ? "border-[#309B42]/60 bg-[#309B42]/15 text-white"
                  : step > s.id
                    ? "border-white/10 text-zinc-300"
                    : "border-white/[0.06] text-zinc-500"
              }`}
            >
              <span className="font-mono text-[11px] text-[#5AD26E]">
                {s.id}
              </span>
              {s.label}
            </span>
            {i < STEPS.length - 1 && (
              <span className="hidden text-zinc-600 sm:inline">→</span>
            )}
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-zinc-500">
        Pleyerdagi Ovozchi tugmasini bosib, o‘zingiz sinab ko‘ring.
      </p>
    </div>
  );
}
