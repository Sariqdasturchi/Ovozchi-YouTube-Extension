import {
  Nunito_500Medium,
  Nunito_700Bold,
  Nunito_900Black,
  useFonts,
} from "@expo-google-fonts/nunito";
import { SplashScreen, Stack, type ErrorBoundaryProps } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { IS_PLAY } from "../lib/config";
import { StoreProvider, useStore } from "../lib/store";
import { Message } from "../ui/message";
import { C } from "../ui/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Kutilmagan xatoda oq ekran örniga tuşunarli xabar. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Message
          picture="internet"
          title="Xatolik yuz berdi"
          text="Ekranni qayta oçib köring"
          main="Qayta oçiş"
          onMain={() => retry()}
        />
      </View>
    </SafeAreaProvider>
  );
}

function Screens() {
  const { ready } = useStore();
  const [fontsLoaded, fontError] = useFonts({
    Nunito_500Medium,
    Nunito_700Bold,
    Nunito_900Black,
  });
  const show = ready && (fontsLoaded || Boolean(fontError));

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);
  useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);

  if (!show) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: C.bg },
      }}
    >
      <Stack.Screen name="index" options={{ animation: "fade" }} />
      <Stack.Screen name="kirish" options={{ animation: "fade", gestureEnabled: false }} />
      <Stack.Screen name="qidiruv" options={{ animation: "fade" }} />
      {/* iOS 26 da "orqaga" suriş butun ekranda işlaydi va vaqt çiziğini suriş bilan
          töqnaşadi: pleyerda faqat ekran çetidan boşlansin. */}
      <Stack.Screen name="pleyer" options={{ gestureResponseDistance: { end: 28 } }} />
      {/* Şaffof modal ostidagi pleyer oynada qoladi, aks holda YouTube videoni böşatib yuboradi. */}
      <Stack.Screen
        name="ovoz"
        options={{ presentation: "containedTransparentModal", animation: "slide_from_bottom" }}
      />
      <Stack.Screen name="profil" />
      <Stack.Screen name="tarix" />
      <Stack.Screen name="maxfiylik" />
      {/* Play ilovasida bu sahifalar ovozchi:// havolasi bilan ham oçilmaydi. */}
      <Stack.Protected guard={!IS_PLAY}>
        <Stack.Screen name="premium" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="tolov" />
        <Stack.Screen name="tayyor" options={{ animation: "fade", gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Screen name="auth" options={{ animation: "none" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <StoreProvider>
        <Screens />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
