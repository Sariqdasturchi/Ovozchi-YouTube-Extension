"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

/**
 * Telefon uchun soddalashtirilgan demo: kod muharriri o'rniga
 * katta o'zbekcha subtitr va Ovozchi tugmasi.
 */

const LINES = [
  "Avval server transkriptni qisqa bo‘laklarga ajratadi.",
  "Har bir bo‘lak siz unga yetib kelguningizcha ovozlashtiriladi.",
  "Audio bo‘laklar keshda saqlanadi, ovoz video bilan sinxron.",
];

function Badge({ active }: { active?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" width="16" height="16" aria-hidden="true">
      <rect x="1" y="1" width="62" height="62" rx="16" fill={active ? "rgba(255,255,255,0.2)" : "#309B42"} />
      <rect x="17" y="15" width="7.5" height="34" rx="3.75" fill="#fff" />
      <rect x="28" y="21" width="7.5" height="22" rx="3.75" fill="#fff" />
      <rect x="39" y="26" width="7.5" height="12" rx="3.75" fill="#fff" />
    </svg>
  );
}

export function MobileDemo() {
  const reduce = useReducedMotion();
  const [line, setLine] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setLine((l) => (l + 1) % LINES.length), 3400);
    return () => clearInterval(id);
  }, [reduce]);

  return (
    <div className="rounded-[18px] border border-white/10 bg-[#111114] p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]">
      <div className="relative aspect-[16/10] overflow-hidden rounded-[13px] bg-gradient-to-br from-[#1B1D22] to-[#0E0F12]">
        <div className="absolute top-4 right-[120px] left-3.5 flex flex-col gap-[7px]" aria-hidden="true">
          <span className="h-1.5 w-[70%] rounded-full bg-[#C586C0]/55" />
          <span className="h-1.5 w-[90%] rounded-full bg-[#569CD6]/45" />
          <span className="h-1.5 w-[55%] rounded-full bg-[#DCDCAA]/40" />
          <span className="h-1.5 w-[80%] rounded-full bg-[#9CDCFE]/35" />
        </div>

        <span className="absolute top-2.5 right-2.5 inline-flex h-[30px] items-center gap-1.5 rounded-full bg-[#309B42] pr-3 pl-2 text-xs font-bold text-white shadow-[0_4px_18px_rgba(48,155,66,0.5)]">
          <Badge active />
          Ovozchi • Sinxron
        </span>

        <div className="absolute inset-x-2.5 bottom-7 flex min-h-[58px] items-center gap-2.5 rounded-[10px] bg-black/80 px-3 py-2.5">
          <span className="flex h-[18px] shrink-0 items-end gap-[3px]" aria-hidden="true">
            {[0.7, 0.9, 0.8].map((d, i) => (
              <motion.span
                key={i}
                className="block w-[3px] rounded-full bg-[#43B856]"
                animate={reduce ? undefined : { height: ["40%", "100%", "40%"] }}
                transition={{ duration: d, repeat: Infinity, ease: "easeInOut" }}
                style={{ height: "100%" }}
              />
            ))}
          </span>
          <AnimatePresence mode="wait">
            <motion.span
              key={line}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="text-sm leading-snug text-white"
            >
              {LINES[line]}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="absolute inset-x-2.5 bottom-3 h-[3px] rounded-full bg-white/25">
          <div className="h-full w-[30%] rounded-full bg-[#FF0033]" />
        </div>
      </div>
    </div>
  );
}
