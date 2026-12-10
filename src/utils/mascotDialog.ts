import type { StudyActivityLog } from './studyAnalytics';

export type MascotCondition =
  | 'new_user'
  | 'night'
  | 'target_reached'
  | 'high_streak'
  | 'sick_inactive'
  | 'gloomy_missed'
  | 'not_studied';

export type MascotMood =
  | 'neutral'
  | 'happy'
  | 'sleepy'
  | 'gloomy'
  | 'sick'
  | 'angry';

export interface MascotDialogInput {
  hasAnyHistory: boolean;
  dailyDoneCards: number;
  isTargetReached: boolean;
  dueAnkiCount: number;
  streakDays: number;
  hour?: number;
  /** Number of calendar days since the learner's last recorded study session (0 = today, null = never) */
  daysSinceLastStudy?: number | null;
}

export interface MascotDialogState {
  condition: MascotCondition;
  mood: MascotMood;
  variants: string[];
}

export const MASCOT_MAX_LINE_LENGTH = 60;

export const MASCOT_MOOD_ORDER: readonly MascotMood[] = [
  'happy',
  'neutral',
  'gloomy',
  'sick',
  'angry',
  'sleepy',
];

export const MASCOT_MOOD_LABELS: Record<MascotMood, string> = {
  neutral: 'Siap',
  happy: 'Ceria',
  sleepy: 'Ngantuk',
  gloomy: 'Murung',
  sick: 'Sakit',
  angry: 'Kesal',
};

const TRANSPARENT_MASCOT_BY_SOURCE: Record<string, string> = {
  '/src/assets/images/stage_egg_n5_1795072569641.jpg':
    '/assets/mascots/egg_cowok.webp',
  '/src/assets/images/stage_hatch_n4_1795072570966.jpg':
    '/assets/mascots/hatch_cowok.webp',
  '/src/assets/images/stage_chick_n3_1795072571171.jpg':
    '/assets/mascots/chick_cowok.webp',
  '/src/assets/images/stage_grow_n2_1795072570529.jpg':
    '/assets/mascots/grow_cowok.webp',
  '/src/assets/images/stage_fly_n1_1795072570015.jpg':
    '/assets/mascots/fly_cowok.webp',
  '/src/assets/images/stage_egg_cewek_1795270161974.jpg':
    '/assets/mascots/egg_cewek.webp',
  '/src/assets/images/stage_hatch_cewek_1795270162328.jpg':
    '/assets/mascots/hatch_cewek.webp',
  '/src/assets/images/stage_chick_cewek_1795270162240.jpg':
    '/assets/mascots/chick_cewek.webp',
  '/src/assets/images/stage_grow_cewek_1795270163692.jpg':
    '/assets/mascots/grow_cewek.webp',
  '/src/assets/images/stage_fly_cewek_1795270163227.jpg':
    '/assets/mascots/fly_cewek.webp',
};

/**
 * Resolves the high-resolution (400x400) transparent PNG mascot asset
 * corresponding to the current learner rank & gender illustration.
 */
export function resolveTransparentMascotSrc(
  illustrationPath: string,
  overrideSrc?: string,
): string {
  if (overrideSrc && overrideSrc.trim().length > 0) {
    return overrideSrc.trim();
  }
  const normalizedKey = illustrationPath.replace(/\.webp$/i, '.jpg');
  return (
    TRANSPARENT_MASCOT_BY_SOURCE[illustrationPath] ??
    TRANSPARENT_MASCOT_BY_SOURCE[normalizedKey] ??
    illustrationPath
  );
}

export function isNightHour(hour: number): boolean {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return normalized >= 21 || normalized < 4;
}

