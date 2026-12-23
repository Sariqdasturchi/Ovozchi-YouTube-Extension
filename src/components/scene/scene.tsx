"use client";

import { useEffect, useRef, useState } from "react";
import type { SceneName, VoiceState } from "./shared";

/**
 * 3D sahna o'rni. Avval tayyor rasm ko'rinadi. Sahifa to'liq yuklanib,
 * brauzer bo'shagach va sahna ekranga yaqinlashganda three.js yuklanib,
 * ustidan jonli tasvir ochiladi. Rasmning o'zi qoladigan holatlar: WebGL
 * yo'q yoki videokartasiz ishlaydi, xotira kam, trafik tejash yoki
 * "harakatni kamaytirish" yoqilgan, yoki 3D sahifani sekinlashtirgan.
 */

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|software|basic render/i;

interface DeviceHints {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

let capable: boolean | undefined;

function hasHardwareWebGL(): boolean {
  const gl = document
    .createElement("canvas")
    .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(
    gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  );
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !SOFTWARE_RENDERER.test(name);
}

function canAnimate(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }
  if (capable === undefined) {
    const { deviceMemory, connection } = navigator as DeviceHints;
    capable =
      !connection?.saveData &&
      !/2g/.test(connection?.effectiveType ?? "") &&
      (deviceMemory ?? 8) > 2 &&
      hasHardwareWebGL();
  }
  return capable;
}

let pageReady: Promise<void> | undefined;

/** Sahifa yuklanib bo'lib, brauzer bo'shagan payt. */
function whenPageReady(): Promise<void> {
  pageReady ??= new Promise((resolve) => {
    const idle = () => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(() => resolve(), { timeout: 3000 });
      } else {
        // Safari
        setTimeout(resolve, 600);
      }
    };
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
  });
  return pageReady;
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
    if (!canvas) return;
    const controller = new AbortController();

    const start = async () => {
      try {
        await whenPageReady();
        if (controller.signal.aborted || !canAnimate()) return;
        const { mountScene } = await import("./engine");
        if (controller.signal.aborted) return;
        await mountScene(canvas, name, {
          voice,
          onFirstFrame: () => setLive(true),
          onGiveUp: () => {
            capable = false;
            controller.abort();
            setLive(false);
          },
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
          fetchPriority={eager ? "high" : undefined}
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
