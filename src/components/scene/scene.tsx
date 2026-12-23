"use client";

import { useEffect, useRef, useState } from "react";
import type { SceneName, VoiceState } from "./shared";

/**
 * 3D sahna o'rni. Avval tayyor rasm ko'rinadi, sahna ekranga yaqinlashganda
 * three.js yuklanib, ustidan jonli tasvir ochiladi. WebGL bo'lmasa, qurilma
 * videokartasiz ishlasa yoki "harakatni kamaytirish" yoqilgan bo'lsa,
 * rasmning o'zi qoladi.
 */

let supported: boolean | undefined;

function canAnimate(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }
  if (supported === undefined) {
    const gl = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    supported = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return supported;
}

export function Scene({
  name,
  still,
  stillMobile,
  alt = "",
  eager = false,
  voice,
  className = "absolute inset-0",
  stillClassName = "object-cover",
  interactive = false,
}: {
  name: SceneName;
  /** Zaxira rasm: public/scenes/ ichidagi fayl. */
  still: string;
  stillMobile?: string;
  alt?: string;
  eager?: boolean;
  voice?: { current: VoiceState };
  className?: string;
  stillClassName?: string;
  /** Sahnani sichqoncha yoki barmoq bilan aylantirish mumkin. */
  interactive?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canAnimate()) return;
    const controller = new AbortController();

    const start = async () => {
      try {
        const { mountScene } = await import("./engine");
        if (controller.signal.aborted) return;
        await mountScene(canvas, name, {
          voice,
          onFirstFrame: () => setLive(true),
          signal: controller.signal,
        });
      } catch (error) {
        console.warn("3D sahna oçilmadi, rasm qoldi:", error);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void start();
      },
      { rootMargin: "600px" }
    );
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, [name, voice]);

  return (
    <div className={className}>
      <picture>
        {stillMobile && (
          <source media="(max-width: 767px)" srcSet={`/scenes/${stillMobile}`} />
        )}
        <img
          src={`/scenes/${still}`}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className={`absolute inset-0 size-full transition-opacity duration-500 ${stillClassName} ${live ? "opacity-0" : ""}`}
        />
      </picture>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 size-full transition-opacity duration-500 ${live ? "" : "opacity-0"} ${interactive ? "cursor-grab touch-pan-y active:cursor-grabbing" : "pointer-events-none"}`}
      />
    </div>
  );
}
