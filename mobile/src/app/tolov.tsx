import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createCheckout,
  getOrderStatus,
  getPayOptions,
  type PayOptions,
  type ProductId,
} from "../lib/api";
import { DEFAULTS } from "../lib/config";
import { getPlans, planLines } from "../lib/plans";
import { formatUzs, useStore } from "../lib/store";
import { Button, T, Title, TopBar } from "../ui/kit";
import { C, EDGE } from "../ui/theme";

export default function Payment() {
  const insets = useSafeAreaInsets();
  const { signedIn, signIn, refreshMe } = useStore();
  const { tarif } = useLocalSearchParams<{ tarif?: string }>();
  const pro = tarif === "pro";
  const planName = pro ? "Pro" : "Premium";
  const [term, setTerm] = useState<ProductId>(pro ? "pro_month" : "premium_month");
  const [options, setOptions] = useState<PayOptions | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [order, setOrder] = useState<{ id: number; url: string; term: ProductId } | null>(null);
  const finished = useRef(false);

  const loadOptions = useCallback(async () => {
    const res = await getPayOptions();
    if (res.ok && res.data) setOptions(res.data);
    return res.ok ? res.data : null;
  }, []);
  // Kirgandan keyin narx özgarişi mumkin: aksiya har kimga bir marta.
  useEffect(() => {
    let alive = true;
    getPayOptions().then((res) => {
      if (alive && res.ok && res.data) setOptions(res.data);
    });
    return () => {
      alive = false;
    };
  }, [signedIn]);

  const priceOf = (id: ProductId, fallback: number) =>
    options?.products.find((p) => p.id === id)?.priceUzs ?? fallback;
  // Aksiyasiz oylik narx.
  const plan = getPlans().plans.find((p) => p.id === (pro ? "pro" : "premium"));
  const fullMonth = plan?.priceUzs ?? DEFAULTS.monthPriceUzs;
  const month = priceOf(pro ? "pro_month" : "premium_month", fullMonth);
  const year = priceOf("premium_year", DEFAULTS.yearPriceUzs);

  // Telegram'da tölov tasdiqlanişini kutamiz.
  const orderId = order?.id;
  useEffect(() => {
    if (!orderId) return;
    let alive = true;
    let checking = false;
    const check = async () => {
      if (checking || finished.current || AppState.currentState !== "active") return;
      checking = true;
      const status = await getOrderStatus(orderId);
      checking = false;
      if (!alive || finished.current) return;
      if (status === "paid") {
        finished.current = true;
        await refreshMe();
        router.replace("/tayyor");
      } else if (status === "cancelled" || status === "failed") {
        setOrder(null);
        setNote("Tölov tasdiqlanmadi. Qaytadan urinib köring yoki Yordamga yozing.");
      }
    };
    const timer = setInterval(check, 6000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [orderId, refreshMe]);

  const openTelegram = (url: string) =>
    Linking.openURL(url).catch(() => setNote("Telegramni oçib bölmadi. U örnatilganini tekşiring."));

  const pay = async () => {
    setNote("");
    if (order && order.term === term) {
      openTelegram(order.url);
      return;
    }
    setBusy(true);
    try {
      if (!signedIn) {
        const result = await signIn();
        // Kirgandan keyin narx yangilanadi, şuning uçun tölov alohida bosiladi.
        if (!result.ok && !result.cancelled) setNote(result.error);
        return;
      }
      const current = options ?? (await loadOptions());
      const provider = current?.providers.includes("manual") ? "manual" : current?.providers[0];
      if (!provider) {
        setNote(current ? "Tölov tez orada ulanadi." : "Serverga ulanib bölmadi. Internetni tekşiring.");
        return;
      }
      const res = await createCheckout(term, provider);
      if (!res.ok || !res.data?.redirectUrl) {
        setNote(res.error ?? "Tölovni boşlab bölmadi. Yordamga yozing.");
        return;
      }
      setOrder({ id: res.data.orderId, url: res.data.redirectUrl, term });
      setNote("Botda çekni yuboring. Tasdiqlangaç, " + planName + " özi yoqiladi.");
      openTelegram(res.data.redirectUrl);
    } finally {
      setBusy(false);
    }
  };

  const cards: { id: ProductId; name: string; price: number; note: string }[] = [
    {
      id: pro ? "pro_month" : "premium_month",
      name: "Bir oy",
      price: month,
      note: month < fullMonth ? `Keyingi oylar ${formatUzs(fullMonth)}` : "Istalgan payt uzaytirasiz",
    },
    // Pro hozirça faqat oylik.
    ...(pro ? [] : [{ id: "premium_year" as const, name: "Bir yil", price: year, note: "Ikki oy tekinga" }]),
  ];

  return (
    <View
      style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 20) }}
    >
      <TopBar onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 8, paddingBottom: 20 }}>
        <Title style={{ marginBottom: 32 }}>{pro ? "Pro tarifi" : "Qança muddatga?"}</Title>
        <View accessibilityRole="radiogroup" style={{ gap: 16 }}>
          {cards.map((card) => {
            const on = term === card.id;
            const ink = on ? C.bg : C.text;
            return (
              <Pressable
                key={card.id}
                onPress={() => setTerm(card.id)}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: on ? C.lime : C.column },
                  pressed && { transform: [{ scale: 0.98 }] },
                ]}
              >
                <T size={15} color={ink}>
                  {card.name}
                </T>
                <T
                  size={32}
                  weight="black"
                  line={1.15}
                  track={-0.045}
                  color={ink}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{ marginTop: 4 }}
                >
                  {formatUzs(card.price)}
                </T>
                <T size={14} color={ink} style={{ marginTop: 6 }}>
                  {card.note}
                </T>
              </Pressable>
            );
          })}
        </View>
        {plan && (
          <View style={{ marginTop: 28, paddingHorizontal: 4, gap: 12 }}>
            {planLines(plan, null, term === "premium_year").map((line) => (
              <View key={line.title} accessible>
                <T size={15}>{line.title}</T>
                {line.note ? (
                  <T size={14} weight="medium" line={1.35} color={C.soft} style={{ marginTop: 2 }}>
                    {line.note}
                  </T>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: EDGE, gap: 14 }}>
        {note ? (
          <T size={14} color={C.body} accessibilityLiveRegion="polite" style={{ textAlign: "center" }}>
            {note}
          </T>
        ) : null}
        <Button
          label={
            !signedIn ? "Google bilan kiriş" : order && order.term === term ? "Telegramga qaytiş" : "Telegram orqali tölaş"
          }
          onPress={pay}
          busy={busy}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 136, borderRadius: 44, paddingHorizontal: 28, paddingVertical: 24, justifyContent: "center" },
});
