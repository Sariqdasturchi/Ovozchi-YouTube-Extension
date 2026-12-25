import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getPayOptions } from "../lib/api";
import { DEFAULTS } from "../lib/config";
import { formatUzs, useStore } from "../lib/store";
import { Button, T, Title, TopBar } from "../ui/kit";
import { C, EDGE } from "../ui/theme";

export default function Premium() {
  const insets = useSafeAreaInsets();
  const calm = useReducedMotion();
  const { me } = useStore();
  const total = Math.round((me?.limits?.premiumMonthlyTotalSeconds ?? DEFAULTS.premiumMonthlyTotalSeconds) / 60);
  const natural = Math.round((me?.limits?.premiumMonthlyNaturalSeconds ?? DEFAULTS.premiumMonthlyNaturalSeconds) / 60);
  const free = Math.round((me?.limits?.freeDailySeconds ?? DEFAULTS.freeDailySeconds) / 60);
  const [progress, setProgress] = useState(calm ? 1 : 0);
  const minutes = Math.round(free + (total - free) * progress);
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    getPayOptions().then((res) => {
      const month = res.data?.products?.find((p) => p.id === "premium_month");
      if (alive && res.ok && month) setPrice(month.priceUzs);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (calm) return;
    let frame = 0;
    const began = Date.now() + 350;
    const step = () => {
      const k = Math.min(1, Math.max(0, (Date.now() - began) / 1100));
      setProgress(1 - Math.pow(1 - k, 4));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [calm]);

  const promo = price !== null && price < DEFAULTS.monthPriceUzs;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <TopBar onBack={() => router.back()} />
      <Title size={38} line={1.02} track={-0.045} style={{ paddingHorizontal: EDGE, marginTop: 4, marginBottom: 28 }}>
        Köproq tinglang
      </Title>
      <View
        style={{
          flex: 1,
          backgroundColor: C.lime,
          borderTopLeftRadius: 44,
          borderTopRightRadius: 44,
          paddingBottom: Math.max(insets.bottom, 20),
        }}
      >
        <ScrollView contentContainerStyle={{ paddingHorizontal: 32, paddingTop: 28, paddingBottom: 20 }} bounces={false}>
          <View accessible accessibilityLabel={`${total} daqiqa har oy, ${natural} tasi Tabiiy ovozda`}>
            <T
              size={104}
              weight="black"
              line={1}
              track={-0.06}
              color={C.bg}
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1}
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {minutes}
            </T>
            <T size={18} weight="black" line={1.2} track={-0.02} color={C.bg} style={{ marginTop: 6 }}>
              daqiqa har oy, {natural} tasi Tabiiy ovozda
            </T>
          </View>
          <T size={24} weight="black" line={1.1} track={-0.03} color={C.bg} style={{ marginTop: 36 }}>
            {formatUzs(promo ? DEFAULTS.monthPriceUzs : (price ?? DEFAULTS.monthPriceUzs))} oyiga
          </T>
          {promo && price !== null && (
            <T size={14} line={1.35} color={C.bg} style={{ marginTop: 8 }}>
              Birinçi 100 kişiga ilk oy {formatUzs(price)}
            </T>
          )}
        </ScrollView>
        <Button kind="dark" label="Premium oliş" onPress={() => router.push("/tolov")} style={{ marginHorizontal: EDGE }} />
      </View>
    </View>
  );
}
