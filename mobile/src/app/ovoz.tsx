import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getVoiceHealth } from "../lib/api";
import { IS_PLAY } from "../lib/config";
import { allowedVoice, canUseNatural, isNatural, useStore, type Voice } from "../lib/store";
import { Button, T, Title, TopBar } from "../ui/kit";
import { C, EDGE } from "../ui/theme";
import madina from "../../assets/audio/madina.mp3";
import sardor from "../../assets/audio/sardor.mp3";
import tabiiy from "../../assets/audio/tabiiy.mp3";

// Saytdagi haqiqiy namunalar. `peaks` mp3 faylning özidan hisoblangan (0-100).
const COLUMNS = [
  {
    name: "Sardor",
    source: sardor,
    peaks: [66, 88, 81, 68, 43, 33, 44, 12, 6, 6, 6, 6, 6, 6, 6, 6, 55, 77, 60, 73, 47, 56, 59, 26, 49, 51, 48, 46, 55, 51, 56, 27, 62, 63, 52, 47, 51, 35, 45, 47, 34, 47, 24, 27, 35, 22, 19, 6, 6, 6, 51, 68, 49, 100, 65, 53, 80, 72, 23, 39, 77, 46, 46, 42, 46, 44, 46, 47, 40, 63, 55, 47, 43, 22, 13, 51, 30, 39, 48, 31, 30, 13, 6, 6],
  },
  {
    name: "Madina",
    source: madina,
    peaks: [88, 81, 84, 60, 42, 63, 49, 26, 33, 25, 6, 6, 6, 6, 6, 6, 13, 66, 98, 62, 50, 58, 80, 52, 47, 63, 70, 68, 54, 54, 55, 73, 54, 42, 35, 41, 48, 44, 47, 74, 55, 31, 37, 34, 12, 39, 33, 23, 33, 18, 6, 6, 10, 100, 99, 73, 82, 78, 75, 16, 49, 50, 55, 42, 37, 37, 53, 50, 53, 63, 53, 41, 91, 59, 76, 38, 48, 34, 33, 28, 30, 28, 21, 6],
  },
  {
    name: "Tabiiy",
    source: tabiiy,
    peaks: [42, 86, 67, 52, 59, 28, 57, 43, 32, 55, 38, 51, 45, 46, 66, 29, 33, 52, 42, 52, 45, 40, 11, 44, 44, 31, 47, 15, 36, 22, 7, 6, 52, 100, 49, 50, 69, 75, 32, 57, 82, 63, 36, 44, 41, 59, 35, 44, 43, 33, 57, 37, 47, 32, 39, 23, 19, 6, 6, 26, 71, 71, 37, 38, 40, 65, 38, 26, 86, 38, 65, 48, 23, 56, 54, 31, 45, 15, 61, 32, 30, 19, 14, 6],
  },
];

function columnOf(voice: Voice): number {
  return isNatural(voice) ? 2 : voice === "edge-female" ? 1 : 0;
}

