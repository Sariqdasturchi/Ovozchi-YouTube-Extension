# Ovozchi ilovasi

Telefon uchun Ovozchi: YouTube videosini topasiz, ilova uni o'zbekcha
ovozda aytib beradi, gap so'zma-so'z ekranda chiqadi.

## Qanday ishlaydi

- `src/app/` — ekranlar (Expo Router): `index` (asosiy), `kirish`, `qidiruv`,
  `pleyer`, `ovoz`, `profil`, `tarix`, `premium`, `tolov`, `tayyor`.
- `src/ui/` — ranglar, tugmalar, uch chiziq va xabar ekranlari.
- `src/lib/` — server (`api.ts`), Google orqali kirish (`auth.ts`), YouTube
  qidiruvi (`youtube.ts`), ko'rilganlar (`history.ts`), umumiy holat (`store.tsx`).
- Dublyaj kodi kengaytmadan olinadi (`../extension/page-hook.js`,
  `../extension/content.js`) va o'zgartirilmaydi. `scripts/build-injected.mjs`
  ularni `src/injected/generated.ts` ga yig'adi (`npm start` oldidan o'zi ishlaydi).
- `src/injected/shim.js` YouTube sahifasida faqat videoni qoldiradi, ilova
  buyruqlarini bajaradi va joriy gapni ilovaga yuboradi.

## Telefonda sinash

1. Telefonga **Expo Go** ilovasini o'rnating (App Store yoki Play Market).
2. Kompyuterda: `cd mobile && npm install && npm start`.
3. Telefon va kompyuter bitta Wi-Fi tarmog'ida bo'lsin. Terminaldagi QR
   kodni telefon kamerasi (iPhone) yoki Expo Go (Android) bilan skanerlang.

## Google orqali kirish

Supabase → Authentication → URL Configuration → Redirect URLs ro'yxatida
ilovaning qaytish manzili bo'lishi kerak:

- `ovozchi://auth` (iPhone'da Expo Go ham, tayyor ilova ham shuni ishlatadi)

Expo Go'ning `exp://192.168…` manzilini qo'shish foyda bermaydi: Supabase IP
manzilni (127.0.0.1 dan tashqari) ro'yxatda bo'lsa ham rad etadi. Shuning uchun
Android'dagi Expo Go'da Google orqali kirish ishlamaydi, tayyor ilova kerak.

## Tekshirish

`npx @expo/agent-cli typecheck` va `npx @expo/agent-cli lint`.
