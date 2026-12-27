import { router } from "expo-router";
import { useState } from "react";
import { Linking, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { LINKS } from "../lib/config";
import { TopBar } from "../ui/kit";
import { Message } from "../ui/message";
import { C } from "../ui/theme";

const DELETE_PAGE = "https://ovozchi.uz/hisobni-ochirish";

// Saytning menyusi va pastki qismi narxlar sahifasiga olib boradi: faqat matn qoladi.
const ONLY_TEXT = `(function () {
  var add = function () {
    var s = document.createElement("style");
    s.textContent = "header, footer { display: none !important; }";
    (document.head || document.documentElement).appendChild(s);
  };
  if (document.documentElement) add();
  document.addEventListener("DOMContentLoaded", add);
})();
true;`;

/** Play ilovasidagi maxfiylik siyosati: matn saytdan olinadi, saytning öziga ötilmaydi. */
export default function Privacy() {
  const insets = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <TopBar onBack={back} />
      {failed ? (
        <Message
          picture="internet"
          title="Internet yöq"
          text="Sahifani oçib bölmadi"
          main="Qayta urinib köriş"
          onMain={() => setFailed(false)}
        />
      ) : (
        <WebView
          style={{ flex: 1, backgroundColor: C.bg }}
          source={{ uri: LINKS.privacy }}
          injectedJavaScriptBeforeContentLoaded={ONLY_TEXT}
          injectedJavaScript={ONLY_TEXT}
          setSupportMultipleWindows={false}
          onError={() => setFailed(true)}
          onShouldStartLoadWithRequest={({ url }) => {
            const page = url.split(/[?#]/)[0].replace(/\/$/, "");
            if (page === LINKS.privacy || page === DELETE_PAGE) return true;
            if (/^(mailto|tel):/.test(url)) Linking.openURL(url).catch(() => {});
            return false;
          }}
        />
      )}
    </View>
  );
}
