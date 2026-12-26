"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Menu, X } from "lucide-react";
import { openSendSheet } from "@/components/landing/send-to-desktop";
import { APP_PAGE } from "@/lib/android-app";
import { NAV_LINKS } from "@/components/site/nav-links";
import { BUTTON_PRIMARY } from "@/components/site/styles";

export function MobileMenu() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Menyuni yopiş" : "Menyuni oçiş"}
        aria-expanded={open}
        aria-controls="mobil-menyu"
        className="grid size-12 place-items-center rounded-full bg-panel md:hidden"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      <div
        id="mobil-menyu"
        hidden={!open}
        className="absolute inset-x-0 top-full z-50 rounded-b-[34px] bg-panel px-5 pt-2 pb-6 md:hidden"
      >
        {NAV_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            onClick={() => setOpen(false)}
            className="flex min-h-14 items-center justify-between border-b border-line text-xl font-extrabold"
          >
            {link.label}
            <ChevronRight className="size-5 text-lime" aria-hidden="true" />
          </Link>
        ))}
        <Link
          href={APP_PAGE}
          onClick={() => setOpen(false)}
          className={`${BUTTON_PRIMARY} mt-5 w-full not-android:hidden`}
        >
          Android ilovani oliş
        </Link>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            openSendSheet();
          }}
          className={`${BUTTON_PRIMARY} mt-5 w-full android:hidden`}
        >
          Kompyuterga yuboriş
        </button>
      </div>
    </>
  );
}
