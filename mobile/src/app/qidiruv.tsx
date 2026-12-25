import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchVideo, parseVideoId, searchVideos, YouTubeBusyError, type Video } from "../lib/youtube";
import { Bars, Logo } from "../ui/bars";
import { Button, CloseIcon, IconButton, T, Title } from "../ui/kit";
import { C, EDGE, F } from "../ui/theme";

type Result =
  | { kind: "empty" }
  | { kind: "loading" }
  | { kind: "error"; busy: boolean }
  | { kind: "found"; videos: Video[] };

const EMPTY: Result = { kind: "empty" };
const LOADING: Result = { kind: "loading" };

function length(sec?: number): string {
  if (!sec) return "";
  const minutes = Math.round(sec / 60);
  if (minutes < 1) return `${sec} soniya`;
  if (minutes < 60) return `${minutes} daqiqa`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} soat${rest ? ` ${rest} daqiqa` : ""}`;
}

export default function Search() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [retry, setRetry] = useState(0);
  const [answer, setAnswer] = useState<{ key: string; result: Result } | null>(null);
  const text = query.trim();
  const id = parseVideoId(text);
  const enabled = Boolean(id) || text.length > 2;
  const key = `${retry}:${text}`;
  // Javob faqat şu soröv uçun bölsa körsatiladi.
  const result = !enabled ? EMPTY : answer?.key === key ? answer.result : LOADING;

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let stale = false;
    let limit: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(
      async () => {
        limit = setTimeout(() => controller.abort(), 12000);
        try {
          let videos: Video[];
          if (id) {
            const video = await fetchVideo(id, controller.signal);
            videos = video ? [video] : [];
          } else {
            videos = await searchVideos(text, controller.signal);
          }
          if (!stale) setAnswer({ key, result: { kind: "found", videos } });
        } catch (err) {
          if (!stale) setAnswer({ key, result: { kind: "error", busy: err instanceof YouTubeBusyError } });
        } finally {
          clearTimeout(limit);
        }
      },
      id ? 0 : 800
    );
    return () => {
      stale = true;
      clearTimeout(timer);
      clearTimeout(limit);
      controller.abort();
    };
  }, [text, id, key, enabled]);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8 }}
    >
      <View style={styles.field}>
        <Logo height={30} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Video nomi yoki havola"
          placeholderTextColor="#A3A3AA"
          selectionColor={C.lime}
          keyboardAppearance="dark"
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={300}
          maxFontSizeMultiplier={1.2}
          accessibilityLabel="Video nomi yoki havola"
          style={styles.input}
        />
        <IconButton label="Qidiruvni yopiş" onPress={close}>
          <CloseIcon />
        </IconButton>
      </View>

      {result.kind === "loading" && (
        <Bars mode="wave" width={14} gap={8} min={14} heights={[52, 48, 44]} style={{ marginTop: 56 }} />
      )}
      {result.kind === "error" && (
        <View style={styles.note}>
          <T size={22} color={C.body}>
            {result.busy
              ? "YouTube qidiruvni vaqtinça çekladi. Bir daqiqadan keyin urinib köring."
              : "Internetga ulanib bölmadi."}
          </T>
          <Button label="Qayta urinib köriş" onPress={() => setRetry((n) => n + 1)} style={{ marginTop: 24 }} />
        </View>
      )}
      {result.kind === "found" && (
        <FlatList
          data={result.videos}
          keyExtractor={(v) => v.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 28, paddingBottom: insets.bottom + 32, gap: 28 }}
          ListEmptyComponent={
            <T size={22} color={C.body} accessibilityLiveRegion="polite">
              Topilmadi. YouTube havolasini qöyib köring.
            </T>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                router.push({ pathname: "/pleyer", params: { v: item.id, title: item.title, note: item.note } })
              }
              accessibilityRole="button"
              style={({ pressed }) => pressed && { opacity: 0.6 }}
            >
              <Title size={item.title.length > 60 ? 24 : 28} accessibilityRole="text" numberOfLines={3}>
                {item.title}
              </Title>
              <T size={17} weight="medium" color={C.soft} numberOfLines={1} style={{ marginTop: 6 }}>
                {[item.note, length(item.durationSec)].filter(Boolean).join(" · ")}
              </T>
            </Pressable>
          )}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 64,
    marginHorizontal: EDGE,
    borderRadius: 32,
    paddingLeft: 24,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.panel,
  },
  input: { flex: 1, height: 64, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 18, color: C.text },
  note: { paddingHorizontal: EDGE, paddingTop: 36 },
});
