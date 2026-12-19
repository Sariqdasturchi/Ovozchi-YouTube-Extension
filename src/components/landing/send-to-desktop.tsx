"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Send, Share2, X } from "lucide-react";

/**
 * Telefonda Chrome kengaytmasini o'rnatib bo'lmaydi. Shuning uchun
 * mobil saytdagi asosiy harakat: havolani o'zingizga (kompyuterga)
 * yuborish. Oyna bitta, istalgan tugma `openSendSheet()` bilan ochadi.
 */

const OPEN_EVENT = "ovozchi:send-to-desktop";

export function openSendSheet() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const SHARE_TEXT =
  "Ovozchi: YouTube videolarini o‘zbek tilida tinglash uchun Chrome kengaytmasi. Kompyuterda oching:";

export function SendToDesktopButton({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={openSendSheet} className={className}>
      {children}
    </button>
  );
}

export function SendToDesktopSheet() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [url, setUrl] = useState("https://ovozchi.uz");

  useEffect(() => {
    const onOpen = () => {
      setUrl(window.location.origin);
      setCanShare(typeof navigator.share === "function");
      setCopied(false);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: "Ovozchi", text: SHARE_TEXT, url });
    } catch {
      /* foydalanuvchi bekor qildi */
    }
  };

  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(SHARE_TEXT)}`;
  const host = url.replace(/^https?:\/\//, "");

  const rowClass =
    "flex min-h-16 w-full items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-left text-white transition-colors hover:bg-white/[0.06]";

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            className="absolute inset-0 bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="send-sheet-title"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className="absolute inset-x-0 bottom-0 mx-auto max-w-lg rounded-t-3xl border-t border-white/10 bg-[#121215] px-5 pt-2.5 pb-[max(1.75rem,env(safe-area-inset-bottom))] shadow-[0_-20px_60px_rgba(0,0,0,0.6)] sm:bottom-6 sm:rounded-3xl sm:border"
          >
            <div className="mx-auto h-[5px] w-10 rounded-full bg-white/20" />
            <div className="mt-4 flex items-start justify-between gap-3">
              <div>
                <h2
                  id="send-sheet-title"
                  className="font-display text-[19px] leading-snug font-semibold text-white"
                >
                  Kompyuteringizda oching
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Ovozchi kompyuter brauzeri uchun kengaytma. Havolani
                  o‘zingizga yuboring va kompyuterda bir bosishda o‘rnating.
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Yopish"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-white"
              >
                <X className="size-[18px]" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className={rowClass}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#2AABEE] text-[#06131C]">
                  <Send className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">
                    Telegram’ga yuborish
                  </span>
                  <span className="mt-0.5 block text-xs text-zinc-400">
                    «Saqlangan xabarlar»ga, kompyuterdagi Telegram’da ochasiz
                  </span>
                </span>
              </a>

              <button type="button" onClick={copy} className={rowClass}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#309B42]/20 text-[#5AD26E]">
                  {copied ? <Check className="size-5" /> : <Copy className="size-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">
                    {copied ? "Nusxalandi" : "Havolani nusxalash"}
                  </span>
                  <span className="mt-0.5 block text-xs text-zinc-400">{host}</span>
                </span>
              </button>

              {canShare && (
                <button type="button" onClick={share} className={rowClass}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-zinc-200">
                    <Share2 className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">
                      Boshqa ilova orqali ulashish
                    </span>
                    <span className="mt-0.5 block text-xs text-zinc-400">
                      Pochta, messenjer va boshqalar
                    </span>
                  </span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
