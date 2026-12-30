import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE } from "./config";

/**
 * Uçta tarif kartasi: Bepul, Premium, Pro. Ma'lumot /api/tariflar dan keladi,
 * şunda narx yoki daqiqa özgarsa yangi APK kerak bölmaydi. Server javob
 * bermasa oxirgi saqlangani, u ham bölmasa BUNDLED körsatiladi.
 */
export type PlanId = "free" | "premium" | "pro";

export interface Feature {
  title: string;
  note?: string;
}

export interface Plan {
  id: PlanId;
  name: string;
  priceUzs: number;
  periodLabel: string;
  /** Aksiya oçiq paytdagina keladi. */
  firstMonthPriceUzs?: number;
  firstMonthNote?: string;
  badge?: string;
  /** Bepul tarifda: kuniga neça daqiqa. */
  minPerDay?: number;
  naturalMinPerMonth?: number;
  totalMinPerMonth?: number;
  afterCapNote?: string;
  bonusNote?: string;
  available: boolean;
  unavailableReason?: string;
  features: Feature[];
  /** Bir yillik tölov tanlansa, `features` örniga. */
  yearlyFeatures?: Feature[];
}

const KEY = "ovozchi.plans";
const FRESH_MS = 10 * 60 * 1000;

/**
 * Muddatli takliflar (birinçi oy narxi, birinçi xaridorlar bonusi) bu yerda
 * ataylab yöq: ular tugagan bölsa ham eski APK va'da berib turmasin.
 */
const WITHIN = "Tabiiy ovoz şuning içida, qolgani Sardor va Madina ovozida.";

const BUNDLED: Plan[] = [
  {
    id: "premium",
    name: "Premium",
    priceUzs: 99_000,
    periodLabel: "oyiga",
    naturalMinPerMonth: 60,
    totalMinPerMonth: 500,
    available: true,
    features: [
      { title: "Tabiiy ovoz: oyiga 60 daqiqa" },
      { title: "Jami dublyaj: oyiga 500 daqiqa", note: WITHIN },
      {
        title: "500 daqiqa tugasa: kuniga 30 daqiqa",
        note: "Yangi oygaça Sardor yoki Madina ovozida davom etadi.",
      },
    ],
  },
  {
    id: "free",
    name: "Bepul",
    priceUzs: 0,
    periodLabel: "tölov kerak emas",
    available: true,
    features: [],
  },
  {
    id: "pro",
    name: "Pro",
    priceUzs: 149_000,
    periodLabel: "oyiga",
    naturalMinPerMonth: 200,
    totalMinPerMonth: 800,
    badge: "Tez orada",
    available: false,
    unavailableReason: "Öz ovozingiz bilan dublyaj imkoniyatini tayyorlayapmiz. U bitgaç, Pro sotuvga çiqadi.",
    features: [
      { title: "Tabiiy ovoz: oyiga 200 daqiqa" },
      { title: "Jami dublyaj: oyiga 800 daqiqa", note: WITHIN },
      { title: "Öz ovozingiz bilan dublyaj", note: "Videolar sizning ovozingizda özbekça gapiradi." },
    ],
  },
];

export interface Tariffs {
  plans: Plan[];
  /** Kartalar ostidagi izoh. */
  note: string;
}

const FALLBACK: Tariffs = {
  plans: BUNDLED,
  note: "Oylik daqiqalar obuna boşlangan kundan hisoblanadi va har oy yangilanadi. Işlatilmagan daqiqalar keyingi oyga ötmaydi.",
};

let saved: Tariffs = FALLBACK;
let checkedAt = 0;

const text = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, 240) : undefined;
const count = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined;

function feature(raw: unknown): Feature[] {
  if (typeof raw === "string") return text(raw) ? [{ title: raw.trim() }] : [];
  const item = raw as { title?: unknown; note?: unknown } | null;
  const title = text(item?.title);
  return title ? [{ title, note: text(item?.note) }] : [];
}

