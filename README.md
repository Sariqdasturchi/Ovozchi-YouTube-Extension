# Ovozchi — YouTube O‘zbekcha Real-Time AI Dublyaj

**Ovozchi** — xorijiy tildagi YouTube videolarini (dasturlash darslari, texnologik ma’ruzalar, podkastlar va kurslarni) **real vaqtda, tabiiy o‘zbek ovozida sinxron dublyaj qiluvchi** Chrome kengaytmasi (Manifest V3) va Next.js 16 full-stack platformasi.

- **Veb-sayt:** `ovozchi.uz`
- **Telegram kanal:** `@ovozchiuz`
- **Instagram:** `@ovozchi.uz`
- **Maxfiylik siyosati:** `ovozchi.uz/privacy`

---

## Asosiy imkoniyatlar

- **Real vaqtda sinxron dublyaj:** Videoni yuklab olish yoki uzoq kutish shart emas — YouTube pleerining o‘zidagi **Ovozchi** tugmasini 1 marta bosish kifoya.
- **Subtitrli va subtitrsiz videolar:** Avval YouTube subtitrlarini o‘qiydi; agar videoda subtitr bo‘lmasa, avtomatik ravishda **Groq Whisper** orqali audioni matnga aylantiradi (birinchi 60 soniya ~3–4 soniyada ishga tushadi, qolgan qismi fonda parallel yuklanadi).
- **IT va texnik atamalar glossariysi:** `React`, `API`, `Hook`, `State`, `Deploy`, `Backend`, `Prompt` kabi dasturlash atamalarini sun’iy ravishda buzmasdan, o‘zbek tilidagi tabiiy kontekstda saqlab tarjima qiladi.
- **Tabiiy o‘zbekcha AI ovozlar:** Erkak (**Sardor**) va ayol (**Madina**) ovozlarini tanlash imkoniyati — bepul **Microsoft Edge Neural TTS** hamda tabiiy inson ovoziga yaqin **VoiceLab** ovozlari.
- **Aqlli audio sinxronizatsiya va ducking:** Dublyaj gapirayotganda original video ovozi avtomatik pasaytiriladi (0%–50%), gap uzunligiga qarab o‘qish tezligi (`1.0x–1.45x`) moslashtiriladi va oldindan keshlash (lookahead preloading) orqali kechikishning oldi olinadi.
- **Maxfiylikka hurmat:** Ro‘yxatdan o‘tish talab qilinmaydi, foydalanuvchi tarixi yoki shaxsiy ma’lumotlari yig‘ilmaydi va uchinchi tomonlarga sotilmaydi.

---

## Qanday ishlaydi (Arxitektura)

Loyiha **Thin-Client Chrome Extension + Next.js Backend** arxitekturasida qurilgan. Barcha API kalitlar, glossariy, tarjima va ovozlashtirish mantiqi xavfsiz tarzda serverda ishlaydi.

```text
YouTube sahifasi (extension/content.js)
        │  1. Video ID, vaqt (currentTime) va brauzer subtitrlarini yuboradi
        ▼
Service Worker (extension/background.js)
        │  2. POST /api/dub  (batch: dastlabki 2 segment, keyin 5 tadan lookahead)
        ▼
Next.js API (src/app/api/dub/route.ts)
        ├── Subtitrlar (captions.ts) ──▶ Subtitr yo‘q bo‘lsa: Groq Whisper (whisper.ts)
        ├── Tarjima (translate.ts)   ──▶ Google Gemini + IT Glossariy (glossary.ts)
        └── Ovoz (tts.ts)            ──▶ Edge TTS (Sardor/Madina) yoki VoiceLab
        │
        ▼  3. Sinxronlangan o‘zbekcha segmentlar + MP3 audio (base64 / /api/dub-audio)
YouTube pleeri (extension/content.js)
        └── Original ovozni pasaytiradi (ducking), dublyajni aniq vaqtda ijro etadi
```

---

## Ishlatilgan texnologiyalar (Tech Stack)

