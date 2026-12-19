# Ovozchi Reels #2: ekran yozuvi asosida

Format: 1080x1920, ~35 s. Manba: `Screen Recording 2026-12-16 at 15.24.30.mov` (2:51).

## 1. Yozuvdan nimani olamiz va nimani kesamiz

| Yozuvdagi vaqt | Nima bor | Qaror |
|---|---|---|
| 0:00–0:03 | Sayt: "Xorijiy videolarni oʻzbek tilida tinglang" | ✅ olamiz (S7) |
| 0:03–0:20 | Sayt pastga aylantiriladi (imkoniyatlar, FAQ) | ✂️ kesamiz (sekin scroll) |
| 0:21–0:24 | Chrome Web Store sahifasi, "Add to Chrome" bosiladi | ✅ olamiz (S4) |
| 0:25–0:32 | Yuklanish, kutish | ✂️ kesamiz |
| 0:33–0:35 | "Ovozchi has been added to Chrome" xabari | ✅ olamiz (S4) |
| 0:36–0:47 | Ovozchi oynasi: ovoz tanlash, fon ovozi 15% | ✅ olamiz, faqat ovoz va fon qismini kattalashtirib (Premium tugmasi koʻrinmaydi) |
| 0:48–0:53 | Google hisob tanlash oynasi (email koʻrinadi) | ✂️ kesamiz (shaxsiy maʼlumot) |
| 0:54–1:36 | Google, YouTube qidiruv, yuklanish | ✂️ kesamiz |
| 1:37–2:05 | ABC News videosi, dublyaj ishlaydi ("Sinxron") | ✂️ tavsiya: ishlatmaymiz. Yangiliklar mavzusi (otishma, siyosat) reklamada muammo chiqaradi va IT auditoriyaga mos emas |
| 2:06–2:17 | "react js" qidiruvi, video ochiladi | ✅ 2:15–2:17 qisqa boʻlak (S1) |
| 2:18–2:29 | "Buferlanmoqda…" va **"vaqtincha ishlamayapti"** xatosi | ✂️ kesamiz |
| 2:30–2:45 | "React in 100 Seconds", dublyaj ishlayapti ("Ovozchi · Sinxron") | ✅ asosiy demo (S2, S3, S6) |
| 2:46–2:51 | Dublyaj oʻchiriladi | ✂️ kesamiz |

Muhim: yozuvda **ovoz yoʻq** (fayl ichida audio trek umuman yoʻq). Demo qismida oʻzbekcha dublyaj eshitilishi uchun 2:30–2:45 qismini ovoz bilan qayta yozish kerak, pastga qarang.

## 2. Ssenariy

| # | Vaqt | Ekranda | Diktor |
|---|---|---|---|
| S1 | 0.0–3.5 | React videosi inglizcha. Katta matn: "Inglizcha video…" | VO1 |
| S2 | 3.5–6.5 | Ovozchi tugmasi yonadi: "Ovozchi · Sinxron". Matn: "Bitta tugma" | VO2 |
| S3 | 6.5–12.5 | DEMO: React videosi oʻzbekcha dublyaj bilan. Burchakda "🔊 Ovozni yoqing" | (diktor yoʻq, dublyaj eshitiladi) |
| S4 | 12.5–17.5 | Chrome Web Store → "Add to Chrome" → "added" xabari. Belgi: "Rasman tasdiqlangan ✓" | VO3 |
| S5 | 17.5–22.0 | Ovozchi oynasi: ovoz tanlash va fon ovozi slayderi | VO4 |
| S6 | 22.0–27.0 | React kod kadri. Chiplar: API · React · Docker · 880+ | VO5 |
| S7 | 27.0–31.0 | Sayt bosh sahifasi. Katta matn: "Kuniga 30 daqiqa bepul" | VO6 |
| S8 | 31.0–35.0 | Yashil CTA kartasi: logo, ovozchi.uz | VO7 |

Ekranda diktor gaplari subtitr boʻlib chiqadi (avvalgi Reelsdagidek, soʻzma-soʻz).

## 3. Diktor matni (ElevenLabs, Eleven v3, "Farruh – Confident")

Har birini alohida fayl qiling: `1.mp3` … `7.mp3`. Bitta yaxlit fayl ham boʻladi, unda gaplar orasida 1 soniya pauza qoldiring.

| Fayl | Maks. | Matn |
|---|---|---|
| 1.mp3 | 3 s | `[curious] YouTube'dagi eng zo'r darslar... inglizcha bo'lsa-chi?` |
| 2.mp3 | 2.8 s | `[excited] Bitta tugma — va video o'zbekcha gapiradi. Tinglang!` |
| 3.mp3 | 4.8 s | `Ovozchi'ni Chrome brauzeringizga bir marta qo'shasiz. Chrome Web Store'da rasman tasdiqlangan.` |
| 4.mp3 | 4.2 s | `O'zingizga yoqqan ovozni tanlaysiz, asl ovoz esa fonda qoladi.` |
| 5.mp3 | 4.8 s | `Sakkiz yuz sakson dan ortiq IT atamasi — API, React, Docker — to'g'ri aytiladi.` |
| 6.mp3 | 3.8 s | `[warm] Har kuni o'ttiz daqiqa — mutlaqo bepul.` |
| 7.mp3 | 3.5 s | `[excited] Ovozchi nuqta uz — hoziroq sinab ko'ring!` |

Raqamlar soʻz bilan yozilgan, chunki TTS ularni toʻgʻri oʻqishi uchun shunday yaxshi.

## 4. Demo uchun ovozli yozuv
macOS'ning oddiy ekran yozuvi kompyuter ichidagi ovozni yozmaydi. Variantlar:
- **OBS Studio** (bepul): Sources → "macOS Screen Capture", audio yoqilgan holda. React videosini Ovozchi yoqilgan holda 20–30 soniya yozing.
- Yoki faqat ovozni: QuickTime + BlackHole bilan audio yozib, menga tashlang. Videoni mavjud yozuvdan olaman.
