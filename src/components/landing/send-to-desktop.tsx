"use client";

import { useEffect, useRef, useState } from "react";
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
  "Ovozchi: YouTube videolarini özbek tilida tinglaş uçun Chrome kengaytmasi. Kompyuterda oçing:";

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

const ROW =
  "flex min-h-16 w-full items-center gap-3.5 rounded-2xl bg-white px-4 py-3 text-left hover:bg-tint";

export function SendToDesktopSheet() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [url, setUrl] = useState("https://ovozchi.uz");

  useEffect(() => {
    const onOpen = () => {
      setUrl(window.location.origin);
      setCanShare(typeof navigator.share === "function");
      setCopied(false);
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const close = () => dialogRef.current?.close();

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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="send-sheet-title"
      // Oynadan tashqari (backdrop) bosilganda target dialog'ning o'zi bo'ladi.
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="mx-auto mt-auto mb-0 w-full max-w-lg rounded-t-3xl bg-ground text-ink backdrop:bg-forest/70 sm:mb-6 sm:rounded-3xl motion-safe:open:animate-in motion-safe:open:slide-in-from-bottom-8 motion-safe:open:fade-in"
    >
      <div className="px-5 pt-5 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="send-sheet-title"
            className="pt-1.5 text-2xl leading-tight font-semibold tracking-[-0.03em]"
          >
            Kompyuteringizda oçing
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Yopiş"
            className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-tint"
          >
            <X className="size-5" />
          </button>
        </div>
        <p className="mt-2 text-base text-body">
          Ovozchi kompyuter brauzerida işlaydi. Havolani özingizga yuboring va
          kompyuterda oçib örnating.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            className={ROW}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-leaf text-white">
              <Send className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold">
                Telegram’ga yuboriş
              </span>
              <span className="block text-sm text-soft">
                «Saqlangan xabarlar» eng qulayi
              </span>
            </span>
          </a>

          <button type="button" onClick={copy} className={ROW}>
            <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-mint text-forest">
              {copied ? <Check className="size-5" /> : <Copy className="size-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span role="status" className="block text-base font-semibold">
                {copied ? "Nusxalandi" : "Havolani nusxalaş"}
              </span>
              <span className="block truncate text-sm text-soft">{host}</span>
            </span>
          </button>

          {canShare && (
            <button type="button" onClick={share} className={ROW}>
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-tint text-forest">
                <Share2 className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">
                  Boşqa ilova orqali ulaşiş
                </span>
                <span className="block text-sm text-soft">
                  Poçta, messenjer va boşqalar
                </span>
              </span>
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