### Frontend & Full-Stack Framework
- **Next.js `16.5.1`** (App Router, Server Components, Metadata API, OpenGraph Image Generation)
- **React `19.3.1`** & **TypeScript `5`**
- **Tailwind CSS `4.3.3`** (`@tailwindcss/turbopack`)
- **UI komponentlar:** `shadcn`, `@base-ui/react`, `class-variance-authority`, `lucide-react`, `tw-animate-css`
- **Animatsiyalar:** `framer-motion`

### AI, Tarjima & Ovoz (Dubbing Pipeline)
- **Google Gemini (`@google/genai`)** — `gemini-3.5-flash-lite` modeli orqali vaqt oralig‘iga (`durationSec` / `maxChars`) moslashtirilgan, IT glossariy bilan boyitilgan o‘zbekcha tarjima
- **Groq Whisper API** — subtitrsiz YouTube videolari uchun tezkor nutqni tanish (STT) va fonda parallel audio chunk yuklash
- **Microsoft Edge Neural TTS (`msedge-tts`)** — `uz-UZ-SardorNeural` va `uz-UZ-MadinaNeural` o‘zbekcha ovozlari
- **VoiceLab API** — tabiiy o‘zbekcha erkak/ayol ovozlar (ixtiyoriy, kalit bo‘lmasa yoki kredit tugasa avtomatik Edge TTS’ga o‘tadi)

### Chrome Extension
- **Chrome Extension Manifest V3** (`storage`, `activeTab` ruxsatlari)
- **esbuild `0.28.2`** — Chrome Web Store talablariga to‘liq mos minifikatsiya va yig‘ish (`npm run build:extension`)

### SEO, Brend & Deploy
- **Vercel** — production hosting va domen marshrutizatsiyasi (`ovozchi.uz`)
- **SEO:** Dinamik `opengraph-image.tsx` (`1200×630`), `robots.ts`, `sitemap.ts`, `manifest.ts`, JSON-LD (`SoftwareApplication` + `FAQPage`), Google Search Console tasdiqlash
- **Dizayn tizimi:**
  - Ranglar: Obsidian (`#09090B`), Card (`#111114`), EVOS Green (`#309B42`, hover `#278537`, accent `#43B856`, light `#5AD26E`)
  - Shriftlar: `Unbounded` (sarlavhalar), `Plus Jakarta Sans` (asosiy matn), `JetBrains Mono` (kod/texnik elementlar)
  - Logotip: 3 ta pasayuvchi oq tovush to‘lqini (Play-Wave)

---

## Loyiha tuzilmasi

```text
ovozchi/
├── extension/                       # Chrome kengaytmasi (Manifest V3) manba fayllari
│   ├── manifest.json                # Kengaytma konfiguratsiyasi va ruxsatlar
│   ├── background.js                # Service worker — backend API bilan aloqa
│   ├── content.js                   # YouTube pleeriga tugma qo‘shish, audio sinxronizatsiya va ducking
│   ├── popup.html / popup.css / popup.js  # Kengaytma sozlamalari oynasi (ovoz, balandlik)
│   └── icons/                       # 16, 32, 48, 128 px PNG ikonkalar
│
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Asosiy landing sahifa + JSON-LD (SoftwareApplication, FAQPage)
│   │   ├── layout.tsx               # Global metadata, shriftlar, OpenGraph, verification
│   │   ├── globals.css              # Obsidian + EVOS Green tema tokenlari
│   │   ├── privacy/page.tsx         # Maxfiylik siyosati (O‘zbekcha + Inglizcha)
│   │   ├── opengraph-image.tsx      # 1200×630 dinamik ijtimoiy tarmoq muqovasi
│   │   ├── icon.svg                 # SVG favicon
│   │   ├── robots.ts / sitemap.ts / manifest.ts
│   │   └── api/
│   │       ├── dub/route.ts         # Asosiy dublyaj endpointi (subtitr/Whisper → tarjima → TTS)
│   │       ├── dub-audio/route.ts   # Alohida segment uchun TTS audio generatsiya
│   │       └── health/route.ts      # API holatini tekshirish
│   │
│   ├── components/
│   │   ├── brand/ovozchi-logo.tsx   # Brend logotipi komponenti
│   │   ├── landing/                 # Navbar, Hero, Features, HowItWorks, FAQ, DownloadCTA, Footer
│   │   └── ui/                      # Qayta ishlatiluvchi UI komponentlar (Button, Card, Tabs, ...)
│   │
│   └── lib/
│       ├── constants.ts             # Sayt va Chrome Web Store URL konstantalari
│       └── dubbing/
│           ├── captions.ts          # YouTube subtitrlarini olish va 5s/135-belgi segmentlarga birlashtirish
│           ├── whisper.ts           # Subtitrsiz videolar uchun Groq Whisper + parallel audio chunking
│           ├── translate.ts         # Gemini orqali vaqtga moslangan o‘zbekcha tarjima
│           ├── glossary.ts          # IT va texnik atamalar lug‘ati
│           └── tts.ts               # Edge TTS va VoiceLab sintezatori
│
├── public/                          # Statik aktivlar (animatsiyali SVG/GIF logo, verification fayl)
├── dist/                            # Yig‘ilgan kengaytma (dist/extension, ovozchi-extension.zip, store-assets)
├── package.json
└── next.config.ts
```

