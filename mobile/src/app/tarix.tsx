import { router } from "expo-router";
import { Alert, FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { forget, restLabel, type Watched } from "../lib/history";
import { useHistory } from "../lib/store";
import { Button, T, Title, TopBar } from "../ui/kit";
import { C, EDGE } from "../ui/theme";

function askToForget(video: Watched) {
  Alert.alert("Röyxatdan olib taşlansinmi?", video.title, [
    { text: "Yöq", style: "cancel" },
    { text: "Olib taşlaş", style: "destructive", onPress: () => forget(video.id) },
  ]);
}

export default function History() {
  const insets = useSafeAreaInsets();
  const history = useHistory();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <TopBar onBack={() => router.back()} />
      <FlatList
        data={history}
        keyExtractor={(v) => v.id}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: EDGE,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 20),
        }}
        ListHeaderComponent={<Title style={{ marginBottom: 40 }}>Körganlarim</Title>}
        ListEmptyComponent={
          <View style={{ flex: 1, justifyContent: "space-between" }}>
            <T size={22} color={C.body}>
              Hali video körmadingiz. Körganlaringiz şu yerda turadi.
            </T>
            <Button label="Video tanlaş" onPress={() => router.dismissTo("/")} />
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push({ pathname: "/pleyer", params: { v: item.id, title: item.title, note: item.note } })
            }
            onLongPress={() => askToForget(item)}
            accessibilityRole="button"
            accessibilityHint="Uzoq bossangiz, röyxatdan olib taşlaysiz"
            style={({ pressed }) => [{ paddingBottom: 36 }, pressed && { opacity: 0.6 }]}
          >
            <Title size={item.title.length > 40 ? 24 : 30} accessibilityRole="text" numberOfLines={2}>
              {item.title}
            </Title>
            <T size={17} weight="medium" color={C.soft} style={{ marginTop: 6 }}>
              {restLabel(item)}
            </T>
            <View style={{ height: 8, borderRadius: 4, marginTop: 14, backgroundColor: C.track }}>
              <View
                style={{
                  height: 8,
                  minWidth: 8,
                  borderRadius: 4,
                  backgroundColor: C.lime,
                  width: `${Math.min(100, (item.positionSec / item.durationSec) * 100)}%`,
                }}
              />
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
