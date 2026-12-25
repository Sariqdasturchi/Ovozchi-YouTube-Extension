import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewNavigation,
} from "react-native-webview";
import {
  useFonts,
  Nunito_700Bold,
  Nunito_900Black,
} from "@expo-google-fonts/nunito";
import { getMe, handleExtensionMessage } from "./src/api";
import {
  loadStoredState,
  saveLocal,
  saveSettings,
  type Settings,
  type StoredState,
} from "./src/settings";
import { AFTER_LOAD, BEFORE_LOAD } from "./src/injected/generated";

const COLORS = {
  bg: "#0B0B0C",
  card: "#1F1F23",
  lime: "#C6F432",
  text: "#FFFFFF",
  muted: "#A9A9B0",
};

// react-native-webview tiplari React Native 0.88 tiplari bilan hali mos
// emas (props `never` bo'lib qoladi), shuning uchun komponent shu yerda
// umumiy tipga keltiriladi. Ishlashiga ta'sir qilmaydi.
const OvozchiWebView = WebView as unknown as ComponentType<any>;

const START_URL = "https://m.youtube.com/";

// YouTube va Google kirish sahifalari ilova ichida ochiladi, qolganlari
// telefonning brauzerida.
const INSIDE_HOSTS = [
  "youtube.com",
  "youtu.be",
  "google.com",
  "gstatic.com",
  "googleusercontent.com",
  "ggpht.com",
];

function isInside(url: string): boolean {
  if (url.startsWith("about:") || url.startsWith("blob:")) return true;
  try {
    const host = new URL(url).hostname;
    return INSIDE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

const VOICES: { id: string; name: string }[] = [
  { id: "edge-male", name: "Sardor" },
  { id: "edge-female", name: "Madina" },
];

function Logo() {
  return (
    <View style={styles.logo} accessible={false}>
      <View style={[styles.bar, { height: 12 }]} />
      <View style={[styles.bar, { height: 22 }]} />
      <View style={[styles.bar, { height: 16 }]} />
    </View>
  );
}

function OvozchiScreen({ initial }: { initial: StoredState }) {
  const webRef = useRef<WebView>(null);
  const [settings, setSettings] = useState<Settings>(initial.settings);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [minutesLeft, setMinutesLeft] = useState<number | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sahifa ochilishidan oldin qo'shiladigan kod saqlangan sozlamalar bilan.
  const [beforeLoad] = useState(
    () =>
      `window.__OVOZCHI_SETTINGS__=${JSON.stringify(initial.settings)};` +
      `window.__OVOZCHI_LOCAL__=${JSON.stringify(initial.local)};\n` +
      BEFORE_LOAD
  );

  const refreshMinutes = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(async () => {
      const me = await getMe();
      if (me && typeof me.edgeRemainingTodaySec === "number") {
        setMinutesLeft(Math.max(0, Math.floor(me.edgeRemainingTodaySec / 60)));
      }
    }, 800);
  }, []);

  useEffect(() => {
    refreshMinutes();
  }, [refreshMinutes]);

  // Android'dagi "orqaga" tugmasi YouTube sahifasida orqaga qaytaradi.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack) {
        webRef.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack]);

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      let data: any;
      try {
        data = JSON.parse(event.nativeEvent.data);
      } catch {
        return;
      }
      if (data?.kind === "bg") {
        const response = await handleExtensionMessage(data.message);
        webRef.current?.injectJavaScript(
          `window.__ovozchiApp&&window.__ovozchiApp.reply(${Number(data.id)},${JSON.stringify(response)});true;`
        );
        if (data.message?.type === "OVOZCHI_REQUEST_DUB") refreshMinutes();
      } else if (data?.kind === "local") {
        saveLocal(data.values || {});
      } else if (data?.kind === "nav") {
        setVideoId(typeof data.videoId === "string" ? data.videoId : null);
      }
    },
    [refreshMinutes]
  );

  const pickVoice = useCallback((voice: string) => {
    setSettings((prev) => {
      const next = { ...prev, selectedVoice: voice };
      saveSettings(next);
      return next;
    });
    webRef.current?.injectJavaScript(
      `window.__ovozchiApp&&window.__ovozchiApp.setSettings(${JSON.stringify({ selectedVoice: voice })});true;`
    );
  }, []);

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Pressable
          onPress={() => webRef.current?.injectJavaScript(`location.href=${JSON.stringify(START_URL)};true;`)}
          accessibilityRole="button"
          accessibilityLabel="Bosh sahifa"
          style={styles.brand}
        >
          <Logo />
          <Text style={styles.brandText}>Ovozchi</Text>
        </Pressable>
        {minutesLeft !== null && (
          <Text style={[styles.minutes, minutesLeft === 0 && { color: COLORS.muted }]}>
            {minutesLeft} daqiqa qoldi
          </Text>
        )}
      </View>

      <OvozchiWebView
        ref={webRef}
        style={styles.web}
        source={{ uri: START_URL }}
        injectedJavaScriptBeforeContentLoaded={beforeLoad}
        injectedJavaScript={AFTER_LOAD}
        injectedJavaScriptForMainFrameOnly
        injectedJavaScriptBeforeContentLoadedForMainFrameOnly
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        onNavigationStateChange={(nav: WebViewNavigation) => setCanGoBack(nav.canGoBack)}
        onShouldStartLoadWithRequest={(req: WebViewNavigation) => {
          if (isInside(req.url)) return true;
          Linking.openURL(req.url).catch(() => {});
          return false;
        }}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator color={COLORS.lime} />
          </View>
        )}
      />

      {videoId && (
        <View style={styles.footer}>
          <Text style={styles.footerLabel}>Ovoz</Text>
          {VOICES.map((v) => {
            const active = settings.selectedVoice === v.id;
            return (
              <Pressable
                key={v.id}
                onPress={() => pickVoice(v.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {v.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({ Nunito_700Bold, Nunito_900Black });
  const [stored, setStored] = useState<StoredState | null>(null);

  useEffect(() => {
    loadStoredState().then(setStored);
  }, []);

  return (
    <SafeAreaProvider>
      {fontsLoaded && stored ? (
        <OvozchiScreen initial={stored} />
      ) : (
        <View style={[styles.screen, styles.loading]}>
          <StatusBar style="light" />
          <ActivityIndicator color={COLORS.lime} />
        </View>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    height: 56,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  logo: { flexDirection: "row", alignItems: "center", gap: 3 },
  bar: { width: 5, borderRadius: 3, backgroundColor: COLORS.lime },
  brandText: {
    fontFamily: "Nunito_900Black",
    fontSize: 22,
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  minutes: { fontFamily: "Nunito_700Bold", fontSize: 15, color: COLORS.lime },
  web: { flex: 1, backgroundColor: COLORS.bg },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.bg,
  },
  footer: {
    height: 60,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  footerLabel: {
    fontFamily: "Nunito_700Bold",
    fontSize: 15,
    color: COLORS.muted,
    marginRight: 4,
  },
  pill: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: COLORS.card,
    justifyContent: "center",
  },
  pillActive: { backgroundColor: COLORS.lime },
  pillText: { fontFamily: "Nunito_700Bold", fontSize: 15, color: COLORS.text },
  pillTextActive: { color: COLORS.bg },
});
