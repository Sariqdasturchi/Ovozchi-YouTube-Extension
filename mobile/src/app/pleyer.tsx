import { useKeepAwake } from "expo-keep-awake";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import {
  AppState,
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { AFTER_LOAD, BEFORE_LOAD } from "../injected/generated";
import { handleExtensionMessage } from "../lib/api";
import { IS_PLAY } from "../lib/config";
import { findWatched, isFinished, remember } from "../lib/history";
import { reportFailure } from "../lib/report";
import { allowedVoice, isPaid, ORIGINALS, useStore, voiceName } from "../lib/store";
import { clock, fetchVideo } from "../lib/youtube";
import { Bars } from "../ui/bars";
import { BackButton, PlayIcon, T } from "../ui/kit";
import { Message } from "../ui/message";
import { C, EDGE, F } from "../ui/theme";

// react-native-webview tiplari React Native 0.88 tiplari bilan hali mos emas.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Web = WebView as unknown as ComponentType<any>;

const INSIDE_HOSTS = ["youtube.com", "google.com"];

function isInside(url: string): boolean {
  if (!/^https?:/.test(url)) return url.startsWith("about:") || url.startsWith("blob:");
  const host = /^https?:\/\/([^/:?#]+)/.exec(url)?.[1] ?? "";
  return INSIDE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

interface PageState {
  mode: "idle" | "loading" | "active" | "error";
  label: string;
  ad: boolean;
  ended: boolean;
  paused: boolean;
  started: boolean;
  line: { uz: string; own: string } | null;
  spoken: number;
  level: number;
  problem: string;
  /** Faqat xatoda: sahifa iç holati. */
  diag?: string;
}

const INITIAL: PageState = {
  mode: "idle",
  label: "",
  ad: false,
  ended: false,
  paused: false,
  started: false,
  line: null,
  spoken: 0,
  level: 0,
  problem: "",
};

// Yangi örnatilgan ilovada YouTube sahifasi 3 MB: sekin internetda 25 soniyada
// yuklanib ulgurmaydi. Internet umuman yöq bölsa, onError darhol xabar beradi.
const START_WAIT_MS = 70000;

const ORIGINAL_NAMES = { off: "öçiq", low: "past", high: "baland" } as const;

type Trouble = "limit" | "internet" | "subtitr" | "video" | "server";

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default function PlayerScreen() {
  const params = useLocalSearchParams<{ v: string; title?: string; note?: string }>();
  const id = single(params.v);
  // Boşqa video — boşqa pleyer: eski holat aralaşib ketmaydi.
  return <Player key={id} id={id} title={single(params.title)} note={single(params.note)} />;
}

function Player({ id, title: givenTitle, note }: { id: string; title: string; note: string }) {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const { voice, original, setOriginal, me, refreshMe } = useStore();
  const spokenVoice = allowedVoice(voice, me);
  const monthOver = !isPaid(me) && me?.freeMonthlyLeftSec === 0;
  const noOffer = IS_PLAY || isPaid(me);

  const web = useRef<WebView>(null);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState<PageState>(INITIAL);
  const [clockState, setClock] = useState({ time: 0, duration: 0 });
  const [dub, setDub] = useState(true);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [limitText, setLimitText] = useState("");
  const [title, setTitle] = useState(givenTitle);
  const [gate, setGate] = useState(false); // YouTube tasdiqlaş sahifasi
  const [everActive, setEverActive] = useState(false);
  const [scrub, setScrub] = useState<number | null>(null);
  const [chrome, setChrome] = useState(true); // yotiq ekrandagi "Orqaga"
  const lastCode = useRef<string | null>(null);
  const troubleRef = useRef<Trouble | null>(null);
  const clockRef = useRef(clockState);

  const [startAt, setStartAt] = useState(() => {
    const seen = findWatched(id);
    return seen && !isFinished(seen) ? Math.max(0, Math.floor(seen.positionSec) - 2) : 0;
  });

  const run = useCallback((code: string) => {
    web.current?.injectJavaScript(`window.__ovozchiApp&&window.__ovozchiApp.${code};true;`);
  }, []);

  const fail = useCallback(
    (kind: Trouble) => {
      if (troubleRef.current) return;
      troubleRef.current = kind;
      setTrouble(kind);
      run("pause()");
      if (kind === "limit") refreshMe();
    },
    [run, refreshMe]
  );

  const [first] = useState({ voice: spokenVoice, original });
  const beforeLoad = useMemo(
    () =>
      `window.__OVOZCHI_SETTINGS__=${JSON.stringify({ selectedVoice: first.voice, original: first.original })};` +
      `window.__OVOZCHI_DUB__=true;\n${BEFORE_LOAD}`,
    [first]
  );

  useEffect(() => {
    run(`setVoice(${JSON.stringify(spokenVoice)})`);
  }, [spokenVoice, run]);

  useEffect(() => {
    run(`setOriginal(${JSON.stringify(original)})`);
  }, [original, run]);

  // --- Nomi (havola orqali oçilganda) va tarix ---

  useEffect(() => {
    if (title) return;
    const controller = new AbortController();
    fetchVideo(id, controller.signal)
      .then((v) => v && setTitle(v.title))
      .catch(() => {});
    return () => controller.abort();
  }, [id, title]);

  const save = useCallback(() => {
    const { time, duration } = clockRef.current;
    if (duration > 0 && time > 3) {
      remember({ id, title: title || "YouTube videosi", note, positionSec: time, durationSec: duration, at: Date.now() });
    }
  }, [id, title, note]);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    const timer = setInterval(() => saveRef.current(), 5000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") saveRef.current();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
      saveRef.current();
      refreshMe();
    };
  }, [refreshMe]);

  // --- Ekran buriliş va boşqa sahifaga ötiş ---

  const focused = useRef(true);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      ScreenOrientation.unlockAsync().catch(() => {});
      if (!troubleRef.current) run("play()");
      return () => {
        focused.current = false;
        run("pause()");
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
      };
    }, [run])
  );

  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, []);

  useEffect(() => {
    if (!wide || !chrome || page.paused) return;
    const timer = setTimeout(() => setChrome(false), 3000);
    return () => clearTimeout(timer);
  }, [wide, chrome, page.paused]);

  useEffect(() => {
    if (!wide) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
        .then(() => setTimeout(() => ScreenOrientation.unlockAsync().catch(() => {}), 1500))
        .catch(() => {});
      return true;
    });
    return () => sub.remove();
  }, [wide]);

  // Sahifa umuman oçilmasa, foydalanuvçi abadiy kutib qolmaydi.
  useEffect(() => {
    if (page.started || page.ad || page.problem || trouble || gate) return;
    const timer = setTimeout(() => {
      reportFailure({ code: "START_TIMEOUT", videoId: id });
      fail("internet");
    }, START_WAIT_MS);
    return () => clearTimeout(timer);
  }, [page.started, page.ad, page.problem, trouble, gate, attempt, fail, id]);

  /** Sahifani qayta oçadi, lekin tinmay qayta oçilaveriş halqasiga tuşmaydi. */
  const reloads = useRef<number[]>([]);
  const reload = useCallback((why: string) => {
    const now = Date.now();
    reloads.current = [...reloads.current.filter((at) => now - at < 300000), now];
    if (reloads.current.length > 2) {
      reportFailure({ code: "RELOAD_LOOP", videoId: id, detail: why });
      fail("video");
      return;
    }
    setEverActive(false);
    if (clockRef.current.time > 5) setStartAt(Math.floor(clockRef.current.time));
    setPage(INITIAL);
    setAttempt((n) => n + 1);
  }, [fail, id]);

  // --- Sahifadan kelgan xabarlar ---

  const onState = useCallback(
    (next: PageState) => {
      setGate(false);
      setPage(next);
      if (next.problem) {
        reportFailure({ code: next.problem, videoId: id, detail: next.diag });
        fail("video");
        return;
      }
      if (next.mode === "active") {
        setEverActive(true);
        lastCode.current = null;
      }
      if (next.mode !== "error") return;
      setDub(false);
      const code = lastCode.current;
      lastCode.current = null;
      if (code && code !== "LIMIT_REACHED") reportFailure({ code, videoId: id, detail: next.diag });
      if (code === "LIMIT_REACHED") fail("limit");
      // Videoda subtitr bor, lekin yetib kelmadi: aybi videoda emas, internetda.
      else if (code === "NO_SUBTITLES") fail(/tracks=[1-9]/.test(next.diag ?? "") ? "internet" : "subtitr");
      else if (code === "NETWORK_ERROR" || code === "TIMEOUT") fail("internet");
      else if (code) fail("server");
      // Kod yöq: "Bu joydan keyin nutq topilmadi" — video asl ovozda davom etadi.
    },
    [fail, id]
  );

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      let data;
      try {
        data = JSON.parse(event.nativeEvent.data);
      } catch {
        return;
      }
      if (data?.kind === "state") {
        onState(data as PageState);
      } else if (data?.kind === "time") {
        clockRef.current = { time: data.time, duration: data.duration };
        setClock(clockRef.current);
      } else if (data?.kind === "needplay") {
        if (!troubleRef.current && focused.current) run("play()");
      } else if (data?.kind === "gate") {
        setGate(true);
      } else if (data?.kind === "left" || data?.kind === "broken") {
        // Boşqa ekran oçiq: qaytganda sahifa yana xabar beradi.
        if (data.kind === "broken" && !focused.current) return;
        // Reklama yoki YouTube boşqa sahifaga olib ketdi: videoga qaytamiz.
        reload(data.kind);
      } else if (data?.kind === "bg") {
        const response = await handleExtensionMessage(data.message);
        // content.js subtitr yöqligida mikrofon-rejimga ötadi, ilovada u yöq.
        if (response.code === "NO_CAPTIONS") response.code = "NO_SUBTITLES";
        if (!response.ok) {
          lastCode.current = response.code ?? `HTTP_${response.status}`;
          if (response.code === "LIMIT_REACHED") setLimitText(response.error ?? "");
        }
        run(`reply(${Number(data.id)},${JSON.stringify(response)})`);
      }
    },
    [onState, run, reload]
  );

  // --- Tugmalar ---

  const togglePlay = useCallback(() => {
    if (wide && !chrome) {
      setChrome(true);
      return;
    }
    run(page.paused || page.ended ? "play()" : "pause()");
  }, [run, page.paused, page.ended, wide, chrome]);

  const toggleDub = useCallback(() => {
    const next = !dub;
    setDub(next);
    run(`setDub(${next})`);
    if (next && (page.paused || page.ended)) run("play()");
  }, [dub, run, page.paused, page.ended]);

  const retry = useCallback(() => {
    troubleRef.current = null;
    setTrouble(null);
    setDub(true);
    lastCode.current = null;
    reloads.current = [];
    if (page.started) {
      run("play()");
      run("setDub(true)");
    } else {
      setPage(INITIAL);
      setAttempt((n) => n + 1);
    }
  }, [page.started, run]);

  const watchOriginal = useCallback(() => {
    troubleRef.current = null;
    setTrouble(null);
    setDub(false);
    run("play()");
  }, [run]);

  // --- Vaqt çiziği ---

  const timeAt = (x: number) => (Math.min(width, Math.max(0, x)) / width) * clockRef.current.duration;

  const finishScrub = (x: number) => {
    const target = timeAt(x);
    run(`seek(${target.toFixed(2)})`);
    clockRef.current = { ...clockRef.current, time: target };
    setClock(clockRef.current);
    setScrub(null);
  };

  const seekBy = useCallback(
    (delta: number) => {
      const { time, duration } = clockRef.current;
      if (duration) run(`seek(${Math.min(duration - 1, Math.max(0, time + delta)).toFixed(2)})`);
    },
    [run]
  );

  const shownTime = scrub ?? clockState.time;
  const share = clockState.duration ? Math.min(1, shownTime / clockState.duration) : 0;

  // --- Matn ---

  const dubbing = page.mode === "active";
  const waiting = page.mode === "loading" || (!page.started && !page.problem) || (dub && page.mode === "idle" && !everActive);
  const text = page.line ? (dubbing ? page.line.uz : page.line.own) : "";
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const status = page.ad
    ? "Avval YouTube reklamasi"
    : waiting
      ? "Tayyorlanmoqda"
      : page.mode === "error"
        ? page.label
        : "";

  const videoTop = wide && !gate ? 0 : insets.top + 56;
  const videoHeight = wide && !gate ? height : gate ? height - videoTop : Math.round((width * 9) / 16);
  const textSize = words.length > 26 ? 20 : words.length > 17 ? 22 : 24;

  const sentence = status ? (
    <T
      size={wide ? 22 : 24}
      weight="black"
      line={1.16}
      track={-0.025}
      accessibilityLiveRegion="polite"
    >
      {status}
    </T>
  ) : (
    <Text
      maxFontSizeMultiplier={1.05}
      style={{
        fontFamily: F.black,
        fontSize: wide ? Math.min(22, textSize) : textSize,
        lineHeight: Math.round((wide ? Math.min(22, textSize) : textSize) * 1.25),
        letterSpacing: -0.4,
        color: C.dim,
      }}
    >
      {words.map((word, i) => (
        <Text
          key={i}
          style={{
            color: !dubbing
              ? wide
                ? C.text
                : "#8C8C93"
              : i < page.spoken
                ? C.text
                : wide
                  ? "#A3A3AA"
                  : C.dim,
          }}
        >
          {word}{" "}
        </Text>
      ))}
    </Text>
  );

  const bars = (
    <Bars
      mode={waiting ? "wave" : dubbing ? "level" : "flat"}
      level={page.paused ? 0 : page.level}
      color={dub || waiting ? C.lime : wide ? "#A3A3AA" : C.off}
      width={wide ? 18 : 26}
      gap={wide ? 10 : 14}
      min={wide ? 18 : 26}
      heights={wide ? [84, 78, 72] : [122, 114, 106]}
    />
  );

  return (
    <View style={styles.screen}>
      <StatusBar style="light" hidden={wide} animated />

      <View style={{ position: "absolute", left: 0, top: videoTop, width, height: videoHeight, backgroundColor: "#000" }}>
        <Web
          key={attempt}
          ref={web}
          style={styles.web}
          source={{ uri: `https://m.youtube.com/watch?v=${id}${startAt ? `&t=${startAt}s` : ""}` }}
          injectedJavaScriptBeforeContentLoaded={beforeLoad}
          injectedJavaScript={AFTER_LOAD}
          injectedJavaScriptForMainFrameOnly
          injectedJavaScriptBeforeContentLoadedForMainFrameOnly
          onMessage={onMessage}
          onError={(e: { nativeEvent?: { code?: number } }) => {
            reportFailure({ code: "PAGE_ERROR", videoId: id, detail: `code=${e.nativeEvent?.code ?? ""}` });
            fail("internet");
          }}
          onContentProcessDidTerminate={() => reload("terminated")}
          onRenderProcessGone={() => reload("render-gone")}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          allowsInlineMediaPlayback
          allowsFullscreenVideo={false}
          mediaPlaybackRequiresUserAction={false}
          scrollEnabled={gate}
          bounces={false}
          overScrollMode="never"
          contentInsetAdjustmentBehavior="never"
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(req: { url: string; isTopFrame?: boolean }) => {
            if (req.isTopFrame === false || isInside(req.url)) return true;
            // Limit tugmasi saytdagi narxlarni oçadi: Play ilovasida oçilmaydi.
            if (IS_PLAY && /^https?:\/\/(www\.)?ovozchi\.uz/.test(req.url)) return false;
            if (/^https?:/.test(req.url)) Linking.openURL(req.url).catch(() => {});
            return false;
          }}
        />
        {/* Reklama paytida bosişlar YouTube'ning öziga boradi: "Ötkazib yuboriş" işlasin. */}
        {!page.ad && !gate && (
          <Pressable
            onPress={togglePlay}
            accessibilityRole="button"
            accessibilityLabel={page.paused || page.ended ? "Davom ettiriş" : "Töxtatiş"}
            style={styles.tap}
          >
            {(page.paused || page.ended) && page.started && !waiting && <PlayIcon />}
          </Pressable>
        )}
      </View>

      {gate ? (
        <View style={[styles.header, { top: insets.top, left: insets.left + 12 }]}>
          <BackButton onPress={leave} />
          <T size={15} numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1 }}>
            YouTube tekşiruvi: özingiz tasdiqlang
          </T>
        </View>
      ) : wide ? (
        <>
          {!page.ad && (
            <View pointerEvents="none" style={styles.shade}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="g" x1="0" y1="1" x2="0" y2="0">
                    <Stop offset="0" stopColor={C.bg} stopOpacity={0.94} />
                    <Stop offset="0.6" stopColor={C.bg} stopOpacity={0.5} />
                    <Stop offset="1" stopColor={C.bg} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#g)" />
              </Svg>
            </View>
          )}
          {!page.ad && (
            <View
              pointerEvents="none"
              style={{ position: "absolute", left: insets.left + 32, right: insets.right + 170, bottom: insets.bottom + 24 }}
            >
              {sentence}
            </View>
          )}
          {!page.ad && (
            <Pressable
              onPress={toggleDub}
              accessibilityRole="switch"
              accessibilityLabel="Özbekça ovoz"
              accessibilityState={{ checked: dub }}
              style={{ position: "absolute", right: insets.right + 28, bottom: insets.bottom + 16, padding: 10 }}
            >
              {bars}
            </Pressable>
          )}
          {(chrome || page.paused) && (
            <BackButton onPress={leave} style={[styles.wideBack, { left: insets.left + 16, top: insets.top + 14 }]} />
          )}
        </>
      ) : (
        <>
          <View style={[styles.header, { top: insets.top }]}>
            <BackButton onPress={leave} />
            <T size={15} numberOfLines={1} style={{ flex: 1 }}>
              {title}
            </T>
          </View>

          <View
            onStartShouldSetResponder={() => clockRef.current.duration > 0}
            onMoveShouldSetResponder={() => clockRef.current.duration > 0}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(e) => setScrub(timeAt(e.nativeEvent.pageX))}
            onResponderMove={(e) => setScrub(timeAt(e.nativeEvent.pageX))}
            onResponderRelease={(e) => finishScrub(e.nativeEvent.pageX)}
            onResponderTerminate={() => setScrub(null)}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Video vaqti"
            accessibilityValue={{ text: `${clock(shownTime)}, jami ${clock(clockState.duration)}` }}
            accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
            onAccessibilityAction={(e) => seekBy(e.nativeEvent.actionName === "increment" ? 10 : -10)}
            style={[styles.lineTouch, { top: videoTop + videoHeight - 14 }]}
          >
            <View pointerEvents="none" style={[styles.line, scrub !== null && styles.lineActive]}>
              <View style={{ width: `${share * 100}%`, height: "100%", backgroundColor: C.text }} />
            </View>
          </View>

          <View
            style={{
              position: "absolute",
              left: EDGE,
              right: EDGE,
              top: videoTop + videoHeight + 14,
              bottom: Math.max(insets.bottom, 16),
            }}
          >
            <T size={13} color={C.soft} style={{ opacity: clockState.duration ? 1 : 0 }}>
              {clock(shownTime)} / {clock(clockState.duration)}
            </T>
            <View style={styles.sentence}>{sentence}</View>
            <Pressable
              onPress={toggleDub}
              disabled={page.ad}
              accessibilityRole="switch"
              accessibilityLabel="Özbekça ovoz"
              accessibilityState={{ checked: dub }}
              style={({ pressed }) => [styles.toggle, pressed && { transform: [{ scale: 0.95 }] }]}
            >
              {bars}
            </Pressable>
            <View style={styles.choices}>
              <Pressable
                onPress={() => router.push("/ovoz")}
                accessibilityRole="button"
                accessibilityLabel={`Ovoz: ${voiceName(spokenVoice)}. Almaştiriş`}
                style={({ pressed }) => [styles.voice, pressed && { opacity: 0.6 }]}
              >
                <T size={16} weight="black">
                  {dub ? voiceName(spokenVoice) : "Asl ovoz"}
                </T>
              </Pressable>
              {dub && (
                <Pressable
                  onPress={() =>
                    setOriginal(ORIGINALS[(ORIGINALS.indexOf(original) + 1) % ORIGINALS.length])
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Asl ovoz: ${ORIGINAL_NAMES[original]}. Özgartiriş`}
                  style={({ pressed }) => [styles.voice, pressed && { opacity: 0.6 }]}
                >
                  <T size={16} color={C.body}>
                    Asl ovoz: {ORIGINAL_NAMES[original]}
                  </T>
                </Pressable>
              )}
            </View>
          </View>
        </>
      )}

      {trouble === "limit" && (
        <Message
          picture="limit"
          title={isPaid(me) || monthOver ? "Daqiqalar tugadi" : IS_PLAY ? "Bugungi daqiqalar tugadi" : "Bugunga yetdi"}
          text={
            isPaid(me)
              ? (!IS_PLAY && limitText) || "Daqiqalar yangilangaç, davom etasiz."
              : monthOver
                ? "Bu oygi bepul daqiqalar tugadi. Keyingi oyning 1-kunida yangilanadi."
              : !me?.edgeDailyLimitSec
                ? "Ertaga davom etasiz."
                : IS_PLAY
                  ? `Ertaga yana ${Math.round(me.edgeDailyLimitSec / 60)} daqiqa tinglaysiz.`
                  : `${Math.round(me.edgeDailyLimitSec / 60)} daqiqa tugadi. Ertaga yana şunça bepul.`
          }
          main={noOffer ? "Asl ovozda köriş" : "Premium oliş"}
          onMain={noOffer ? watchOriginal : () => router.push("/premium")}
          alt={noOffer ? "Boş sahifa" : monthOver ? "Keyinroq qaytaman" : "Ertaga qaytaman"}
          onAlt={leave}
          onBack={leave}
        />
      )}
      {trouble === "internet" && (
        <Message
          picture="internet"
          title="Internet sekin yoki yöq"
          text="Ulanişni tekşirib, qayta urinib köring"
          main="Qayta urinib köriş"
          onMain={retry}
          onBack={leave}
        />
      )}
      {trouble === "server" && (
        <Message
          picture="internet"
          title="Hozir işlamayapti"
          text="Tarjima xizmati javob bermadi. Bir daqiqadan keyin urinib köring."
          main="Qayta urinib köriş"
          onMain={retry}
          alt="Asl ovozda köriş"
          onAlt={watchOriginal}
          onBack={leave}
        />
      )}
      {trouble === "subtitr" && (
        <Message
          picture="subtitr"
          title="Subtitr topilmadi"
          text="Bu videoni hozirça özbekça ovozlaştirib bölmaydi"
          main="Boşqa video tanlaş"
          onMain={leave}
          alt="Asl ovozda köriş"
          onAlt={watchOriginal}
          onBack={leave}
        />
      )}
      {trouble === "video" && (
        <Message
          picture="subtitr"
          title="Video oçilmadi"
          text="YouTube bu videoni ilovada körsatmayapti. U yopiq yoki öçirilgan bölişi mumkin."
          main="Boşqa video tanlaş"
          onMain={leave}
          alt="YouTube’da oçiş"
          onAlt={() => Linking.openURL(`https://www.youtube.com/watch?v=${id}`).catch(() => {})}
          onBack={leave}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  web: { flex: 1, backgroundColor: "#000" },
  tap: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  header: {
    position: "absolute",
    left: 12,
    right: EDGE,
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  lineTouch: { position: "absolute", left: 0, right: 0, height: 34, justifyContent: "center" },
  line: { height: 3, backgroundColor: "#3A3A3F" },
  lineActive: { height: 8 },
  sentence: { flex: 1, paddingTop: 10, overflow: "hidden" },
  toggle: { alignSelf: "center", height: 142, paddingHorizontal: 30, justifyContent: "center" },
  choices: { flexDirection: "row", justifyContent: "center", gap: 8 },
  voice: {
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.panel,
  },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "70%" },
  wideBack: { position: "absolute", borderRadius: 24, backgroundColor: "rgba(11,11,12,0.7)" },
});