function Column({
  name,
  note,
  chosen,
  level,
  full,
  onPress,
}: {
  name: string;
  note: string;
  chosen: boolean;
  level: number;
  full: number;
  onPress: () => void;
}) {
  const calm = useReducedMotion();
  const height = useSharedValue(full * 0.62);
  const picked = useSharedValue(chosen ? 1 : 0);
  useEffect(() => {
    picked.set(withTiming(chosen ? 1 : 0, { duration: 300 }));
    const goal = chosen ? full * (0.86 + 0.14 * (calm ? 0 : level)) : full * 0.62;
    height.set(calm
      ? withTiming(goal, { duration: 150 })
      : withSpring(goal, { damping: 18, stiffness: 190 }));
  }, [chosen, level, full, calm, height, picked]);
  const style = useAnimatedStyle(() => ({
    height: height.get(),
    backgroundColor: interpolateColor(picked.get(), [0, 1], [C.column, C.lime]),
  }));
  const ink = chosen ? C.bg : C.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen }}
      accessibilityLabel={`${name}${note ? `, ${note}` : ""}. Namunani eşitiş`}
      style={{ flex: 1, height: full, justifyContent: "center" }}
    >
      <Animated.View style={[styles.column, style]}>
        <T size={18} weight="black" track={-0.02} color={ink} numberOfLines={1} adjustsFontSizeToFit>
          {name}
        </T>
        {note ? (
          <T size={12} color={ink} numberOfLines={1} adjustsFontSizeToFit>
            {note}
          </T>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

export default function VoiceScreen() {
  const insets = useSafeAreaInsets();
  const { voice, setVoice, me } = useStore();
  const [picked, setColumn] = useState(() => columnOf(allowedVoice(voice, me)));
  const [female, setFemale] = useState(voice === "voicelab-female");
  const [naturalDown, setNaturalDown] = useState(false);
  const open = canUseNatural(me);
  // Play ilovasida Premium taklif qilinmaydi: yopiq ovoz körsatilmaydi.
  const noNatural = IS_PLAY && !open;
  const column = noNatural && picked === 2 ? 0 : picked;
  const [full, setFull] = useState(0);
  const player = useAudioPlayer(COLUMNS[column].source, { updateInterval: 90 });
  const status = useAudioPlayerStatus(player);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    let alive = true;
    getVoiceHealth().then((voices) => {
      if (alive) setNaturalDown(voices["voicelab-male"] === false && voices["voicelab-female"] === false);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Ustun bosilgandan keyin (yangi fayl yuklangaç) namuna eşitiladi.
  useEffect(() => {
    if (!touched) return;
    player.play();
  }, [player, touched]);

  const peaks = COLUMNS[column].peaks;
  const share = status.duration > 0 ? status.currentTime / status.duration : 0;
  const level = status.playing
    ? peaks[Math.min(peaks.length - 1, Math.floor(share * peaks.length))] / 100
    : 0;

  const pick = (i: number) => {
    Haptics.selectionAsync().catch(() => {});
    if (i === column) {
      if (status.playing) player.pause();
      else {
        if (status.didJustFinish || share > 0.98) player.seekTo(0);
        player.play();
      }
      setTouched(true);
      return;
    }
    setTouched(true);
    setColumn(i);
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const locked = column === 2 && !open;
  const done = () => {
    if (locked) {
      player.pause();
      router.push("/premium");
      return;
    }
    setVoice(
      column === 2 ? (female ? "voicelab-female" : "voicelab-male") : column === 1 ? "edge-female" : "edge-male"
    );
    close();
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: C.bg,
        paddingTop: insets.top,
        paddingBottom: Math.max(insets.bottom, 20),
      }}
    >
      <TopBar onBack={close} />
      <Title style={{ paddingHorizontal: EDGE, marginTop: 8 }}>Kim gapirsin?</Title>
      <View
        accessibilityRole="radiogroup"
        onLayout={(e) => setFull(Math.min(560, e.nativeEvent.layout.height))}
        style={styles.columns}
      >
        {full > 0 &&
          COLUMNS.slice(0, noNatural ? 2 : 3).map((c, i) => (
            <Column
              key={c.name}
              name={c.name}
              note={i === 2 ? (naturalDown ? "Işlamayapti" : open ? "" : "Premium") : ""}
              chosen={i === column}
              level={i === column ? level : 0}
              full={full}
              onPress={() => pick(i)}
            />
          ))}
      </View>
      <View style={styles.bottom}>
        {column === 2 && open && (
          <View style={styles.genders} accessibilityRole="radiogroup">
            {[false, true].map((f) => (
              <Pressable
                key={String(f)}
                onPress={() => setFemale(f)}
                accessibilityRole="radio"
                accessibilityState={{ checked: female === f }}
                style={[styles.gender, female === f && { backgroundColor: C.column }]}
              >
                <T size={15} color={female === f ? C.text : C.soft}>
                  {f ? "Ayol ovozi" : "Erkak ovozi"}
                </T>
              </Pressable>
            ))}
          </View>
        )}
        <Button
          label={locked ? "Premium bilan oçiş" : naturalDown && column === 2 ? "Hozirça işlamayapti" : "Tayyor"}
          disabled={!locked && naturalDown && column === 2}
          onPress={done}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flex: 1, marginVertical: 20, paddingHorizontal: EDGE, flexDirection: "row", alignItems: "center", gap: 12 },
  column: { borderRadius: 53, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, overflow: "hidden" },
  bottom: { paddingHorizontal: EDGE, gap: 14 },
  genders: { flexDirection: "row", gap: 8 },
  gender: { flex: 1, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});
