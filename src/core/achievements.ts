/**
 * Achievement badges. Purely derived from local statistics — nothing leaves the device.
 * Titles/descriptions live in i18n under `badges.<id>`.
 */
export interface AchievementStats {
  prayersLogged: number;
  bestPrayerStreak: number;
  fajrOnTimeStreak: number;
  jamaahCount: number;
  quranPagesTotal: number;
  quranPagesDistinct: number;
  khatmCount: number;
  bestQuranStreak: number;
  dhikrTotal: number;
  adhkarDays: number;
  fastsTotal: number;
  ramadanFasts: number;
  charityDays: number;
  bestGoalStreak: number;
}

export const EMPTY_STATS: AchievementStats = {
  prayersLogged: 0,
  bestPrayerStreak: 0,
  fajrOnTimeStreak: 0,
  jamaahCount: 0,
  quranPagesTotal: 0,
  quranPagesDistinct: 0,
  khatmCount: 0,
  bestQuranStreak: 0,
  dhikrTotal: 0,
  adhkarDays: 0,
  fastsTotal: 0,
  ramadanFasts: 0,
  charityDays: 0,
  bestGoalStreak: 0,
};

export type BadgeCategory = 'salah' | 'quran' | 'dhikr' | 'fasting' | 'habits';

export interface BadgeDef {
  id: string;
  category: BadgeCategory;
  icon: string; // MaterialCommunityIcons glyph
  metric: keyof AchievementStats;
  target: number;
  tier: 1 | 2 | 3;
}

export const BADGES: BadgeDef[] = [
  { id: 'first-prayer', category: 'salah', icon: 'hands-pray', metric: 'prayersLogged', target: 1, tier: 1 },
  { id: 'salah-7', category: 'salah', icon: 'calendar-check', metric: 'bestPrayerStreak', target: 7, tier: 1 },
  { id: 'salah-30', category: 'salah', icon: 'calendar-star', metric: 'bestPrayerStreak', target: 30, tier: 2 },
  { id: 'salah-100', category: 'salah', icon: 'crown', metric: 'bestPrayerStreak', target: 100, tier: 3 },
  { id: 'fajr-7', category: 'salah', icon: 'weather-sunset-up', metric: 'fajrOnTimeStreak', target: 7, tier: 1 },
  { id: 'fajr-40', category: 'salah', icon: 'white-balance-sunny', metric: 'fajrOnTimeStreak', target: 40, tier: 3 },
  { id: 'jamaah-40', category: 'salah', icon: 'account-group', metric: 'jamaahCount', target: 40, tier: 2 },
  { id: 'quran-first', category: 'quran', icon: 'book-open-variant', metric: 'quranPagesTotal', target: 1, tier: 1 },
  { id: 'quran-juz', category: 'quran', icon: 'bookmark-check', metric: 'quranPagesDistinct', target: 20, tier: 1 },
  { id: 'quran-100', category: 'quran', icon: 'book-multiple', metric: 'quranPagesTotal', target: 100, tier: 2 },
  { id: 'quran-streak-30', category: 'quran', icon: 'fire', metric: 'bestQuranStreak', target: 30, tier: 2 },
  { id: 'khatm-1', category: 'quran', icon: 'star-crescent', metric: 'khatmCount', target: 1, tier: 3 },
  { id: 'dhikr-1000', category: 'dhikr', icon: 'counter', metric: 'dhikrTotal', target: 1000, tier: 1 },
  { id: 'dhikr-10000', category: 'dhikr', icon: 'infinity', metric: 'dhikrTotal', target: 10000, tier: 2 },
  { id: 'dhikr-100000', category: 'dhikr', icon: 'diamond-stone', metric: 'dhikrTotal', target: 100000, tier: 3 },
  { id: 'adhkar-7', category: 'dhikr', icon: 'shield-sun', metric: 'adhkarDays', target: 7, tier: 1 },
  { id: 'adhkar-30', category: 'dhikr', icon: 'shield-star', metric: 'adhkarDays', target: 30, tier: 2 },
  { id: 'fast-first', category: 'fasting', icon: 'food-off', metric: 'fastsTotal', target: 1, tier: 1 },
  { id: 'fast-10', category: 'fasting', icon: 'moon-waning-crescent', metric: 'fastsTotal', target: 10, tier: 2 },
  { id: 'ramadan-complete', category: 'fasting', icon: 'moon-full', metric: 'ramadanFasts', target: 29, tier: 3 },
  { id: 'charity-7', category: 'habits', icon: 'hand-coin', metric: 'charityDays', target: 7, tier: 1 },
  { id: 'habit-21', category: 'habits', icon: 'sprout', metric: 'bestGoalStreak', target: 21, tier: 2 },
  { id: 'habit-40', category: 'habits', icon: 'tree', metric: 'bestGoalStreak', target: 40, tier: 3 },
];

export interface BadgeState extends BadgeDef {
  value: number;
  progress: number; // 0..1
  unlocked: boolean;
}

export function evaluateBadges(stats: AchievementStats): BadgeState[] {
  return BADGES.map((b) => {
    const value = stats[b.metric] ?? 0;
    return { ...b, value, progress: Math.min(1, value / b.target), unlocked: value >= b.target };
  });
}

export function newlyUnlocked(before: Set<string>, states: BadgeState[]): BadgeState[] {
  return states.filter((s) => s.unlocked && !before.has(s.id));
}