---

## API endpointlar

| Endpoint | Metod | Vazifasi |
| --- | --- | --- |
| `/api/dub` | `POST` | `videoId`, `currentTime`, `voice`, ixtiyoriy `captions` qabul qiladi; kerakli batch’ni tarjima qilib, o‘zbekcha matn va audio bilan qaytaradi |
| `/api/dub-audio` | `POST` | Berilgan o‘zbekcha matn (`textUz`) va `voice` bo‘yicha MP3 audio (`data:audio/mp3;base64,...`) yaratadi |
| `/api/tariflar` | `GET` | Tarif kartalari matni va raqamlari (mobil ilova uchun) |
| `/api/me` | `GET` | Joriy tarif va qolgan daqiqalar (kengaytma popup’i uchun) |
| `/api/auth/config` | `GET` | Google kirish uchun ochiq Supabase sozlamalari |
| `/api/billing/checkout` | `GET`, `POST` | Ulangan to‘lov usullari; buyurtma yaratib Payme/Click sahifasi URL’ini qaytarish |
| `/api/billing/order` | `GET` | Foydalanuvchi buyurtmasi holati (`?id=`) |
| `/api/billing/webhook/payme`, `/click` | `POST` | Payme Merchant API va Click SHOP-API xabarlari |
| `/api/billing/webhook/[provider]` | `POST` | Payme/Click to‘lov xabarlari uchun joy |
| `/api/health` | `GET` | Server ishlayotganini tekshiradi (`{ service: "ovozchi-api", status: "ok", version: "1.0.0" }`) |

---

## Tariflar va obuna

Narx va limitlar bitta joyda: `src/lib/billing/plans.ts`.

| Tarif | Narx | Nima beradi |
| --- | --- | --- |
| Bepul | 0 so‘m | Edge ovozi, kuniga 15 daqiqa, kalendar oyiga jami 150 daqiqa. Kirish shart emas: kengaytmaning anonim ID si va IP (kuniga 120 daqiqa) bo‘yicha hisoblanadi |
| Premium | 99 000 so‘m/oy, 990 000 so‘m/yil. Birinchi 100 xaridorga birinchi oy 79 000 so‘m | Oyiga 180 daqiqa tabiiy ovoz, Edge bilan birga jami 500 daqiqa, keyin yangi oygacha to‘xtaydi (`supabase/oylik-chegara.sql` dan oldin to‘laganlarda muddati tugaguncha kuniga 30 daqiqa Edge). 2026-12-24 gacha to‘laganlar muddati tugaguncha eski shartda (kuniga 300 daqiqa). Google orqali kirish |
| Pro | 149 000 so‘m/oy | Hali sotilmaydi, faqat kartada ko‘rinadi. Premiumdagi hamma narsa va o‘z ovozi bilan dublyaj, daqiqalari hali belgilanmagan |
| Paketlar | 30 daq — 20 000, 100 daq — 59 000 so‘m | Faqat Premium uchun, muddatsiz (oy oxirida kuymaydi) |

