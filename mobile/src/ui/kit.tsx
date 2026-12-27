import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { C, F } from "./theme";

type Weight = keyof typeof F;

interface TProps extends TextProps {
  size?: number;
  weight?: Weight;
  color?: string;
  /** Qator balandligi, harf ölçamiga nisbatan. */
  line?: number;
  /** Harflar orasi, harf ölçamiga nisbatan. */
  track?: number;
  style?: StyleProp<TextStyle>;
}

/** Ilovadagi hamma matn. Telefonda yirik şrift yoqilsa ham ekran buzilmaydi. */
export function T({
  size = 15,
  weight = "bold",
  color = C.text,
  line = 1.3,
  track = 0,
  style,
  ...rest
}: TProps) {
  // Qator zic bölsa iOS harfning tepasini (ö nuqtalari, katta raqam) kesadi.
  // Tepadan joy beramiz va uni manfiy margin bilan qaytaramiz: joylaşuv özgarmaydi.
  const room = line < 1.3 ? Math.ceil(size * (1.38 - line)) : 0;
  const flat = room ? StyleSheet.flatten(style) : undefined;
  const top = Number(flat?.marginTop ?? flat?.marginVertical ?? flat?.margin ?? 0) || 0;
  const padTop = Number(flat?.paddingTop ?? flat?.paddingVertical ?? flat?.padding ?? 0) || 0;
  return (
    <Text
      maxFontSizeMultiplier={size > 30 ? 1.05 : 1.2}
      {...rest}
      style={[
        {
          fontFamily: F[weight],
          fontSize: size,
          lineHeight: Math.round(size * line),
          letterSpacing: size * track,
          color,
        },
        style,
        room > 0 && { paddingTop: padTop + room, marginTop: top - room },
      ]}
    />
  );
}

export function Title({ size = 32, ...rest }: TProps) {
  return (
    <T
      accessibilityRole="header"
      size={size}
      weight="black"
      line={1.1}
      track={-0.03}
      {...rest}
    />
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  kind?: "white" | "dark" | "text";
  /** Yozuv rangi; odatda `kind` dan olinadi. */
  ink?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  busy = false,
  disabled = false,
  kind = "white",
  ink: givenInk,
  style,
}: ButtonProps) {
  const ink = givenInk ?? (kind === "white" ? C.bg : kind === "dark" ? C.text : C.body);
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy || disabled }}
      style={({ pressed }) => [
        styles.button,
        kind === "white" && { backgroundColor: C.text },
        kind === "dark" && { backgroundColor: C.bg },
        kind === "text" && styles.textButton,
        disabled && { opacity: 0.5 },
        pressed && styles.pressed,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <T
          size={kind === "text" ? 15 : 16}
          weight={kind === "text" ? "bold" : "black"}
          color={ink}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {label}
        </T>
      )}
    </Pressable>
  );
}

interface IconButtonProps {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function IconButton({ label, onPress, style, children }: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}

export function BackButton({
  onPress,
  style,
}: {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <IconButton label="Orqaga" onPress={onPress} style={style}>
      <Svg width={24} height={24} fill="none">
        <Path
          d="M14.5 4.5L7 12l7.5 7.5"
          stroke={C.text}
          strokeWidth={3.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </IconButton>
  );
}

export function CloseIcon() {
  return (
    <Svg width={20} height={20} fill="none">
      <Path d="M3 3l14 14M17 3L3 17" stroke={C.text} strokeWidth={3.2} strokeLinecap="round" />
    </Svg>
  );
}

export function PlayIcon({ size = 72 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 72 72">
      <Path
        d="M24 16.5 L54 36 L24 55.5 Z"
        fill={C.text}
        stroke={C.text}
        strokeWidth={9}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Tepada turadigan "Orqaga" qatori. */
export function TopBar({ onBack, children }: { onBack: () => void; children?: ReactNode }) {
  return (
    <View style={styles.topBar}>
      <BackButton onPress={onBack} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 56,
    borderRadius: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  textButton: { height: 48, borderRadius: 24 },
  pressed: { transform: [{ scale: 0.96 }] },
  icon: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  topBar: {
    height: 56,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
  },
});
