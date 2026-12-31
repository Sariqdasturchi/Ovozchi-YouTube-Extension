// Android: internet uzilib qaytsa yoki Wi-Fi'dan mobil internetga o'tilsa, tizim
// ulanish o'lganini aytmaydi. React Native esa unga cheksiz so'rov yuboraveradi:
// har so'rov 28 soniya osilib, dublyaj jim qoladi. Shuning uchun ulanish har
// 5 soniyada tekshiriladi, javob bermasa yopiladi va yangisi ochiladi.
const { withMainApplication } = require("expo/config-plugins");
const { mergeContents } = require("@expo/config-plugins/build/utils/generateCode");

const CODE = `    com.facebook.react.modules.network.OkHttpClientProvider.setOkHttpClientFactory {
      com.facebook.react.modules.network.OkHttpClientProvider.createClientBuilder(this)
        .connectTimeout(10, java.util.concurrent.TimeUnit.SECONDS)
        .pingInterval(5, java.util.concurrent.TimeUnit.SECONDS)
        .connectionPool(okhttp3.ConnectionPool(5, 60, java.util.concurrent.TimeUnit.SECONDS))
        .build()
    }`;

module.exports = (config) =>
  withMainApplication(config, (mod) => {
    if (mod.modResults.language !== "kt") throw new Error("MainApplication Kotlin'da emas");
    mod.modResults.contents = mergeContents({
      tag: "ovozchi-live-connections",
      src: mod.modResults.contents,
      newSrc: CODE,
      anchor: /super\.onCreate\(\)/,
      offset: 1,
      comment: "//",
    }).contents;
    return mod;
  });