Sozlash:
1. Supabase SQL Editor’da `supabase/billing.sql` ni ishga tushiring.
2. Supabase → Authentication → Providers → Google’ni yoqing (Google Cloud’dagi OAuth Client ID/Secret bilan).
3. Authentication → URL Configuration → Redirect URLs ga `https://<kengaytma-id>.chromiumapp.org/**` qo‘shing.
4. Vercel’ga `SUPABASE_ANON_KEY` qo‘shing.
5. Sinov uchun qo‘lda Premium berish: `select public.ovozchi_grant((select id from auth.users where email = '...'), 1, 0);`

### To‘lovlar: YATT/MCHJsiz (o‘zini o‘zi band qilgan shaxs)

Foydalanuvchi kengaytma oynasidagi “Premium” tugmasini bosadi, `pay.html` sahifasida tarif va to‘lov usulini tanlaydi. Env’i to‘ldirilgan provayderlarning tugmasigina ko‘rinadi.

1. Supabase SQL Editor’da ketma-ket: `supabase/billing.sql`, `supabase/payments.sql`, `supabase/payments-v2.sql`, `supabase/premium-79.sql`, `supabase/tabiiy-bonus.sql`, `supabase/bot-hisobi.sql` (botda admin uchun `/stat`), `supabase/hisob-ochirish.sql`, `supabase/xavfsizlik.sql`, `supabase/oylik-chegara.sql`.
2. **Multicard** (avtomatik; Click, Payme, Uzum, Humo, Uzcard, Visa):
   - Multicard’dan o‘zini o‘zi band qilgan shaxs sifatida `application_id`, `secret` va `store_id` oling.
   - Callback URL avtomatik yuboriladi: `https://ovozchi.uz/api/billing/webhook/multicard`. Kabinetda status webhook’lari yoqilsa, ular ham shu manzilga keladi.
   - Env: `MULTICARD_APPLICATION_ID`, `MULTICARD_SECRET`, `MULTICARD_STORE_ID`; sinovda `MULTICARD_TEST=1` (dev-mesh.multicard.uz, karta 8600533364098829, 28/06, SMS 111111).
   - Soliq cheki qatori uchun: `MULTICARD_IKPU` (MXIK), `MULTICARD_PACKAGE_CODE`.
   - Summalar tiyinda yuboriladi. Multicard so‘mda kutsa: `MULTICARD_AMOUNT_UNIT=sum`.
3. **Telegram bot orqali kartaga to‘lov** (Multicard ulangunicha yoki zaxira):
   - Kengaytmada “Telegram bot orqali to‘lash” → bot ochiladi (`t.me/<bot>?start=o<id>_<imzo>`), buyurtma xaridorning Telegram chatiga bog‘lanadi.
   - Bot karta raqami va summani ko‘rsatadi. Xaridor to‘lab, chek rasmini (yoki PDF) botga yuboradi.
   - Adminga chek ✅/❌ tugmalari bilan keladi. ✅ → Premium darhol beriladi va botdan xaridorga “To‘lov tasdiqlandi” xabari boradi; ❌ → rad etildi xabari. Kengaytma o‘zi yangilanadi.
   - Env: `MANUAL_PAY_CARD`, `MANUAL_PAY_HOLDER`, ixtiyoriy `MANUAL_PAY_URL`, `MANUAL_PAY_CONTACT`, `MANUAL_PAY_NOTE`, `ADMIN_TOKEN` (24+ belgi).
   - Bot: @BotFather token → `TELEGRAM_BOT_TOKEN`, bot nomi → `TELEGRAM_BOT_USERNAME`, @userinfobot’dagi ID’ingiz → `TELEGRAM_ADMIN_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET` (24+ belgi, harf/raqam). Deploy’dan keyin botga /start yozing va `https://ovozchi.uz/admin/tolovlar` → “Telegram botni ulash”. Yonidagi “Bot nomi va rasmini yangilaş” botning nomi, tavsifi, rasmi va buyruqlarini qöyadi.
   - `TELEGRAM_BOT_USERNAME` bo‘lmasa, to‘lov kengaytmaning o‘zida (karta + “To‘ladim”) bo‘ladi. Admin panel (`/admin/tolovlar`) har doim zaxira sifatida ishlaydi.

