import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "../lib/store";
import { Bars } from "../ui/bars";
import { Button, T, Title } from "../ui/kit";
import { C, EDGE } from "../ui/theme";

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { signIn, setWelcomed } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = () => {
    setWelcomed(true);
    router.replace("/");
  };

  const enter = async () => {
    setBusy(true);
    setError("");
    const result = await signIn();
    setBusy(false);
    if (result.ok) start();
    else if (!result.cancelled) setError(result.error);
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: C.bg,
        paddingHorizontal: EDGE,
        paddingTop: insets.top,
        paddingBottom: Math.max(insets.bottom, 20),
      }}
    >
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Bars mode="breathe" width={45} gap={21} min={45} heights={[211, 152, 104]} />
        <Animated.View entering={FadeInDown.duration(500).delay(150)} style={{ marginTop: 48 }}>
          <Title size={52} track={-0.04} style={{ textAlign: "center" }}>
            Ovozchi
          </Title>
          <T size={20} weight="medium" color={C.body} line={1.35} style={{ textAlign: "center", marginTop: 12 }}>
            Xorijiy videoni özbekça tinglang
          </T>
        </Animated.View>
      </View>
      <View style={{ gap: 8 }}>
        {error ? (
          <T size={16} color={C.body} accessibilityLiveRegion="assertive" style={{ textAlign: "center", marginBottom: 6 }}>
            {error}
          </T>
        ) : null}
        <Button label="Google bilan kiriş" onPress={enter} busy={busy} />
        <Button kind="text" label="Kirmasdan sinaş" onPress={start} disabled={busy} />
      </View>
    </View>
  );
}
