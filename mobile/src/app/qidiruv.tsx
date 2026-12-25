import { Image } from "expo-image";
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
import { clock, fetchVideo, parseVideoId, searchVideos, thumbnail, YouTubeBusyError, type Video } from "../lib/youtube";
import { Bars, Logo } from "../ui/bars";
import { Button, CloseIcon, IconButton, T } from "../ui/kit";
import { C, EDGE, F } from "../ui/theme";

type Result =
  | { kind: "empty" }
  | { kind: "loading" }
  | { kind: "error"; busy: boolean }
  | { kind: "found"; videos: Video[] };

const EMPTY: Result = { kind: "empty" };
const LOADING: Result = { kind: "loading" };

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
        <Logo height={26} />
        <TextInput
          autoFocus
          // "value" ataylab yöq: tez yozganda iOS da oxirgi harflar yöqolardi.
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
          <T size={17} color={C.body}>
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
          contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 20, paddingBottom: insets.bottom + 32, gap: 24 }}
          ListEmptyComponent={
            <T size={17} color={C.body} accessibilityLiveRegion="polite">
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
              <View style={styles.cover}>
                <Image
                  alt=""
                  source={thumbnail(item.id, "hqdefault")}
                  contentFit="cover"
                  transition={150}
                  recyclingKey={item.id}
                  style={StyleSheet.absoluteFill}
                />
                {item.durationSec ? (
                  <View style={styles.time}>
                    <T size={13}>{clock(item.durationSec)}</T>
                  </View>
                ) : null}
              </View>
              <T size={16} line={1.3} numberOfLines={2} style={{ marginTop: 10 }}>
                {item.title}
              </T>
              <T size={13} weight="medium" color={C.soft} numberOfLines={1} style={{ marginTop: 3 }}>
                {item.note}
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
    height: 56,
    marginHorizontal: EDGE,
    borderRadius: 28,
    paddingLeft: 24,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.panel,
  },
  input: { flex: 1, height: 56, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 16, color: C.text },
  cover: { width: "100%", aspectRatio: 16 / 9, borderRadius: 16, overflow: "hidden", backgroundColor: C.panel },
  time: {
    position: "absolute",
    right: 8,
    bottom: 8,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "rgba(11,11,12,0.85)",
  },
  note: { paddingHorizontal: EDGE, paddingTop: 36 },
});
