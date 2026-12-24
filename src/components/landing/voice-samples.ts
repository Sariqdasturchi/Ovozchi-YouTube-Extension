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
  lines: [string, string];
  secondLineAt: number;
  peaks: number[];
}

export const VOICE_SAMPLES: VoiceSample[] = [
  {
    id: "sardor",
    name: "Sardor",
    note: "Erkak ovozi, bepul",
    src: "/audio/sardor.mp3",
    lines: [
      "Xayrli oqşom. Olimlar Tinç okeanidan baliqning yangi turini kaşf etişdi.",
      "U quyoş nuri tuşmaydigan sakkiz kilometr çuqurlikda yaşaydi.",
    ],
    secondLineAt: 5.4,
    peaks: [66, 88, 81, 68, 43, 33, 44, 12, 6, 6, 6, 6, 6, 6, 6, 6, 55, 77, 60, 73, 47, 56, 59, 26, 49, 51, 48, 46, 55, 51, 56, 27, 62, 63, 52, 47, 51, 35, 45, 47, 34, 47, 24, 27, 35, 22, 19, 6, 6, 6, 51, 68, 49, 100, 65, 53, 80, 72, 23, 39, 77, 46, 46, 42, 46, 44, 46, 47, 40, 63, 55, 47, 43, 22, 13, 51, 30, 39, 48, 31, 30, 13, 6, 6],
  },
  {
    id: "madina",
    name: "Madina",
    note: "Ayol ovozi, bepul",
    src: "/audio/madina.mp3",
    lines: [
      "Tokioga xuş kelibsiz! Bugun keçqurun şaharning eng qadimiy bozorida köça taomlarini tatib köramiz.",
      "Qovurilgan baliq hididan ergaşib, özingiz eng zör joyni topasiz.",
    ],
    secondLineAt: 6.8,
    peaks: [88, 81, 84, 60, 42, 63, 49, 26, 33, 25, 6, 6, 6, 6, 6, 6, 13, 66, 98, 62, 50, 58, 80, 52, 47, 63, 70, 68, 54, 54, 55, 73, 54, 42, 35, 41, 48, 44, 47, 74, 55, 31, 37, 34, 12, 39, 33, 23, 33, 18, 6, 6, 10, 100, 99, 73, 82, 78, 75, 16, 49, 50, 55, 42, 37, 37, 53, 50, 53, 63, 53, 41, 91, 59, 76, 38, 48, 34, 33, 28, 30, 28, 21, 6],
  },
  {
    id: "tabiiy",
    name: "Tabiiy",
    note: "Jonli nutqqa yaqin, Premium",
    src: "/audio/tabiiy.mp3?v=3",
    lines: [
      "Olimlar okeandan baliqning yangi turini topişdi.",
      "U quyoş nuri tuşmaydigan joyda yaşaydi, şuning uçun közlari deyarli körmaydi.",
    ],
    secondLineAt: 2.6,
    peaks: [42, 86, 67, 52, 59, 28, 57, 43, 32, 55, 38, 51, 45, 46, 66, 29, 33, 52, 42, 52, 45, 40, 11, 44, 44, 31, 47, 15, 36, 22, 7, 6, 52, 100, 49, 50, 69, 75, 32, 57, 82, 63, 36, 44, 41, 59, 35, 44, 43, 33, 57, 37, 47, 32, 39, 23, 19, 6, 6, 26, 71, 71, 37, 38, 40, 65, 38, 26, 86, 38, 65, 48, 23, 56, 54, 31, 45, 15, 61, 32, 30, 19, 14, 6],
  },
];
