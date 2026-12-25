# Ovozchi ilovasi (sinov versiyasi)

Telefon uchun Ovozchi: ilova ichida mobil YouTube ochiladi, video ustidagi
"Ovozchi" tugmasi bosilsa, o'zbekcha dublyaj boshlanadi.

## Qanday ishlaydi

- `App.tsx` — bitta ekran: tepada logotip va qolgan daqiqalar, o'rtada
  YouTube (WebView), pastda ovoz tanlash.
- Dublyaj kodi kengaytmadan olinadi (`../extension/page-hook.js`,
  `../extension/content.js`) va o'zgartirilmasdan sahifaga qo'shiladi.
  `scripts/build-injected.mjs` ularni `src/injected/generated.ts` ga
  yig'adi (`npm start` oldidan o'zi ishlaydi).
- `src/injected/shim.js` kengaytma kutadigan `chrome.runtime` va
  `chrome.storage` ni ilovaga ulaydi.
- `src/api.ts` serverga (`https://ovozchi.uz`) so'rov yuboradi, xuddi
  kengaytmaning `background.js` kabi. Serverda o'zgarish kerak emas.

## Telefonda sinash

1. Telefonga **Expo Go** ilovasini o'rnating (App Store yoki Play Market).
2. Kompyuterda: `cd mobile && npm install && npm start`.
3. Telefon va kompyuter bitta Wi-Fi tarmog'ida bo'lsin. Terminaldagi QR
   kodni telefon kamerasi (iPhone) yoki Expo Go (Android) bilan skanerlang.

Hali yo'q: Google orqali kirish, to'lov, minimal dizayndagi boshqa ekranlar.
