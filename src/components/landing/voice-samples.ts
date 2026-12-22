/**
 * Bosh sahifadagi ovoz namunalari: Ovozchi yaratgan haqiqiy yozuvlar.
 * `peaks` mp3 faylning o'zidan hisoblangan (84 ustun, 0-100),
 * `secondLineAt` ikkinchi jumla boshlanadigan soniya.
 */
export interface VoiceSample {
  id: string;
  name: string;
  note: string;
  src: string;
  secondLineAt: number;
  peaks: number[];
}

export const SAMPLE_LINES = [
  "Assalomu alaykum! Bugun biz React kutubxonasi bilan tanişamiz.",
  "useState hook yordamida komponent içida holatni saqlaşimiz mumkin.",
] as const;

export const VOICE_SAMPLES: VoiceSample[] = [
  {
    id: "sardor",
    name: "Sardor",
    note: "Erkak ovozi, bepul",
    src: "/audio/sardor.mp3",
    secondLineAt: 4.6,
    peaks: [77, 74, 94, 100, 79, 51, 62, 31, 23, 9, 6, 6, 6, 6, 6, 6, 6, 6, 17, 86, 61, 92, 65, 97, 55, 89, 12, 15, 11, 57, 63, 47, 54, 77, 74, 28, 53, 40, 39, 20, 25, 19, 6, 6, 6, 34, 52, 94, 37, 85, 74, 26, 95, 65, 82, 73, 59, 47, 57, 36, 69, 46, 78, 83, 50, 26, 35, 45, 18, 68, 50, 31, 56, 60, 36, 55, 38, 46, 28, 32, 12, 19, 6, 6],
  },
  {
    id: "madina",
    name: "Madina",
    note: "Ayol ovozi, bepul",
    src: "/audio/madina.mp3",
    secondLineAt: 4.9,
    peaks: [53, 53, 88, 79, 77, 38, 57, 41, 22, 24, 6, 6, 6, 6, 6, 6, 6, 6, 6, 66, 70, 100, 75, 43, 76, 76, 23, 10, 10, 32, 51, 33, 42, 60, 61, 31, 48, 38, 32, 23, 25, 25, 6, 6, 6, 27, 52, 83, 32, 77, 56, 31, 84, 68, 59, 84, 43, 42, 33, 40, 51, 47, 57, 71, 48, 23, 36, 45, 24, 50, 37, 24, 53, 45, 27, 38, 39, 43, 35, 44, 12, 20, 6, 6],
  },
  {
    id: "tabiiy",
    name: "Tabiiy ovoz",
    note: "Jonli nutqqa yaqin, Premium",
    src: "/audio/tabiiy.mp3",
    secondLineAt: 5.9,
    peaks: [79, 55, 71, 71, 69, 78, 70, 70, 63, 39, 65, 15, 6, 6, 6, 6, 7, 6, 6, 6, 33, 76, 94, 66, 44, 67, 83, 18, 12, 61, 21, 72, 50, 51, 46, 26, 27, 22, 24, 30, 6, 6, 6, 94, 100, 67, 31, 83, 16, 8, 7, 8, 85, 20, 8, 37, 33, 27, 22, 32, 8, 7, 7, 7, 82, 63, 61, 52, 25, 42, 59, 49, 64, 43, 45, 38, 40, 41, 46, 49, 36, 16, 15, 6],
  },
];
