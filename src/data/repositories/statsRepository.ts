import { type AchievementStats, evaluateBadges, newlyUnlocked, type BadgeState } from '@/core/achievements';
import { bestStreak, currentStreak, dateRange } from '@/core/streaks';
import { addDays, parseDateKey, pad2, type DateKey } from '@/core/time';
import {
  getAdhkarByDate,
  getAdhkarFullDays,
  getCharityDayCount,
  getDhikrByDate,
  getDhikrTotal,
  getFastingTotals,
  getFasts,
  getUnlockedAchievements,
  recordUnlocked,
} from './activityRepository';
import { computeGoalStreaks, getRangeProgress } from './plannerRepository';
import { getExcusedDates, getPrayedCountsByDate, getPrayerTotals, getRangeLogs } from './prayerRepository';
import { getKhatmProgress, getPagesByDate } from './quranRepository';

export interface DaySummary {
  date: DateKey;
  prayers: number;
  jamaah: number;
  quranPages: number;
  dhikr: number;
  adhkar: number;
  goalsDone: number;
  goalsScheduled: number;
  fasted: boolean;
  /** A sister's period day (prayers excused). */
  excused: boolean;
}

export async function getDaySummaries(from: DateKey, to: DateKey): Promise<DaySummary[]> {
  const [prayers, logs, pages, dhikr, adhkar, goals, fasts] = await Promise.all([
    getPrayedCountsByDate(from, to),
    getRangeLogs(from, to),
    getPagesByDate(from, to),
    getDhikrByDate(from, to),
    getAdhkarByDate(from, to),
    getRangeProgress(from, to),
    getFasts(from, to),
  ]);
  return dateRange(from, to).map((date) => {
    const g = goals[date] ?? [];
    const scheduled = g.filter((p) => p.scheduled);
    return {
      date,
      prayers: prayers[date] ?? 0,
      jamaah: Object.values(logs[date] ?? {}).filter((s) => s === 'jamaah').length,
      quranPages: pages[date] ?? 0,
      dhikr: dhikr[date] ?? 0,
      adhkar: adhkar[date] ?? 0,
      goalsDone: scheduled.filter((p) => p.done).length,
      goalsScheduled: scheduled.length,
      fasted: fasts[date]?.status === 'fasted',
      excused: Object.values(logs[date] ?? {}).some((s) => s === 'excused'),
    };
  });
}

export interface PeriodReport {
  from: DateKey;
  to: DateKey;
  days: DaySummary[];
  prayersPrayed: number;
  prayersPossible: number;
  prayerRate: number;
  jamaah: number;
  quranPages: number;
  dhikr: number;
  adhkarSessions: number;
  fasts: number;
  goalCompletion: number;
  perfectDays: number;
  bestDay: DaySummary | null;
}

export async function getPeriodReport(from: DateKey, to: DateKey, today: DateKey): Promise<PeriodReport> {
  const end = to > today ? today : to;
  const days = end >= from ? await getDaySummaries(from, end) : [];
  const prayersPrayed = days.reduce((n, d) => n + d.prayers, 0);
  const prayersPossible = days.length * 5;
  const scheduled = days.reduce((n, d) => n + d.goalsScheduled, 0);
  const done = days.reduce((n, d) => n + d.goalsDone, 0);
  const score = (d: DaySummary) => d.prayers * 3 + d.quranPages + Math.min(5, d.dhikr / 100) + d.adhkar * 2 + d.goalsDone;
  const bestDay = days.length ? days.reduce((b, d) => (score(d) > score(b) ? d : b), days[0]) : null;
  return {
    from,
    to: end,
    days,
    prayersPrayed,
    prayersPossible,
    prayerRate: prayersPossible ? prayersPrayed / prayersPossible : 0,
    jamaah: days.reduce((n, d) => n + d.jamaah, 0),
    quranPages: days.reduce((n, d) => n + d.quranPages, 0),
    dhikr: days.reduce((n, d) => n + d.dhikr, 0),
    adhkarSessions: days.reduce((n, d) => n + d.adhkar, 0),
    fasts: days.filter((d) => d.fasted).length,
    goalCompletion: scheduled ? done / scheduled : 0,
    perfectDays: days.filter((d) => d.prayers >= 5 && d.goalsScheduled > 0 && d.goalsDone === d.goalsScheduled).length,
    bestDay: bestDay && score(bestDay) > 0 ? bestDay : null,
  };
}

