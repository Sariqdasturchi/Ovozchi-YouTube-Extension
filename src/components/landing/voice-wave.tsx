import type { CSSProperties, Ref } from "react";
import type { VoiceSample } from "@/components/landing/voice-samples";

const WIDTH = 760;

/** `step` ta qo'shni bo'lak bitta chiziqqa birlashadi: telefonda chiziqlar siyrakroq. */
function linesPath({ up, down }: VoiceSample["wave"], step: number, height: number) {
  const pitch = (WIDTH * step) / up.length;
  const scale = (height / 2 - pitch) / 100;
  let path = "";
  for (let i = 0; i < up.length; i += step) {
    const x = (i / step + 0.5) * pitch;
    const top = height / 2 - Math.max(...up.slice(i, i + step)) * scale;
    const bottom = height / 2 + Math.max(...down.slice(i, i + step)) * scale;
    // Jimlik ham nuqta bo'lib ko'rinadi.
    path += `M${x.toFixed(2)} ${top.toFixed(1)}V${Math.max(bottom, top + 0.1).toFixed(1)}`;
  }
  return { path, stroke: pitch * 0.6 };
}

/**
 * Yozuvning o'zidan olingan ovoz to'lqini. Tinglangan qismi to'liq rangda,
 * qolgani xira: chegarasi `--played` (0-1) bilan suriladi.
 */
export function VoiceWave({
  wave,
  initialPlayed,
  className,
  ref,
}: {
  wave: VoiceSample["wave"];
  initialPlayed: number;
  className: string;
  ref: Ref<HTMLDivElement>;
}) {
  const sizes = [
    { step: 1, height: 230, visibility: "max-md:hidden" },
    { step: 2, height: 330, visibility: "md:hidden" },
  ];
  return (
    <div
      ref={ref}
      aria-hidden="true"
      style={{ "--played": initialPlayed } as CSSProperties}
      className={`w-full max-w-[760px] min-w-0 md:flex-1 ${className}`}
    >
      {sizes.map(({ step, height, visibility }) => {
        const { path, stroke } = linesPath(wave, step, height);
        const svg = (extra: string) => (
          <svg viewBox={`0 0 ${WIDTH} ${height}`} className={`w-full ${extra}`}>
            <path d={path} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" />
          </svg>
        );
        return (
          <div key={step} className={`relative ${visibility}`}>
            {svg("opacity-25")}
            <div
              className="absolute inset-0"
              style={{ clipPath: "inset(0 calc(100% - var(--played) * 100%) 0 0)" }}
            >
              {svg("")}
            </div>
          </div>
        );
      })}
    </div>
  );
}
