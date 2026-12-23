"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { VOICE_SAMPLES } from "@/components/landing/voice-samples";
import { Scene } from "@/components/scene/scene";
import type { VoiceState } from "@/components/scene/shared";
import { LIGHT } from "@/components/site/styles";

/** Hali hech narsa ijro etilmaganda to'lqin shu joygacha bo'yalgan turadi. */
const IDLE_PROGRESS = 0.36;
/** Tabiiy ovoz qora: laym fonda turadi. */
const NATURAL = 2;

const STILLS = ["voice-sardor.webp", "voice-madina.webp", "voice-tabiiy.webp"];

function wordsOf(voice: number, line: number) {
  return VOICE_SAMPLES[voice].lines[line].split(" ");
}

export function VoiceStage() {
  const [voice, setVoice] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [line, setLine] = useState(0);
  /** Aytib bo'lingan so'zlar soni. */
  const [spoken, setSpoken] = useState(() =>
    Math.ceil(wordsOf(0, 0).length * IDLE_PROGRESS)
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sceneState = useRef<VoiceState>({
    voice: 0,
    progress: IDLE_PROGRESS,
    playing: false,
  });

  useEffect(() => () => audioRef.current?.pause(), []);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio && audio.duration > 0) {
        const { currentTime, duration } = audio;
        const { secondLineAt } = VOICE_SAMPLES[voice];
        const second = currentTime >= secondLineAt;
        const from = second ? secondLineAt : 0;
        const to = second ? duration : secondLineAt;
        const words = wordsOf(voice, second ? 1 : 0).length;
        sceneState.current.progress = currentTime / duration;
        setLine(second ? 1 : 0);
        setSpoken(
          Math.min(
            words,
            Math.floor(((currentTime - from) / (to - from)) * words) + 1
          )
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, voice]);

  const stop = () => {
    sceneState.current.playing = false;
    setPlaying(false);
  };

  const start = async (index: number) => {
    let audio = audioRef.current;
    const resume = audio !== null && index === voice && !audio.ended;
    if (!audio || !resume) {
      audio?.pause();
      audio = new Audio(VOICE_SAMPLES[index].src);
      audio.onended = () => {
        sceneState.current.progress = 1;
        stop();
      };
      audioRef.current = audio;
      sceneState.current.voice = index;
      sceneState.current.progress = 0;
      setVoice(index);
      setLine(0);
      setSpoken(0);
    }

    sceneState.current.playing = true;
    setFailed(false);
    setPlaying(true);
    try {
      await audio.play();
    } catch {
      // Boshqa ovoz bosilganda oldingi play() ham shu yerga tushadi.
      if (audioRef.current !== audio) return;
      audioRef.current = null;
      stop();
      setFailed(true);
    }
  };

  const toggle = (index: number) => {
    if (playing && index === voice) {
      audioRef.current?.pause();
      stop();
    } else {
      void start(index);
    }
  };

  const natural = voice === NATURAL;
  const Icon = playing ? Pause : Play;

  return (
    <div>
      <div className="relative h-[420px] overflow-hidden rounded-t-[30px] bg-panel md:h-[clamp(460px,43vw,620px)] md:rounded-t-[44px]">
        <Scene
          name="ocean"
          still="ocean.webp"
          stillMobile="ocean-mobil.webp"
          alt="Okean ustida quyoş, namuna video"
        />
        <div className="absolute inset-0 bg-linear-to-t from-ground/95 via-ground/70 via-35% to-transparent to-70%" />
        <p className="absolute inset-x-5 bottom-6 max-w-[1180px] text-[27px] leading-[1.14] font-black tracking-[-0.03em] md:inset-x-12 md:bottom-11 md:text-[clamp(34px,3.5vw,50px)]">
          {wordsOf(voice, line).map((word, i) => (
            <span
              key={`${voice}-${line}-${i}`}
              className={`transition-colors duration-200 ${i < spoken ? "text-white" : "text-[#8c8c93]"}`}
            >
              {word}{" "}
            </span>
          ))}
        </p>
      </div>

      <div
        className={`flex flex-col items-center gap-4 rounded-b-[30px] px-5 py-[22px] transition-colors duration-300 md:flex-row md:justify-between md:gap-10 md:rounded-b-[44px] md:px-12 md:py-9 ${natural ? `${LIGHT} bg-lime` : "bg-panel text-white"}`}
      >
        <button
          type="button"
          onClick={() => toggle(voice)}
          aria-label={`${VOICE_SAMPLES[voice].name}: ${playing ? "töxtatiş" : "eşitiş"}`}
          className={`grid size-[76px] shrink-0 place-items-center rounded-full transition-transform hover:scale-105 max-md:order-last md:size-[104px] ${natural ? "bg-ground text-lime" : "bg-lime text-ground"}`}
        >
          <Icon
            aria-hidden="true"
            className="size-8 fill-current md:size-[42px]"
          />
        </button>
        <Scene
          name="voice"
          still={STILLS[voice]}
          alt=""
          voice={sceneState}
          className="relative aspect-[2.15] w-full max-w-[760px] min-w-0 md:flex-1"
          stillClassName="object-contain"
        />
        <p className="text-base leading-[1.45] max-lg:hidden lg:w-[200px] lg:text-[17px]">
          Tölqin haqiqiy yozuvdan yasalgan.
        </p>
      </div>

      <div
        role="group"
        aria-label="Ovozlar"
        className="mt-3 flex gap-1.5 rounded-[38px] bg-panel p-1.5 md:mt-4 md:rounded-[48px]"
      >
        {VOICE_SAMPLES.map((sample, i) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => toggle(i)}
            aria-pressed={voice === i}
            className={`flex min-h-16 min-w-0 flex-1 items-center justify-center gap-3 rounded-[32px] px-2 text-left transition-colors md:min-h-[84px] md:rounded-[42px] md:px-7 xl:justify-between ${voice === i ? "bg-white text-ground" : "hover:bg-panel-hover"}`}
          >
            <span className="text-[17px] leading-tight font-extrabold tracking-[-0.02em] md:text-[22px]">
              {sample.name}
            </span>
            <span className="text-base max-xl:hidden">{sample.note}</span>
          </button>
        ))}
      </div>
      <p role="status" className="mt-4 text-lime empty:hidden">
        {failed ? "Ovoz yuklanmadi. Internetni tekşirib, qayta bosing." : ""}
      </p>
    </div>
  );
}
