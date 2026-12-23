# Ovozchi: Chrome Web Store uchun tayyor matnlar

Har bir maydonga quyidagi matnni nusxalab qo'ying. Bo'limlar Dashboard'dagi chap menyu tartibida.

---

## 1. Paket (Пакет)

- Yuklanadigan fayl: `dist/ovozchi-extension-1.2.2.zip`

---

## 2. Do'kon sahifasi (Описание продукта / Mahsulot tafsilotlari)

### Tavsif*

```
Ovozchi xorijiy tildagi YouTube videolarini o'zbek tilida tinglash imkonini beradi.

Qanday ishlaydi:
1. Istalgan YouTube videosini oching.
2. Pleyerdagi "Ovozchi" tugmasini bosing.
3. Video o'zbekcha ovoz bilan dublyaj qilinadi, asl ovoz esa pasaytiriladi.

Imkoniyatlar:
• Ingliz, rus va boshqa tillardagi videolarni o'zbek tiliga tarjima qilib ovozlashtirish
• Bir nechta ovoz turini tanlash (popup oynasida)
• Asl ovoz balandligini sozlash (fon ovozi)
• Subtitrli videolarda subtitr asosida, subtitrsiz videolarda qisqa audio parchalar asosida ishlaydi
• Ro'yxatdan o'tish talab qilinmaydi

Maxfiylik:
Kengaytma faqat siz "Ovozchi" tugmasini bosganingizda ishlaydi. Tarjima uchun faqat joriy videoning ID raqami, sarlavhasi, subtitr matni yoki qisqa audio parchasi serverimizga yuboriladi. Shaxsiy ma'lumotlaringiz yig'ilmaydi va sotilmaydi.
Maxfiylik siyosati: https://ovozchi.uz/privacy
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
2. Click the "Ovozchi" button in the YouTube player controls.
3. The video will be dubbed into Uzbek; the original audio is lowered automatically.
4. Click the extension icon to choose a voice and adjust the original volume.
```

---

## 6. Yuborish

Hammasi to'lgach yuqoridagi **Qoralamani saqlash** tugmasini, keyin **Ko'rib chiqish uchun yuboring** tugmasini bosing.
