# Ovozchi: Chrome Web Store uchun tayyor matnlar

Har bir maydonga quyidagi matnni nusxalab qo'ying. Bo'limlar Dashboard'dagi chap menyu tartibida.

---

## 1. Paket (Пакет)

- Yuklanadigan fayl: `dist/ovozchi-extension-1.2.2.zip`

---

## 2. Do'kon sahifasi (Описание продукта / Mahsulot tafsilotlari)

### Tavsif*

```
Ovozchi YouTube'dagi xorijiy videolarni özbek tilida gapirtiradi: yangiliklar, podkastlar, sport, sayohat, ilm-fan, darslar va boşqalar.

Qanday işlaydi:
1. YouTube'da istalgan videoni oçing.
2. Pleyerning yuqori öng burçagidagi Ovozchi tugmasini bosing.
3. Video özbekça ovoz bilan davom etadi, asl ovozi pasayadi.

Imkoniyatlar:
• Ingliz, rus va boşqa tillardagi videolarni özbekça dublyaj (o'zbekcha dublyaj) qiliş
• Erkak va ayol ovozi: Sardor va Madina
• Videoning asl ovozi qançalik eşitilişini sozlaş
• Subtitri bor videoda subtitr asosida, subtitri yöq videoda ovozning özi asosida işlaş

Narxi:
• Har kuni 30 daqiqa bepul, röyxatdan ötiş şart emas
• Premium: yanada tabiiy ovozlar va köproq daqiqa. Uning uçun Google orqali kiriladi, tölov Telegram bot orqali qilinadi

Maxfiylik:
Ovozchi faqat siz tugmani bosganingizda işlaydi. Tarjima uçun videoning ID raqami, sarlavhasi, joriy vaqti va subtitr matni yoki qisqa audio parçasi serverimizga yuboriladi. Bepul daqiqalarni hisoblaş uçun tasodifiy ID işlatiladi. E-poçta manzilingiz faqat Google orqali kirsangiz saqlanadi. Ma'lumotlaringizni sotmaymiz.
Batafsil: https://ovozchi.uz/privacy

Savol va takliflar: https://t.me/ovozchiuz
```

### Kategoriya*
- **Maxsus imkoniyatlar (Accessibility)**
  (agar yoqmasa: **Ta'lim (Education)**)

### Til*
- **O'zbek** (O'zbekcha / Uzbek)

### Grafik obyektlar
| Maydon | Fayl |
|---|---|
| Do'kon belgisi (128×128) | `extension/icons/icon128.png` |
| Skrinshotlar (1280×800) | `dist/store-assets/screenshot-1-dublyaj.jpg`, `dist/store-assets/screenshot-2-sozlamalar.jpg`, `dist/store-assets/screenshot-3-qanday-ishlaydi.jpg`, `dist/store-assets/screenshot-4-barcha-videolar.jpg`, `dist/store-assets/screenshot-5-bepul.jpg` |
| Kichik reklama rasmi (440×280) | `dist/store-assets/promo-small-440x280.jpg` |
| Katta reklama rasmi (1400×560) | `dist/store-assets/promo-marquee-1400x560.jpg` |

### Qo'shimcha maydonlar (ixtiyoriy)
- Rasmiy URL / Bosh sahifa: `https://ovozchi.uz`
- Qo'llab-quvvatlash URL: `https://ovozchi.uz`

---

## 3. Maxfiylik (Конфиденциальность)

### Yagona maqsad (Single purpose)*
```
Ovozchi bitta maqsadga xizmat qiladi: foydalanuvchi YouTube'da tomosha qilayotgan xorijiy tildagi videoni o'zbek tiliga tarjima qilib, real vaqtda o'zbekcha ovoz bilan dublyaj qiladi.
```

### Ruxsatnomalar asoslanishi

**storage:**
```
Foydalanuvchi popup oynasida tanlagan ovoz turi va asl ovoz balandligi sozlamasini, bepul daqiqalarni hisoblash uchun tasodifiy o'rnatish ID raqamini va foydalanuvchi o'zi Google orqali kirgan bo'lsa, kirish sessiyasini saqlash uchun ishlatiladi.
```

**identity:**
```
Foydalanuvchi Premium tarifi uchun o'z xohishi bilan "Google bilan kirish" tugmasini bosganda Google kirish oynasini ochish uchun ishlatiladi. Kirmasdan ham kengaytmadan bepul foydalanish mumkin.
```

**Host ruxsatlari (https://www.youtube.com/*, https://ovozchi.uz/*):**
```
youtube.com: YouTube video sahifasiga "Ovozchi" tugmasini qo'shish, video subtitrlarini olish va dublyaj ovozini video bilan sinxron ijro etish uchun content script kerak.
ovozchi.uz: bu bizning serverimiz. Subtitr matni yoki qisqa audio parcha tarjima va ovoz sintezi uchun shu yerga yuboriladi va tayyor o'zbekcha audio qaytariladi.
```

**activeTab:** bu ruxsat endi yo'q. Agar shu nom bilan maydon qolgan bo'lsa, uni bo'sh qoldiring yoki o'chiring.

### Masofaviy kod (Remote code)*
- **Yo'q, men masofaviy koddan foydalanmayman** (No, I am not using remote code)

### Ma'lumotlardan foydalanish (Data usage)
Belgilanadigan katakcha:
- ☑ **Veb-sayt kontenti (Website content)**: subtitr matni va qisqa audio parcha tarjima uchun yuboriladi.

Qolganlari (shaxsiy ma'lumot, sog'liq, moliya, autentifikatsiya, shaxsiy xabarlar, joylashuv, veb tarix, foydalanuvchi faolligi) belgilanmaydi.

Pastdagi uchta tasdiqlash katakchasining hammasini belgilang:
- ☑ Foydalanuvchi ma'lumotlarini ruxsat etilgan foydalanish holatlaridan tashqari uchinchi shaxslarga sotmayman/o'tkazmayman
- ☑ Mahsulotning asosiy maqsadiga aloqasi bo'lmagan maqsadlarda ishlatmayman
- ☑ Kreditga layoqatni aniqlash yoki qarz berish uchun ishlatmayman

### Maxfiylik siyosati URL*
```
https://ovozchi.uz/privacy
```

---

## 4. Yoyilish (Распространение)

- To'lov: **Bepul (Free)**
- Ko'rinish: **Ommaviy (Public)**
- Hududlar: **Barcha hududlar (All regions)**

---

## 5. Sinov bo'yicha ko'rsatmalar (Инструкции для тестирования)

Kirish (login) talab qilinmaydi, shuning uchun login/parol maydonlarini bo'sh qoldiring. "Qo'shimcha ko'rsatmalar" maydoniga:

```
No login required.
1. Install the extension and open any English YouTube video with captions, e.g. https://www.youtube.com/watch?v=jNQXAC9IVRw
2. Click the "Ovozchi" button in the top right corner of the YouTube player.
3. The video will be dubbed into Uzbek; the original audio is lowered automatically.
4. Click the extension icon to choose a voice and adjust the original volume.
```

---

## 6. Yuborish

Hammasi to'lgach yuqoridagi **Qoralamani saqlash** tugmasini, keyin **Ko'rib chiqish uchun yuboring** tugmasini bosing.