function parseDateKeyUtc(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Computes how many calendar days have passed since the learner's most recent
 * non-zero activity day. Returns null when the learner has no active day history.
 */
export function computeDaysSinceLastStudy(
  days: StudyActivityLog['days'],
  todayKey: string,
): number | null {
  const todayMs = parseDateKeyUtc(todayKey);
  if (todayMs === null) return null;

  let latestActiveMs: number | null = null;
  for (const [key, entry] of Object.entries(days)) {
    if (!entry || entry.total <= 0) continue;
    const ms = parseDateKeyUtc(key);
    if (ms === null || ms > todayMs) continue;
    if (latestActiveMs === null || ms > latestActiveMs) {
      latestActiveMs = ms;
    }
  }

  if (latestActiveMs === null) return null;
  return Math.max(0, Math.round((todayMs - latestActiveMs) / 86_400_000));
}

export const MASCOT_ANGRY_VARIANTS: readonly string[] = [
  'Hmph, jangan dicolek terus dong.',
  'Eh, pelan-pelan ketuknya ya.',
  'Aduh, aku jadi pusing dicubit terus.',
  'Tahan dulu jarinya, yuk balik belajar.',
];

export const MASCOT_WAVE_VARIANTS: readonly string[] = [
  'Halo, mau mulai belajar apa hari ini?',
  'Hai, yuk cicil 5 kartu dulu bareng aku.',
  'Aku di sini kalau butuh teman latihan.',
  'Halo, senang lihat kamu mampir lagi.',
];

export const MASCOT_SOOTHE_VARIANTS: readonly string[] = [
  'Hehe, makasih sudah dielus. Lanjut belajar yuk.',
  'Nah, mood aku sudah enakan lagi nih.',
  'Oke, sudah tenang. Sekarang lanjut latihan.',
  'Makasih ya, enakan rasanya.',
];

export const MASCOT_SICK_VARIANTS: readonly string[] = [
  'Uhuk, sudah lama absen. Aku agak lemas nih.',
  'Brrr, coba 5 kartu biar aku baikan lagi.',
  'Aduh kepalaku, temani belajar sebentar ya.',
  'Hachii, butuh pemanasan latihan hari ini.',
];

export const MASCOT_GLOOMY_VARIANTS: readonly string[] = [
  'Kemarin sempat bolong, mulai lagi hari ini yuk?',
  'Agak sepi nih, temani aku 5 kartu ya.',
  'Belum ada latihan hari ini, mulai pelan aja.',
  'Nggak apa-apa sempat putus, lanjut dari sekarang.',
];

export function getMoodPreviewVariants(
  mood: MascotMood,
  dueAnkiCount: number,
  streakDays: number,
): string[] {
  switch (mood) {
    case 'angry':
      return [...MASCOT_ANGRY_VARIANTS];
    case 'sick':
      return [...MASCOT_SICK_VARIANTS];
    case 'gloomy':
      return [...MASCOT_GLOOMY_VARIANTS];
    case 'sleepy':
      return [
        'Sudah malam, santai sebentar yuk.',
        'Hoaaam, 5 kartu lalu istirahat ya.',
        'Malam yang tenang, belajar pelan aja.',
        'Waktunya rehat, besok lanjut lagi.',
      ];
    case 'happy':
      return streakDays >= 3
        ? [
            `Streak ${streakDays} hari, jaga ritmenya ya.`,
            'Ritme belajarmu lagi bagus minggu ini.',
            'Progres hari ini jalan mulus, lanjut terus.',
            'Enak lihat catatan belajarmu konsisten begini.',
          ]
        : [
            'Bagus, latihan hari ini jalan terus.',
            'Senang lihat kamu konsisten hari ini.',
            'Progres belajarmu pelan-pelan makin mantap.',
            'Satu sesi lagi atau cukup segini dulu?',
          ];
    default:
      return dueAnkiCount > 0
        ? [
            `Ada ${dueAnkiCount} kartu menunggu hari ini.`,
            `Yuk buka ${dueAnkiCount} kartu sebentar.`,
            'Siap belajar bahasa Jepang hari ini?',
            'Ketuk aku kapan saja kalau butuh jeda.',
          ]
        : [
            'Halo, aku teman belajarmu di sini.',
            'Antrean kartu kosong, coba intip Bunpou baru.',
            'Siap belajar bahasa Jepang hari ini?',
            'Ketuk aku kapan saja kalau butuh jeda.',
          ];
  }
}

export function resolveMascotDialogState(
  input: MascotDialogInput,
): MascotDialogState {
  const {
    hasAnyHistory,
    dailyDoneCards,
    isTargetReached,
    dueAnkiCount,
    streakDays,
    hour = new Date().getHours(),
    daysSinceLastStudy = null,
  } = input;

  // 1. Pengguna baru tanpa riwayat belajar sama sekali
  if (!hasAnyHistory && dailyDoneCards === 0 && streakDays === 0) {
    return {
      condition: 'new_user',
      mood: 'neutral',
      variants: [
        'Halo, aku teman belajarmu di sini.',
        'Salam kenal, yuk mulai dari 5 kartu dulu.',
        'Siap belajar bahasa Jepang hari ini?',
        'Pelan-pelan saja, mulai dari materi paling ringan.',
      ],
    };
  }

  // 2. Malam hari (setelah 21:00 hingga 03:59)
  if (isNightHour(hour)) {
    return {
      condition: 'night',
      mood: 'sleepy',
      variants: [
        'Sudah malam, santai sebentar yuk.',
        'Hoaaam, 5 kartu lalu istirahat ya.',
        'Malam yang tenang, belajar pelan aja.',
        'Waktunya rehat, besok lanjut lagi.',
      ],
    };
  }

  // 3. Target harian tercapai (tanpa duplikasi pesan kartu "Target hari ini tercapai")
  if (isTargetReached) {
    return {
      condition: 'target_reached',
      mood: 'happy',
      variants: [
        'Target hari ini beres.',
        'Latihanmu sudah tuntas untuk hari ini.',
        'Satu hari aman, besok tinggal lanjutkan.',
        'Selesai. Mau istirahat dulu atau tambah bonus?',
      ],
    };
  }

  // 4. Streak >= 3 hari
  if (streakDays >= 3) {
    return {
      condition: 'high_streak',
      mood: 'happy',
      variants: [
        `Streak ${streakDays} hari, jaga ritmenya ya.`,
        `Sudah ${streakDays} hari beruntun, lanjut yuk.`,
        `Catatan ${streakDays} hari tanpa bolong. Lumayan banget.`,
        `Sudah ${streakDays} hari konsisten, tinggal lanjut.`,
      ],
    };
  }

  // 5. Sakit / lemas: sudah >= 3 hari tidak belajar sejak sesi terakhir
  if (
    daysSinceLastStudy !== null &&
    daysSinceLastStudy >= 3 &&
    dailyDoneCards === 0
  ) {
    return {
      condition: 'sick_inactive',
      mood: 'sick',
      variants: [...MASCOT_SICK_VARIANTS],
    };
  }

  // 6. Murung / sedih: kemarin absen (streak putus) dan hari ini belum mulai
  if (
    daysSinceLastStudy !== null &&
    daysSinceLastStudy >= 1 &&
    streakDays === 0 &&
    dailyDoneCards === 0
  ) {
    return {
      condition: 'gloomy_missed',
      mood: 'gloomy',
      variants: [...MASCOT_GLOOMY_VARIANTS],
    };
  }

  // 7. Belum belajar hari ini / masih ada kartu menunggu
  if (dueAnkiCount > 0) {
    return {
      condition: 'not_studied',
      mood: 'neutral',
      variants: [
        `Ada ${dueAnkiCount} kartu menunggu hari ini.`,
        `Yuk buka ${dueAnkiCount} kartu sebentar.`,
        `Cicil pelan, masih ada ${dueAnkiCount} kartu siap review.`,
        `Pemanasan dulu, ada ${dueAnkiCount} kartu menanti.`,
      ],
    };
  }

  return {
    condition: 'not_studied',
    mood: 'neutral',
    variants: [
      'Kartu kosong, yuk intip materi baru.',
      'Santai dulu, atau coba baca Bunpou?',
      'Antrean bersih, cocok buat coba Tantangan.',
      'Semua kartu aman. Lanjut baca materi?',
    ],
  };
}

/**
 * Picks a random line from variants that is strictly different from previousLine
 * whenever more than one variant is available.
 */
export function pickNextMascotLine(
  variants: readonly string[],
  previousLine?: string,
  rng: () => number = Math.random,
): string {
  if (variants.length === 0) return '';
  if (variants.length === 1) return variants[0];

  const pool =
    previousLine !== undefined
      ? variants.filter((line) => line !== previousLine)
      : [...variants];

  const candidates = pool.length > 0 ? pool : variants;
  const rawIndex = Math.floor(rng() * candidates.length);
  const safeIndex = Math.max(0, Math.min(candidates.length - 1, rawIndex));
  return candidates[safeIndex];
}