### To‘lovlar: Payme va Click to‘g‘ridan-to‘g‘ri (YATT/MCHJ kerak)

Foydalanuvchi kengaytma oynasidagi “Premium” tugmasini bosadi, `pay.html` sahifasida tarifni va Payme/Click ni tanlaydi. Server `payments` jadvaliga buyurtma yozadi va to‘lov sahifasiga yo‘naltiradi. To‘lov tasdiqlangach Premium/daqiqalar avtomatik qo‘shiladi (bir xil xabar ikki marta kelsa ham bir marta).

1. Supabase SQL Editor’da `supabase/payments.sql` ni ishga tushiring (`billing.sql` dan keyin), so‘ng `supabase/premium-79.sql`, `supabase/tabiiy-bonus.sql` ni.
2. **Payme** (business.paycom.uz → kassa):
   - Endpoint URL: `https://ovozchi.uz/api/billing/webhook/payme`
   - Hisob maydoni (account): `order_id`
   - Env: `PAYME_MERCHANT_ID`, `PAYME_KEY` (sandbox’da test kaliti), sinovda `PAYME_TEST=1`
   - Soliq cheki uchun: `PAYME_IKPU` (MXIK kodi), `PAYME_PACKAGE_CODE`, ixtiyoriy `PAYME_VAT_PERCENT`
   - Sandbox: https://test.paycom.uz da barcha ssenariylarni o‘tkazing, keyin `PAYME_TEST` ni o‘chirib, ishchi kalitni qo‘ying.
3. **Click** (merchant.click.uz → xizmat sozlamalari):
   - Prepare URL va Complete URL: `https://ovozchi.uz/api/billing/webhook/click`
   - Env: `CLICK_SERVICE_ID`, `CLICK_MERCHANT_ID`, `CLICK_SECRET_KEY`, ixtiyoriy `CLICK_MERCHANT_USER_ID`
4. To‘lovdan keyin foydalanuvchi `https://ovozchi.uz/tolov?order=<id>` ga qaytadi (`PAYMENT_RETURN_URL` bilan o‘zgartirish mumkin).

Env berilmagan provayder avtomatik o‘chiq turadi (kengaytmada tugmasi faol bo‘lmaydi). Bajarilgan to‘lovni Payme orqali bekor qilib bo‘lmaydi (-31007): qaytarishni qo‘lda qiling.

---

## Muhit o‘zgaruvchilari (`.env.local`)

Loyihani ishga tushirish uchun ildiz papkada `.env.local` faylini yarating:

