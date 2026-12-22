"use client";

import { useEffect, useState } from "react";
import { SendToDesktopButton } from "@/components/landing/send-to-desktop";
import { BUTTON_PRIMARY } from "@/components/site/styles";

/** Telefonda hero tugmasi ekrandan chiqqach pastda paydo bo'ladigan panel. */
export function MobileStickyBar() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      // Footer'dagi aloqa ma'lumotlarini yopib qo'ymasin.
      const footer = document.getElementById("aloqa");
      const atFooter =
        footer !== null &&
        footer.getBoundingClientRect().bottom < window.innerHeight + 120;
      setShow(window.scrollY > 560 && !atFooter);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      inert={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform motion-reduce:transition-none md:hidden ${show ? "" : "translate-y-full"}`}
    >
      <SendToDesktopButton className={`${BUTTON_PRIMARY} w-full`}>
        Kompyuterga yuboriş
      </SendToDesktopButton>
    </div>
  );
}
