import { router } from "expo-router";
import { View } from "react-native";
import { minutesLeft, useStore } from "../lib/store";
import { Message } from "../ui/message";
import { C } from "../ui/theme";

export default function Paid() {
  const { me } = useStore();
  const left = minutesLeft(me);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Message
        picture="tayyor"
        title={me?.tier === "pro" || me?.plan === "pro" ? "Pro yoqildi" : "Premium yoqildi"}
        text={left && me?.edgePeriod === "month" ? `Endi har oy ${left} daqiqa tinglaysiz` : "Endi köproq tinglaysiz"}
        main="Boşlaş"
        onMain={() => router.dismissTo("/")}
      />
    </View>
  );
}
