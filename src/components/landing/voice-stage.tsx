"use client";

import { memo, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { VOICE_SAMPLES } from "@/components/landing/voice-samples";

/** Ovozchi yoqilgunga qadar o'tgan ustunlar: bu yerda faqat asl ovoz bor. */
const LEAD_BARS = 26;
const TOTAL_BARS = LEAD_BARS + VOICE_SAMPLES[0].peaks.length;
/** Hali hech narsa ijro etilmaganda ko'rsatkich turadigan ustun. */
const IDLE_BAR = 50;

/** Asl ovoz to'lqini bezak: Ovozchi yoqilgach pasayadi. */
const ORIGINAL_BARS = Array.from({ length: TOTAL_BARS }, (_, i) => {
  const wave =
    0.35 + 0.65 * Math.abs(Math.sin(i * 0.71 + 1) * Math.cos(i * 0.23 + 2));
  return Math.round((i < LEAD_BARS ? wave : 0.15 * wave + 0.04) * 100);
});

const Lane = memo(function Lane({
  label,
  bars,
  played,
  variant,
}: {
  label: string;
  bars: number[];
  played: number;
  variant: "original" | "uzbek";
}) {
  const uzbek = variant === "uzbek";
  const color = (i: number) => {
    if (uzbek && i < LEAD_BARS) return "bg-[#2F5039]";
    if (i < played) return uzbek ? "bg-[#6FE38B]" : "bg-[#D6E3D9]";
    return uzbek ? "bg-[#35774A]" : "bg-[#5F7867]";
  };
  return (
    <div className="flex items-center gap-2.5 md:gap-5">
      <span
        className={`w-[68px] shrink-0 text-[13px] md:w-28 md:text-[15px] ${uzbek ? "text-[#8CEBA3]" : "text-[#B5C8BA]"}`}
      >
        {label}
      </span>
      <div
        aria-hidden="true"
        className={`flex min-w-0 flex-1 items-center gap-0.5 md:gap-[3px] ${uzbek ? "h-14 md:h-[76px]" : "h-10 md:h-[52px]"}`}
      >
        {bars.map((height, i) => (
          <span
            key={i}
            className={`min-w-0 flex-1 rounded-[3px] max-md:odd:hidden ${color(i)}`}
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
    </div>
  );
});

export function VoiceStage() {
  const [voice, setVoice] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Ijro qilingan ustunlar soni; null: hali boshlanmagan yoki tugagan. */
  const [bar, setBar] = useState<number | null>(null);
  const [line, setLine] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => audioRef.current?.pause(), []);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio && audio.duration > 0) {
        const progress = audio.currentTime / audio.duration;
        setBar(Math.round(LEAD_BARS + progress * (TOTAL_BARS - LEAD_BARS)));
        setLine(audio.currentTime >= VOICE_SAMPLES[voice].secondLineAt ? 1 : 0);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, voice]);

  const toggle = async (index: number) => {
    let audio = audioRef.current;
    if (audio && index === voice && playing) {
      audio.pause();
      setPlaying(false);
      return;
    }

    const resume = audio !== null && index === voice && bar !== null;
    if (!resume) {
      audio?.pause();
      audio = new Audio(VOICE_SAMPLES[index].src);
      audio.onended = () => {
        setPlaying(false);
        setBar(null);
        setLine(0);
      };
      audioRef.current = audio;
      setVoice(index);
      setBar(LEAD_BARS);
      setLine(0);
    }

    setFailed(false);
    setPlaying(true);
    try {
      await audio!.play();
    } catch {
      // Boshqa ovoz bosilganda oldingi play() ham shu yerga tushadi.
      if (audioRef.current !== audio) return;
      setPlaying(false);
      setBar(null);
      setFailed(true);
    }
  };

  const sample = VOICE_SAMPLES[voice];
  const played = bar ?? IDLE_BAR;
  const uzbekBars = [
    ...Array.from({ length: LEAD_BARS }, () => 4),
    ...sample.peaks,
  ];

  return (
    <section
      aria-label="Ovoz namunalari"
      className="rounded-[22px] bg-forest p-3.5 text-white md:rounded-[32px] md:p-7"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:gap-7">
        <div className="relative aspect-[4/3] min-w-0 max-[380px]:aspect-square overflow-hidden rounded-2xl bg-brand sm:aspect-[16/9] lg:aspect-auto lg:min-h-[400px] lg:flex-[2_1_0] lg:rounded-[20px]">
          <p
            aria-hidden="true"
            className="absolute top-[18px] left-[18px] text-[38px] leading-none font-bold tracking-[-0.04em] text-[#06250F] max-[380px]:text-[32px] sm:text-[56px] lg:top-[34px] lg:left-9 lg:text-[76px]"
          >
            {sample.title[0]}
            <br />
            {sample.title[1]}
          </p>
          <Image
            src="/demo/presenter.png"
            alt="Videodagi boşlovçi"
            width={520}
            height={520}
            sizes="(min-width: 1024px) 420px, 60vw"
            loading="eager"
            className="absolute right-[-14px] bottom-0 aspect-square h-[88%] w-auto object-contain object-bottom lg:h-[96%]"
          />
          <p className="absolute inset-x-3 bottom-3 lg:inset-x-7 lg:bottom-6">
            <span className="inline-block rounded-[10px] bg-[#06130B] px-3 py-2 text-[15px] leading-[1.35] lg:px-4 lg:py-2.5 lg:text-xl">
              {sample.lines[line]}
            </span>
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-2.5 lg:flex-[1_1_0]">
          <h2 className="mb-1.5 text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] md:text-[26px]">
            Ovozni özingiz eşitib tanlang
          </h2>
          {VOICE_SAMPLES.map((item, i) => {
            const selected = voice === i;
            const active = selected && playing;
            const Icon = active ? Pause : Play;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void toggle(i)}
                aria-label={`${item.name}: ${active ? "töxtatiş" : "eşitiş"}`}
                className={`flex min-h-[72px] w-full flex-auto items-center gap-3.5 rounded-[14px] px-4 py-3 text-left transition-colors ${
                  selected
                    ? "bg-[#DDF7E3] text-forest"
                    : "bg-[#1A3825] text-white hover:bg-[#224730]"
                }`}
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full text-white ${selected ? "bg-leaf" : "bg-[#33583F]"}`}
                >
                  <Icon className="size-4 fill-current" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-lg leading-tight font-semibold">
                    {item.name}
                  </span>
                  <span className="block text-[15px] leading-[1.35]">
                    {item.note}
                  </span>
                </span>
              </button>
            );
          })}
          <p role="status" className="text-[15px] text-[#FFD9A8] empty:hidden">
            {failed ? "Ovoz yuklanmadi. Internetni tekşirib, qayta bosing." : ""}
          </p>
        </div>
      </div>

      <div className="relative mt-[22px] flex flex-col gap-1 md:mt-[30px]">
        <Lane
          label="Asl ovoz"
          bars={ORIGINAL_BARS}
          played={played}
          variant="original"
        />
        <Lane label="Özbekça" bars={uzbekBars} played={played} variant="uzbek" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 left-[78px] md:left-[132px]"
        >
          <span
            className="absolute inset-y-0 w-0.5 bg-white"
            style={{ left: `${Math.min(99.8, (played / TOTAL_BARS) * 100)}%` }}
          />
        </div>
      </div>
      <p className="mt-3.5 text-sm text-[#B5C8BA] md:ml-[132px] md:text-base">
        Ovozchi yoqilgaç asl ovoz pasayadi, özbekça ovoz öşa joydan davom
        etadi.
      </p>
    </section>
  );
}