export function monthBounds(year: number, month: number): { from: DateKey; to: DateKey } {
  const from = `${year}-${pad2(month)}-01`;
  const next = month === 12 ? `${year + 1}-01-01` : `${year}-${pad2(month + 1)}-01`;
  return { from, to: addDays(next, -1) };
}

export function shiftMonth(key: DateKey, delta: number): { year: number; month: number } {
  const { year, month } = parseDateKey(key);
  const m = month - 1 + delta;
  return { year: year + Math.floor(m / 12), month: (((m % 12) + 12) % 12) + 1 };
}

export interface StreakOverview {
  prayer: { current: number; best: number };
  quran: { current: number; best: number };
  adhkar: { current: number; best: number };
  goals: Record<string, { current: number; best: number }>;
}

export async function getStreaks(today: DateKey): Promise<StreakOverview> {
  const from = addDays(today, -400);
  const [totals, pages, adhkar, range, excused] = await Promise.all([
    getPrayerTotals(),
    getPagesByDate(from, today),
    getAdhkarByDate(from, today),
    getRangeProgress(addDays(today, -120), today),
    getExcusedDates(from, today),
  ]);
  const full = new Set(totals.fullDays);
  const quranDays = new Set(Object.keys(pages).filter((d) => pages[d] > 0));
  const adhkarDays = new Set(Object.keys(adhkar).filter((d) => adhkar[d] >= 2));
  // A sister's period days pause the prayer and Quran streaks instead of breaking them.
  return {
    prayer: { current: currentStreak(full, today, excused), best: bestStreak(full, excused) },
    quran: { current: currentStreak(quranDays, today, excused), best: bestStreak(quranDays, excused) },
    adhkar: { current: currentStreak(adhkarDays, today), best: bestStreak(adhkarDays) },
    goals: computeGoalStreaks(range, today),
  };
}

export async function getAchievementStats(today: DateKey): Promise<AchievementStats> {
  const [totals, khatm, dhikrTotal, adhkarDays, fasting, charityDays, streaks] = await Promise.all([
    getPrayerTotals(),
    getKhatmProgress(),
    getDhikrTotal(),
    getAdhkarFullDays(),
    getFastingTotals(),
    getCharityDayCount(),
    getStreaks(today),
  ]);
  const fajr = new Set(totals.fajrOnTimeDays);
  const bestGoal = Math.max(0, ...Object.values(streaks.goals).map((s) => s.best));
  return {
    prayersLogged: totals.prayed,
    bestPrayerStreak: bestStreak(totals.fullDays),
    fajrOnTimeStreak: Math.max(currentStreak(fajr, today), bestStreak(fajr)),
    jamaahCount: totals.jamaah,
    quranPagesTotal: khatm.totalPages,
    quranPagesDistinct: khatm.pagesRead + khatm.khatms * 604,
    khatmCount: khatm.khatms,
    bestQuranStreak: bestStreak(khatm.readingDays),
    dhikrTotal,
    adhkarDays,
    fastsTotal: fasting.fasted,
    ramadanFasts: fasting.ramadanFasted,
    charityDays,
    bestGoalStreak: bestGoal,
  };
}

/** Evaluates badges, persists unlock dates and returns any newly unlocked ones. */
export async function syncAchievements(today: DateKey): Promise<{ states: (BadgeState & { unlockedAt?: number })[]; fresh: BadgeState[] }> {
  const stats = await getAchievementStats(today);
  const states = evaluateBadges(stats);
  const unlocked = await getUnlockedAchievements();
  const fresh = newlyUnlocked(new Set(unlocked.keys()), states);
  await recordUnlocked(fresh.map((f) => f.id));
  const now = Date.now();
  return {
    states: states.map((s) => ({ ...s, unlockedAt: unlocked.get(s.id) ?? (s.unlocked ? now : undefined) })),
    fresh,
  };
}

export { getDhikrByDate };