/** Uçala tarif töliq bölmasa null: yarimta karta körsatilmaydi. */
function clean(data: { plans?: unknown; note?: unknown } | null): Tariffs | null {
  const raw = data?.plans;
  if (!Array.isArray(raw)) return null;
  const plans = BUNDLED.map(({ id }): Plan | null => {
    const p = raw.find((item) => item?.id === id);
    const name = text(p?.name);
    const price = count(p?.priceUzs);
    if (!p || !name || price === undefined) return null;
    return {
      id,
      name,
      priceUzs: price,
      periodLabel: text(p.periodLabel) ?? (price > 0 ? "oyiga" : "tölov kerak emas"),
      firstMonthPriceUzs: count(p.firstMonthPriceUzs),
      firstMonthNote: text(p.firstMonthNote),
      badge: text(p.badge),
      minPerDay: count(p.minPerDay),
      naturalMinPerMonth: count(p.naturalMinPerMonth),
      totalMinPerMonth: count(p.totalMinPerMonth),
      afterCapNote: text(p.afterCapNote),
      bonusNote: text(p.bonusNote),
      available: p.available === true,
      unavailableReason: text(p.unavailableReason),
      features: Array.isArray(p.features) ? p.features.flatMap(feature) : [],
      yearlyFeatures: Array.isArray(p.yearlyFeatures) ? p.yearlyFeatures.flatMap(feature) : undefined,
    };
  });
  return plans.every((p): p is Plan => p !== null) ? { plans, note: text(data?.note) ?? FALLBACK.note } : null;
}

/** Bonus qatori `features` izohida ham turadi: u yerdan ham olinadi. */
function withoutOffers(plan: Plan): Plan {
  const strip = (lines: Feature[]) =>
    lines.map((l) => (l.note && l.note === plan.bonusNote ? { title: l.title } : l));
  return {
    ...plan,
    features: strip(plan.features),
    yearlyFeatures: plan.yearlyFeatures && strip(plan.yearlyFeatures),
    firstMonthPriceUzs: undefined,
    firstMonthNote: undefined,
    bonusNote: undefined,
  };
}

export async function loadPlans(): Promise<void> {
  try {
    const old = clean(JSON.parse((await AsyncStorage.getItem(KEY)) ?? "null"));
    // Saqlangan nusxadagi aksiya tugagan bölişi mumkin: uni faqat server yangilaydi.
    saved = old
      ? { ...old, plans: old.plans.map(withoutOffers) }
      : FALLBACK;
  } catch {
    saved = FALLBACK;
  }
}

export const getPlans = (): Tariffs => saved;

export async function refreshPlans(): Promise<Tariffs> {
  if (Date.now() - checkedAt < FRESH_MS) return saved;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // Kim söraganini yubormaymiz: javob hammaga bir xil.
    const res = await fetch(`${API_BASE}/api/tariflar`, { signal: controller.signal });
    const plans = res.ok ? clean(await res.json()) : null;
    if (plans) {
      saved = plans;
      AsyncStorage.setItem(KEY, JSON.stringify(plans)).catch(() => {});
    }
    if (plans || res.status === 404) checkedAt = Date.now();
  } catch {
    // Internet yöq: saqlangani qoladi.
  } finally {
    clearTimeout(timer);
  }
  return saved;
}

/**
 * Kartadagi qatorlar. Har bir daqiqa yonida muddati turadi: kuniga yoki oyiga.
 * `features` bölsa, u töliq röyxat deb olinadi; bölmasa qatorlar sonlardan tuziladi.
 */
export function planLines(plan: Plan, freeMinPerDay: number | null, yearly = false): Feature[] {
  const given = yearly && plan.yearlyFeatures?.length ? plan.yearlyFeatures : plan.features;
  const lines = given.length ? [...given] : fromNumbers(plan, freeMinPerDay);
  if (plan.bonusNote && !lines.some((l) => l.note === plan.bonusNote || l.title === plan.bonusNote)) {
    const at = lines.findIndex((l) => /tabiiy ovoz/i.test(l.title) && !l.note);
    if (at >= 0) lines[at] = { ...lines[at], note: plan.bonusNote };
    else lines.push({ title: plan.bonusNote });
  }
  return lines;
}

function fromNumbers(plan: Plan, freeMinPerDay: number | null): Feature[] {
  if (plan.id === "free") {
    const daily = plan.minPerDay ?? freeMinPerDay;
    return [
      {
        title: daily ? `Dublyaj: kuniga ${daily} daqiqa` : "Dublyaj: har kuni bepul daqiqalar",
        note: "Har kuni yarim tunda yangilanadi.",
      },
      { title: "Oddiy ovoz: Sardor va Madina" },
      { title: "Röyxatdan ötmasdan" },
    ];
  }
  const lines: Feature[] = [];
  if (plan.naturalMinPerMonth) lines.push({ title: `Tabiiy ovoz: oyiga ${plan.naturalMinPerMonth} daqiqa` });
  if (plan.totalMinPerMonth) lines.push({ title: `Jami dublyaj: oyiga ${plan.totalMinPerMonth} daqiqa`, note: WITHIN });
  if (plan.afterCapNote) lines.push({ title: plan.afterCapNote });
  return lines;
}