```env
# Majburiy — tarjima va subtitrsiz videolar uchun
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key

# Sayt va Chrome Web Store havolalari
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_CHROME_STORE_URL=


# Premium'ning tabiiy ovozi: Google (GEMINI_API_KEY bilan). NATURAL_VOICE=elevenlabs uni o'chiradi
NATURAL_VOICE=
GOOGLE_VOICE_MALE=
GOOGLE_VOICE_FEMALE=

# Ixtiyoriy — ElevenLabs: Google ishlamay qolgandagi zaxira. Kalit bo'lsa, VoiceLab ishlatilmaydi
ELEVENLABS_API_KEY=
ELEVENLABS_MODEL_ID=eleven_v4_turbo
# Boshqa ovoz uchun voice_id (bo'sh bo'lsa Mirjalol va Guli)
ELEVENLABS_VOICE_MALE=
ELEVENLABS_VOICE_FEMALE=

# Ixtiyoriy — VoiceLab (o'zbekcha tabiiy ovozlar), https://docs.voicelab.uz
VOICELAB_API_KEY=
VOICELAB_MODEL_ID=
# Matn yozuvi: ascii (o'), modifier (oʻ) yoki cyrillic — namunalarni eshitib tanlang
VOICELAB_TEXT_STYLE=ascii

# Ixtiyoriy — doimiy dublyaj keshi (Supabase). Sxema: supabase/schema.sql
# Faqat serverda ishlatiladi, hech qachon NEXT_PUBLIC_ bilan boshlamang.
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
# Ochiq anon/publishable kalit: kengaytmadagi Google kirish uchun
SUPABASE_ANON_KEY=
# Tariflar: supabase/billing.sql. Limitlarni vaqtincha o'chirish: off
QUOTA_ENFORCE=
# IP xeshi uchun tuz (bo'sh bo'lsa service key ishlatiladi)
IP_HASH_SALT=

# To'lovlar (supabase/payments.sql + payments-v2.sql + premium-79.sql). Bo'sh provayder o'chiq turadi.
# Multicard (o'zini o'zi band qilgan shaxs uchun ham)
MULTICARD_APPLICATION_ID=
MULTICARD_SECRET=
MULTICARD_STORE_ID=
# 1 = dev-mesh.multicard.uz (sandbox)
MULTICARD_TEST=
MULTICARD_IKPU=
MULTICARD_PACKAGE_CODE=
# Qo'lda to'lov + admin tasdig'i (/admin/tolovlar)
MANUAL_PAY_CARD=
MANUAL_PAY_HOLDER=
MANUAL_PAY_URL=
MANUAL_PAY_CONTACT=
ADMIN_TOKEN=
TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_USERNAME=
TELEGRAM_ADMIN_CHAT_ID=
TELEGRAM_WEBHOOK_SECRET=
# YATT/MCHJ ochilgandan keyin: Payme va Click merchant API
PAYME_MERCHANT_ID=
PAYME_KEY=
# 1 = checkout.test.paycom.uz (sandbox)
PAYME_TEST=
PAYME_IKPU=
PAYME_PACKAGE_CODE=
CLICK_SERVICE_ID=
CLICK_MERCHANT_ID=
CLICK_SECRET_KEY=

# Ixtiyoriy — API faqat shu Chrome kengaytma ID'lariga ochiq bo'ladi (vergul bilan).
# Bo'sh bo'lsa, har qanday chrome-extension:// manbasiga ruxsat beriladi.
ALLOWED_EXTENSION_IDS=

# Ixtiyoriy — qidiruv tizimlari tasdiqlash kodlari
NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
NEXT_PUBLIC_YANDEX_VERIFICATION=
```

---

## Ishga tushirish va yig‘ish

### 1. Veb-ilova va backendni ishga tushirish

```bash
npm install
npm run dev
```

Ilova `http://localhost:3000` manzilida ochiladi.

### 2. Production build va tekshiruv

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

### 3. Chrome kengaytmasini yig‘ish

```bash
npm run build:extension
```

Bu buyruq `extension/` fayllarini `esbuild` yordamida minifikatsiya qilib `dist/extension/` papkasiga yig‘adi.

- **Mahalliy sinov uchun:** Chrome’da `chrome://extensions` sahifasini oching → **Developer mode** ni yoqing → **Load unpacked** bosib `dist/extension` papkasini tanlang.
- **Chrome Web Store uchun ZIP tayyorlash:**
  ```bash
  cd dist/extension && zip -r ../ovozchi-extension.zip .
  ```

---

## Kelajakdagi rejalar (Roadmap)

- [x] Real vaqtda YouTube o‘zbekcha AI dublyaj (subtitrli va subtitrsiz videolar)
- [x] Chrome Web Store v1.0.0 nashrga tayyorlash va yuborish
- [x] `ovozchi.uz` production landing, SEO va Maxfiylik siyosati
- [ ] Mashhur videolar dublyajini keshlash (Redis / Cloudflare R2)
- [ ] Telegram Bot va Telegram Mini App orqali video havolalarini dublyaj qilish

---

## Muallif

**Suhrob Bozorov** — `ovozchi.uz`
