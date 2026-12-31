import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getPayOptions } from "../lib/api";
import { getPlans, planLines, refreshPlans, type Plan } from "../lib/plans";
import { formatUzs, useStore } from "../lib/store";
import { Button, T, Title, TopBar } from "../ui/kit";
import { C, EDGE } from "../ui/theme";

function Card({
  plan,
  current,
  monthPrice,
  onSale,
  freeMinPerDay,
}: {
  plan: Plan;
  current: boolean;
  /** Şu odam birinçi oy uçun haqiqatda tölaydigan narx. */
  monthPrice: number | null;
  /** Server uni ilovadan ham sotadi. */
  onSale: boolean;
  freeMinPerDay: number | null;
}) {
  const main = plan.id === "premium";
  const ink = main ? C.bg : C.text;
  const quiet = main ? C.bg : C.body;
  // Aksiya narxi server uni bersa va şu odam hali işlatmagan bölsa körinadi.
  const first = monthPrice ?? plan.firstMonthPriceUzs;
  const promo = main && plan.firstMonthPriceUzs !== undefined && first !== undefined && first < plan.priceUzs;
  const price = promo ? first : plan.priceUzs;

  return (
    <View
      style={[
        styles.card,
        main && { backgroundColor: C.lime },
        plan.id === "free" && { backgroundColor: C.panel },
        plan.id === "pro" && styles.outline,
      ]}
    >
      <View style={styles.head}>
        <T size={20} weight="black" track={-0.02} color={ink}>
          {plan.name}
        </T>
        {current ? (
          <T size={14} color={quiet}>
            Hozirgi tarifingiz
          </T>
        ) : (plan.badge && !onSale) || (promo && plan.firstMonthNote) ? (
          <T size={14} color={main ? C.bg : C.lime} style={{ flexShrink: 1, textAlign: "right" }}>
            {onSale ? plan.firstMonthNote : (plan.badge ?? plan.firstMonthNote)}
          </T>
        ) : null}
      </View>

      <View accessible style={{ marginTop: 10 }}>
        <T size={44} weight="black" line={1.1} track={-0.045} color={ink} numberOfLines={1} adjustsFontSizeToFit>
          {formatUzs(price)}
        </T>
        <T size={15} color={quiet} style={{ marginTop: 2 }}>
          {promo ? `birinçi oy, keyin oyiga ${formatUzs(plan.priceUzs)}` : plan.periodLabel}
        </T>
      </View>

      <View style={{ marginTop: 22, gap: 14 }}>
        {planLines(plan, freeMinPerDay).map((line) => (
          <View key={line.title} accessible>
            <T size={16} weight="black" line={1.3} track={-0.01} color={ink}>
              {line.title}
            </T>
            {line.note ? (
              <T size={14} weight="medium" line={1.35} color={quiet} style={{ marginTop: 2 }}>
                {line.note}
              </T>
            ) : null}
          </View>
        ))}
      </View>

      {!onSale && plan.unavailableReason ? (
        <View accessible style={{ marginTop: 22 }}>
          <T size={14} color={C.text}>
            Nega hali yopiq?
          </T>
          <T size={14} weight="medium" line={1.35} color={C.body} style={{ marginTop: 2 }}>
            {plan.unavailableReason}
          </T>
        </View>
      ) : null}

      {plan.id === "free" ? null : onSale ? (
        <Button
          kind={main ? "dark" : undefined}
          label={current ? "Uzaytiriş" : `${plan.name} oliş`}
          onPress={() => router.push({ pathname: "/tolov", params: { tarif: plan.id } })}
          style={{ marginTop: 26 }}
        />
      ) : (
        <Button
          disabled
          label="Hozirça sotuvda emas"
          onPress={() => {}}
          style={{ marginTop: 22, backgroundColor: C.column }}
          ink={C.text}
        />
      )}
    </View>
  );
}

export default function Tariffs() {
  const insets = useSafeAreaInsets();
  const { me, signedIn } = useStore();
  const [tariffs, setTariffs] = useState(getPlans);
  const [monthPrice, setMonthPrice] = useState<number | null>(null);
  const [proOnSale, setProOnSale] = useState(false);
  const freeMinPerDay = me?.limits?.freeDailySeconds ? Math.round(me.limits.freeDailySeconds / 60) : null;

  useEffect(() => {
    let alive = true;
    refreshPlans().then((next) => {
      if (alive) setTariffs(next);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Aksiya har kimga bir marta: kirgandan keyin narx özgarişi mumkin.
  useEffect(() => {
    let alive = true;
    getPayOptions().then((res) => {
      const products = res.data?.products;
      if (!alive || !res.ok || !Array.isArray(products)) return;
      const month = products.find((p) => p.id === "premium_month");
      if (month) setMonthPrice(month.priceUzs);
      // /api/tariflar da Pro "yopiq": eski APK uni sota olmaydi. Bu versiya
      // sotuvni tölov röyxatidan biladi.
      setProOnSale(products.some((p) => p.id === "pro_month"));
    });
    return () => {
      alive = false;
    };
  }, [signedIn]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <TopBar onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: Math.max(insets.bottom, 20) + 8 }}
      >
        <Title size={38} line={1.02} track={-0.045} style={{ paddingHorizontal: EDGE - 16, marginBottom: 24 }}>
          Tariflar
        </Title>
        <View style={{ gap: 12 }}>
          {tariffs.plans.map((plan) => (
            <Card
              key={plan.id}
              plan={plan}
              current={(me?.tier ?? me?.plan) === plan.id}
              monthPrice={monthPrice}
              onSale={plan.id === "pro" ? plan.available || proOnSale : plan.available}
              freeMinPerDay={freeMinPerDay}
            />
          ))}
        </View>
        <T size={14} weight="medium" line={1.4} color={C.soft} style={{ paddingHorizontal: EDGE - 16, marginTop: 20 }}>
          {tariffs.note}
        </T>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 36, padding: 26 },
  outline: { borderWidth: 2, borderColor: C.track, padding: 24 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
});
