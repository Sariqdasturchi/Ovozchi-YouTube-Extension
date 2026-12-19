"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, Check } from "lucide-react";
import { openSendSheet } from "@/components/landing/send-to-desktop";

/** Telefonda hero tugmasi ekrandan chiqqach pastda paydo bo'ladigan panel. */
export function MobileStickyBar() {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 560);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      openSendSheet();
    }
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-x-0 bottom-0 z-40 flex gap-2.5 border-t border-white/[0.08] bg-[#09090B]/92 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
        >
          <button
            type="button"
            onClick={openSendSheet}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-[#309B42] text-sm font-bold text-white"
          >
            Kompyuterga yuborish
          </button>
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? "Havola nusxalandi" : "Havolani nusxalash"}
            className="flex size-12 items-center justify-center rounded-full border border-white/12 text-white"
          >
            {copied ? <Check className="size-[18px] text-[#5AD26E]" /> : <Copy className="size-[18px]" />}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
