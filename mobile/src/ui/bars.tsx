import { useEffect } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { C } from "./theme";

/** Ovozçining uç çiziği: logotip, yuklaniş va jonli ovoz balandligi. */

export function Logo({ height = 34 }: { height?: number }) {
  const k = height / 34;
  return (
    <View
      accessible={false}
      style={{ flexDirection: "row", alignItems: "center", gap: 3.5 * k }}
    >
      {[34, 22, 12].map((h) => (
        <View
          key={h}
          style={{
            width: 7 * k,
            height: h * k,
            borderRadius: 3.5 * k,
            backgroundColor: C.lime,
          }}
        />
      ))}
    </View>
  );
}

function Bar({
  value,
  width,
  min,
  max,
  color,
}: {
  value: SharedValue<number>;
  width: number;
  min: number;
  max: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => ({
    height: min + (max - min) * value.get(),
  }));
  return (
    <Animated.View
      style={[{ width, borderRadius: width / 2, backgroundColor: color }, style]}
    />
  );
}

interface BarsProps {
  /** "wave" — kutiş, "breathe" — kiriş ekrani, "level" — `level` böyiça. */
  mode: "wave" | "breathe" | "level" | "flat";
  /** 0..1, faqat "level" uçun. */
  level?: number;
  width?: number;
  gap?: number;
  /** Uç çiziqning eng katta balandligi. */
  heights?: [number, number, number];
  min?: number | [number, number, number];
  color?: string;
  style?: StyleProp<ViewStyle>;
}

export function Bars({
  mode,
  level = 0,
  width = 26,
  gap = 14,
  heights = [122, 114, 106],
  min = 26,
  color = C.lime,
  style,
}: BarsProps) {
  const calm = useReducedMotion();
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  const c = useSharedValue(0);

  useEffect(() => {
    const all = [a, b, c];
    if (mode === "level") return;
    if (mode === "flat") {
      all.forEach((v) => (v.set(withTiming(0, { duration: 250 }))));
      return;
    }
    if (calm) {
      all.forEach((v) => (v.set(mode === "wave" ? 0.5 : 1)));
      return;
    }
    const ease = { duration: mode === "wave" ? 420 : 1700, easing: Easing.inOut(Easing.sin) };
    all.forEach((v, i) => {
      const loop = withRepeat(
        withSequence(withTiming(mode === "wave" ? 0 : 0.82, ease), withTiming(1, ease)),
        -1
      );
      v.set(withDelay(
        i * (mode === "wave" ? 140 : 120),
        withSequence(withSpring(1, { damping: 14, stiffness: 120 }), loop)
      ));
    });
    return () => all.forEach((v) => cancelAnimation(v));
  }, [mode, calm, a, b, c]);

  useEffect(() => {
    if (mode !== "level") return;
    const goal = calm ? (level > 0 ? 0.6 : 0) : Math.min(1, level);
    a.set(withTiming(goal, { duration: 90 }));
    b.set(withDelay(60, withTiming(goal * 0.85, { duration: 110 })));
    c.set(withDelay(120, withTiming(goal * 0.7, { duration: 130 })));
  }, [level, mode, calm, a, b, c]);

  const tallest = Math.max(...heights);
  return (
    <View
      accessible={false}
      style={[
        { flexDirection: "row", alignItems: "center", justifyContent: "center", gap, height: tallest },
        style,
      ]}
    >
      {[a, b, c].map((v, i) => (
        <Bar
          key={i}
          value={v}
          width={width}
          min={Array.isArray(min) ? min[i] : min}
          max={heights[i]}
          color={color}
        />
      ))}
    </View>
  );
}
