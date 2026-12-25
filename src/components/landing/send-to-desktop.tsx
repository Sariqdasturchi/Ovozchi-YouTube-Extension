"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Send, Share2, X } from "lucide-react";
import { TelegramLink } from "@/components/site/telegram-link";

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

/** Instagram va Telegram ichki brauzerlarida clipboard API ishlamasligi mumkin. */
async function copyText(text: string, container: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.className = "fixed top-0 left-0 opacity-0";
    // Modal oynadan tashqaridagi maydonni belgilab bo'lmaydi.
    container.append(field);
    field.select();
    field.setSelectionRange(0, text.length);
    const done = document.execCommand("copy");
    field.remove();
    return done;
  }
}

const COPY_LABEL: Record<"idle" | "done" | "failed", string> = {
  idle: "Havolani nusxalaş",
  done: "Nusxalandi",
  failed: "Nusxalanmadi, manzilni yozib oling",
};

/** Bosh sahifadagi kichik tugma: Telegram'siz ham havolani olish mumkin. */
export function CopyLinkButton() {
  const [state, setState] = useState<keyof typeof COPY_LABEL>("idle");
  return (
    <button
      type="button"
      onClick={async (e) => {
        const box = e.currentTarget.parentElement ?? document.body;
        const done = await copyText(window.location.origin, box);
        setState(done ? "done" : "failed");
      }}
      className="mt-1.5 inline-flex min-h-11 items-center gap-2 px-4 text-[15px] font-bold"
    >
      {state === "done" ? (
        <Check className="size-5" aria-hidden="true" />
      ) : (
        <Copy className="size-5" aria-hidden="true" />
      )}
      <span aria-live="polite">
        {state === "failed" ? "Manzil: ovozchi.uz" : COPY_LABEL[state]}
      </span>
    </button>
  );
}

const ROW =
  "flex min-h-16 w-full items-center gap-3.5 rounded-3xl bg-panel-hover px-4 py-3 text-left hover:bg-line";

export function SendToDesktopSheet({ botHref }: { botHref: string | null }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copyState, setCopyState] = useState<keyof typeof COPY_LABEL>("idle");
  const [canShare, setCanShare] = useState(false);
  const [url, setUrl] = useState("https://ovozchi.uz");

  useEffect(() => {
    const onOpen = () => {
      setUrl(window.location.origin);
      setCanShare(typeof navigator.share === "function");
      setCopyState("idle");
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const close = () => dialogRef.current?.close();

  const copy = async () => {
    if (!dialogRef.current) return;
    const done = await copyText(url, dialogRef.current);
    setCopyState(done ? "done" : "failed");
  };

  const share = async () => {
    try {
      await navigator.share({ title: "Ovozchi", text: SHARE_TEXT, url });
    } catch {
      /* foydalanuvchi bekor qildi */
    }
  };

  const telegramHref =
    botHref ??
    `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(SHARE_TEXT)}`;
  const host = url.replace(/^https?:\/\//, "");

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="send-sheet-title"
      // Oynadan tashqari (backdrop) bosilganda target dialog'ning o'zi bo'ladi.
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="mx-auto mt-auto mb-0 w-full max-w-lg rounded-t-[34px] bg-panel text-ink backdrop:bg-black/75 sm:mb-6 sm:rounded-[34px] motion-safe:open:animate-in motion-safe:open:slide-in-from-bottom-8 motion-safe:open:fade-in"
    >
      <div className="px-5 pt-5 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="send-sheet-title"
            className="pt-1.5 text-[26px] leading-tight font-black tracking-[-0.03em]"
          >
            Kompyuteringizda oçing
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Yopiş"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-panel-hover"
          >
            <X className="size-5" />
          </button>
        </div>
        <p className="mt-2 text-base text-body">
          Ovozchi kompyuter brauzerida işlaydi. Havolani özingizga yuboring va
          kompyuterda oçib örnating.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <TelegramLink href={telegramHref} className={ROW}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lime text-ground">
              <Send className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-extrabold">
                Telegram’ga yuboriş
              </span>
              <span className="block text-sm text-soft">
                {botHref
                  ? "Havolani bot yuboradi"
                  : "«Saqlangan xabarlar» eng qulayi"}
              </span>
            </span>
          </TelegramLink>

          <button type="button" onClick={copy} className={ROW}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ground">
              {copyState === "done" ? <Check className="size-5" /> : <Copy className="size-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span aria-live="polite" className="block text-[17px] font-extrabold">
                {COPY_LABEL[copyState]}
              </span>
              <span className="block truncate text-sm text-soft">{host}</span>
            </span>
          </button>

          {canShare && (
            <button type="button" onClick={share} className={ROW}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ground">
                <Share2 className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-extrabold">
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
