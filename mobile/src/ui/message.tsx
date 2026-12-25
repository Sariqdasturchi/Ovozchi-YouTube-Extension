import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackButton, Button, T, Title } from "./kit";
import { C, EDGE } from "./theme";

export type Picture = "limit" | "internet" | "subtitr" | "tayyor";

/** Uç çiziqdan yasalgan rasmlar. */
function Drawing({ name }: { name: Picture }) {
  const bar = (
    key: string,
    width: number,
    height: number,
    color: string,
    left: number,
    top: number,
    turn = 0
  ) => (
    <View
      key={key}
      style={{
        position: "absolute",
        left: left - width / 2,
        top: top - height / 2,
        width,
        height,
        borderRadius: Math.min(width, height) / 2,
        backgroundColor: color,
        transform: [{ rotate: `${turn}deg` }],
      }}
    />
  );
  const gray = "#3F3F45";
  let bars: ReactNode;
  if (name === "limit") {
    bars = [0, 1, 2].map((i) =>
      bar(`l${i}`, 60, 60, i ? C.track : C.lime, 45 + i * 90, 115)
    );
  } else if (name === "internet") {
    bars = [
      bar("a", 45, 211, gray, 34, 115),
      bar("b", 45, 160, gray, 114, 130, 14),
      bar("c", 45, 104, gray, 206, 152, 38),
    ];
  } else if (name === "subtitr") {
    bars = [
      bar("a", 260, 34, gray, 135, 55),
      bar("b", 190, 34, gray, 135, 117),
      bar("c", 110, 34, gray, 135, 179),
    ];
  } else {
    bars = [
      bar("a", 44, 124, C.lime, 76, 143, -45),
      bar("b", 44, 228, C.lime, 169, 106, 45),
    ];
  }
  return (
    <View accessible={false} style={styles.drawing}>
      {bars}
    </View>
  );
}

interface MessageProps {
  picture: Picture;
  title: string;
  text: string;
  main: string;
  onMain: () => void;
  busy?: boolean;
  alt?: string;
  onAlt?: () => void;
  onBack?: () => void;
}

export function Message(props: MessageProps) {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      accessibilityViewIsModal
      style={[
        styles.screen,
        {
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom, 20),
          paddingLeft: EDGE + insets.left,
          paddingRight: EDGE + insets.right,
        },
      ]}
    >
      {props.onBack && (
        <BackButton onPress={props.onBack} style={{ position: "absolute", left: 12, top: insets.top + 4, zIndex: 2 }} />
      )}
      <View style={styles.middle}>
        <Drawing name={props.picture} />
        <Title style={styles.center}>{props.title}</Title>
        <T size={19} weight="medium" color={C.body} line={1.35} style={[styles.center, { marginTop: 14 }]}>
          {props.text}
        </T>
      </View>
      <View style={{ gap: 8 }}>
        <Button label={props.main} onPress={props.onMain} busy={props.busy} />
        {props.alt && props.onAlt && (
          <Button kind="text" label={props.alt} onPress={props.onAlt} />
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, backgroundColor: C.bg },
  middle: { flex: 1, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
  drawing: { width: 270, height: 230, marginBottom: 36 },
});
