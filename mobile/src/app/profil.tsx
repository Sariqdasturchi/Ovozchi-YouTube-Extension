import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getMinutesBotLink } from "../lib/api";
import { DEFAULTS, IS_PLAY, LINKS } from "../lib/config";
import { minutesLeft, useStore } from "../lib/store";
import { Button, T, Title, TopBar } from "../ui/kit";
import { C, EDGE } from "../ui/theme";

function formatDate(value: string): string {
  const d = new Date(value);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function Item({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [{ minHeight: 52, justifyContent: "center" }, pressed && { opacity: 0.6 }]}
    >
      <Title size={24} accessibilityRole="text" numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Title>
    </Pressable>
  );
}

export default function Profile() {
  const insets = useSafeAreaInsets();
  const { me, signedIn, signIn, signOut, deleteAccount, refreshMe } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const premium = me?.plan === "premium";
  const left = minutesLeft(me);
  const limit = me?.edgeDailyLimitSec || DEFAULTS.freeDailySeconds;
  const share = left === null || !me ? 1 : Math.min(1, (me.edgeRemainingTodaySec ?? 0) / limit);

  useFocusEffect(
    useCallback(() => {
      refreshMe();
    }, [refreshMe])
  );

  const note = !me
    ? "Daqiqalarni körsatib bölmadi. Internetni tekşiring."
    : left === null
      ? "Hozirça daqiqalar çeklanmagan"
      : premium
        ? me.edgePeriod === "month"
          ? `daqiqa bu oyga qoldi, ${Math.floor((me.naturalRemainingSec ?? 0) / 60)} tasi Tabiiy ovozda`
          : `daqiqa bugunga qoldi. Tabiiy ovozda ${Math.floor((me.naturalRemainingSec ?? 0) / 60)} ta.`
        : `daqiqa qoldi. Ertaga yana ${Math.round(limit / 60)} ta.`;

  const enter = async () => {
    setBusy(true);
    setError("");
    const result = await signIn();
    setBusy(false);
    if (!result.ok && !result.cancelled) setError(result.error);
  };

  const leave = () =>
    Alert.alert("Hisobdan çiqasizmi?", "Körganlaringiz telefonda qoladi.", [
      { text: "Yöq", style: "cancel" },
      { text: "Çiqiş", style: "destructive", onPress: () => signOut() },
    ]);

  const remove = () =>
    Alert.alert(
      "Hisobni butunlay öçirasizmi?",
      `${premium ? "Premium va qolgan daqiqalar" : "Qolgan daqiqalar"} öçadi. Tölangan buyurtmalar summasi va sanasi ismsiz saqlanadi. Buni qaytarib bölmaydi.`,
      [
        { text: "Bekor qiliş", style: "cancel" },
        {
          text: "Hisobni öçiriş",
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            setError("");
            const problem = await deleteAccount();
            setBusy(false);
            if (problem) setError(problem);
            else Alert.alert("Hisob öçirildi", "Körganlaringiz faqat şu telefonda qoldi.");
          },
        },
      ]
    );

  const buyMinutes = async () => {
    setError("");
    const res = await getMinutesBotLink();
    const url = res.data?.url;
    if (url) Linking.openURL(url).catch(() => setError("Telegramni oçib bölmadi."));
    else setError(res.error ?? "Tölov botini oçib bölmadi.");
  };

  const page = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <TopBar onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: EDGE,
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom, 20),
        }}
      >
        <View accessible accessibilityLabel={left === null ? note : `${left} ${note}`}>
          {left !== null && (
            <T size={104} weight="black" line={1} track={-0.06} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>
              {left}
            </T>
          )}
          <T size={17} line={1.25} style={{ marginTop: 6 }}>
            {note}
          </T>
        </View>
        <View style={{ height: 24, borderRadius: 12, marginTop: 24, backgroundColor: C.track, overflow: "hidden" }}>
          <View
            style={{
              height: 24,
              borderRadius: 12,
              backgroundColor: me ? C.lime : C.track,
              width: `${share * 100}%`,
            }}
          />
        </View>

        <View style={{ marginTop: 24, marginBottom: 20 }}>
          <Item label="Körganlarim" onPress={() => router.push("/tarix")} />
          <Item label="Ovoz" onPress={() => router.push("/ovoz")} />
          {IS_PLAY ? null : premium ? (
            <Item label="Daqiqa qöşiş" onPress={buyMinutes} />
          ) : (
            <Item label="Premium" onPress={() => router.push("/premium")} />
          )}
          <Item label="Yordam" onPress={() => Linking.openURL(LINKS.help).catch(() => setError(`Bizga yozing: ${LINKS.help.replace("mailto:", "")}`))} />
        </View>

        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          {error ? (
            <T size={14} color={C.body} accessibilityLiveRegion="assertive" style={{ marginBottom: 12 }}>
              {error}
            </T>
          ) : null}
          {signedIn ? (
            <>
              <T size={14} weight="medium" color={C.soft} numberOfLines={1}>
                {[me?.email, premium && me?.premiumUntil ? `Premium ${formatDate(me.premiumUntil)} gaça` : ""]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
              <Pressable
                onPress={leave}
                disabled={busy}
                accessibilityRole="button"
                style={({ pressed }) => [{ height: 52, justifyContent: "center" }, pressed && { opacity: 0.6 }]}
              >
                <T size={15} color={C.soft}>
                  Hisobdan çiqiş
                </T>
              </Pressable>
              <Pressable
                onPress={remove}
                disabled={busy}
                accessibilityRole="button"
                style={({ pressed }) => [{ height: 48, justifyContent: "center" }, pressed && { opacity: 0.6 }]}
              >
                <T size={14} weight="medium" color={C.soft}>
                  {busy ? "Öçirilmoqda" : "Hisobni öçiriş"}
                </T>
              </Pressable>
            </>
          ) : (
            <Button label="Google bilan kiriş" onPress={enter} busy={busy} style={{ marginBottom: 8 }} />
          )}
          <View style={{ flexDirection: "row", gap: 20 }}>
            {[
              { label: "Maxfiylik", open: () => (IS_PLAY ? router.push("/maxfiylik") : page(LINKS.privacy)) },
              // Ofertada narxlar bor.
              ...(IS_PLAY ? [] : [{ label: "Oferta", open: () => page(LINKS.terms) }]),
            ].map(({ label, open }) => (
              <Pressable
                key={label}
                onPress={open}
                accessibilityRole="link"
                style={{ height: 44, justifyContent: "center" }}
              >
                <T size={13} weight="medium" color={C.soft}>
                  {label}
                </T>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
