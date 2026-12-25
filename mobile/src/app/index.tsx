import { Image } from "expo-image";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isFinished, restLabel } from "../lib/history";
import { getPopular, refreshPopular } from "../lib/popular";
import { minutesLeft, useHistory, useStore } from "../lib/store";
import { PICKS, thumbnail, type Video } from "../lib/youtube";
import { Logo } from "../ui/bars";
import { T, Title } from "../ui/kit";
import { C, EDGE } from "../ui/theme";

const GAP = 12;

function Cover({ video, width, onPress }: { video: Video; width: number; onPress: () => void }) {
  const [small, setSmall] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${video.title}. ${video.note}`}
      style={({ pressed }) => [styles.cover, { width }, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <Image
        alt=""
        source={thumbnail(video.id, small ? "hqdefault" : "hq720")}
        onError={() => setSmall(true)}
        // Katta rasmi yöq videoga YouTube 120 nuqtali kulrang rasm qaytaradi.
        onLoad={(e) => e.source.width <= 120 && setSmall(true)}
        contentFit="cover"
        transition={200}
        // hqdefault rasmining tepasi va pastida qora yöl bor: kattalaştirib kesiladi.
        style={[StyleSheet.absoluteFill, small && { transform: [{ scale: 1.35 }] }]}
      />
    </Pressable>
  );
}

export default function Index() {
  const { welcomed } = useStore();
  return welcomed ? <Home /> : <Redirect href="/kirish" />;
}

function Home() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { me, refreshMe } = useStore();
  const history = useHistory();
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const [popular, setPopular] = useState(getPopular);
  const list = useRef<FlatList<Video>>(null);
  const left = minutesLeft(me);

  useFocusEffect(
    useCallback(() => {
      refreshMe();
      let alive = true;
      refreshPopular().then((next) => {
        // Suriş paytida röyxat qöl ostida almaşmasin: keyingi qaytişda yangilanadi.
        if (alive && activeRef.current === 0) setPopular(next);
      });
      return () => {
        alive = false;
      };
    }, [refreshMe])
  );

  // Avval boşlab qöyilganlari, keyin haftaning maşhurlari, oxirida tayyor tavsiyalar.
  const videos = useMemo<Video[]>(() => {
    const unfinished = history.filter((v) => !isFinished(v)).slice(0, 5);
    const seen = new Set(history.map((v) => v.id));
    const top = new Set(popular.map((v) => v.id));
    const fresh = [...popular, ...PICKS.filter((v) => !top.has(v.id))].filter((v) => !seen.has(v.id));
    const all = [...unfinished.map((v) => ({ ...v, note: restLabel(v) })), ...fresh];
    return all.length ? all : PICKS;
  }, [history, popular]);

  const cover = width - EDGE * 2 - 24;
  const step = cover + GAP;
  const index = Math.min(active, videos.length - 1);
  const current = videos[index];

  const open = (video: Video) =>
    router.push({ pathname: "/pleyer", params: { v: video.id, title: video.title, note: video.note } });

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 20) }}>
      <View style={styles.top}>
        <Logo />
        <Pressable
          onPress={() => router.push("/profil")}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={left === null ? "Profil" : `${left} daqiqa qoldi. Profil`}
          style={({ pressed }) => [styles.minutes, pressed && { opacity: 0.6 }]}
        >
          <T size={15}>{left === null ? "Profil" : `${left} daqiqa qoldi`}</T>
        </Pressable>
      </View>

      <FlatList
        ref={list}
        style={{ flex: 1 }}
        data={videos}
        keyExtractor={(v) => v.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={step}
        disableIntervalMomentum
        contentContainerStyle={{ paddingHorizontal: EDGE, gap: GAP }}
        getItemLayout={(_, i) => ({ length: step, offset: step * i, index: i })}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const next = Math.round(e.nativeEvent.contentOffset.x / step);
          activeRef.current = Math.max(0, Math.min(videos.length - 1, next));
          setActive(activeRef.current);
        }}
        renderItem={({ item, index: i }) => (
          <Cover
            video={item}
            width={cover}
            onPress={() =>
              i === index ? open(item) : list.current?.scrollToOffset({ offset: i * step, animated: true })
            }
          />
        )}
      />

      <Animated.View key={current.id} entering={FadeIn.duration(250)} style={styles.caption} accessible={false}>
        <Title size={24} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
          {current.title}
        </Title>
        <T size={14} weight="medium" color={C.soft} numberOfLines={1} style={{ marginTop: 6 }}>
          {current.note}
        </T>
      </Animated.View>

      <Pressable
        onPress={() => router.push("/qidiruv")}
        accessibilityRole="search"
        accessibilityLabel="Video nomi yoki havola"
        style={({ pressed }) => [styles.search, pressed && { transform: [{ scale: 0.98 }] }]}
      >
        <T size={16} color="#A3A3AA">
          Video nomi yoki havola
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    height: 64,
    paddingHorizontal: EDGE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  minutes: { height: 48, justifyContent: "center" },
  cover: { height: "100%", borderRadius: 40, overflow: "hidden", backgroundColor: "#1B1B1E" },
  caption: { height: 88, marginTop: 16, paddingHorizontal: EDGE },
  search: {
    height: 56,
    marginHorizontal: EDGE,
    marginTop: 8,
    borderRadius: 28,
    paddingHorizontal: 28,
    justifyContent: "center",
    backgroundColor: C.panel,
  },
});
