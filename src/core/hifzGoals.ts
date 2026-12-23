/**
 * Surah plans: memorise one surah at a steady pace (for example one verse of al-Mulk a day through Ramadan), on
 * their own or alongside the main sabaq / sabqi / manzil plan. Pure functions; the repository feeds them each verse's
 * memorisation and revision dates.
 */
import { addDays, diffDays, weekdayOfKey, type DateKey } from './time';

export interface SurahGoal {
  id: string;
  surah: number;
  /** Verses to learn on each plan day (used when there is no end date). */
  perDay: number;
  start: DateKey;
  /** Finish by this day (inclusive): the daily amount then adapts so the surah is done in time. */
  end: DateKey | null;
  /** Seven characters, Sunday first: 1 = a plan day. */
  days: string;
  /** Also revise the verses learnt before today. */
  revise: boolean;
  /** Reminder spec as in the planner ("@fajr+30", "21:00") or null. */
  reminder: string | null;
  /** Optional preset tag, e.g. 'ramadan'. */
  label: string | null;
  createdAt: number;
}

export interface GoalVerse {
  id: number;
  ayah: number;
  memorisedAt: string | null;
  lastReview: string | null;
}

export interface VerseSpan {
  firstId: number;
  lastId: number;
  fromAyah: number;
  toAyah: number;
  count: number;
}

export interface SurahGoalToday {
  /** upcoming: starts later; rest: not a plan day; active: a lesson today; finished: every verse memorised. */
  status: 'upcoming' | 'rest' | 'active' | 'finished';
  lesson: VerseSpan | null;
  lessonDone: boolean;
  review: VerseSpan | null;
  reviewDone: boolean;
  /** Verses memorised so far, including today. */
  memorised: number;
  total: number;
  /** Verses to learn today (0 on rest days and once finished). */
  todayTarget: number;
  /** When the surah will be finished at this pace (null when it can't be estimated). */
  finishBy: DateKey | null;
  /** Days until the start (upcoming only). */
  startsIn: number;
  /** Verses behind an even pace from the start (0 when on pace or ahead). */
  behind: number;
}

/** At most this many of the most recently learnt verses are revised with each lesson. */
export const REVIEW_LIMIT = 40;

export const isPlanDay = (days: string, key: DateKey) => days[weekdayOfKey(key)] === '1';

/** Plan days from `from` to `to`, both inclusive (0 if `to` is before `from`). */
export function countPlanDays(from: DateKey, to: DateKey, days: string): number {
  const n = diffDays(to, from) + 1;
  if (n <= 0) return 0;
  if (!days.includes('1')) return 0;
  const full = Math.floor(n / 7);
  let count = full * days.split('').filter((d) => d === '1').length;
  for (let k = full * 7; k < n; k++) if (isPlanDay(days, addDays(from, k))) count++;
  return count;
}

/** The date of the `count`-th plan day counting from `from` (inclusive); `from` itself when count ≤ 0. */
export function nthPlanDay(from: DateKey, count: number, days: string): DateKey {
  if (count <= 0 || !days.includes('1')) return from;
  let seen = 0;
  let d = from;
  for (let guard = 0; guard < 3700; guard++) {
    if (isPlanDay(days, d)) {
      seen++;
      if (seen === count) return d;
    }
    d = addDays(d, 1);
  }
  return d;
}

function span(vs: GoalVerse[]): VerseSpan | null {
  if (vs.length === 0) return null;
  return { firstId: vs[0].id, lastId: vs[vs.length - 1].id, fromAyah: vs[0].ayah, toAyah: vs[vs.length - 1].ayah, count: vs.length };
}

/** Verses per plan day for a goal, given how many are left at the start of today. */
export function dailyAmount(goal: Pick<SurahGoal, 'perDay' | 'end' | 'days'>, today: DateKey, remainingAtDayStart: number): number {
  if (remainingAtDayStart <= 0) return 0;
  if (!goal.end) return Math.max(1, Math.round(goal.perDay));
  const left = countPlanDays(today, goal.end, goal.days);
  // Past the end date (or no plan day left): everything that is left.
  return left <= 0 ? remainingAtDayStart : Math.max(1, Math.ceil(remainingAtDayStart / left));
}

/** Today's lesson and revision for one surah plan. `verses` are the surah's verses in order. */
export function surahGoalToday(goal: SurahGoal, verses: GoalVerse[], today: DateKey): SurahGoalToday {
  const total = verses.length;
  const before = verses.filter((v) => v.memorisedAt != null && v.memorisedAt < today);
  const memorised = verses.filter((v) => v.memorisedAt != null && v.memorisedAt <= today).length;
  const pending = verses.filter((v) => !(v.memorisedAt != null && v.memorisedAt < today));
  const base: SurahGoalToday = {
    status: 'active',
    lesson: null,
    lessonDone: false,
    review: null,
    reviewDone: false,
    memorised,
    total,
    todayTarget: 0,
    finishBy: null,
    startsIn: 0,
    behind: 0,
  };

  if (pending.length === 0) return { ...base, status: 'finished', finishBy: today };
  if (today < goal.start) {
    const n = dailyAmount(goal, goal.start, pending.length);
    return { ...base, status: 'upcoming', startsIn: diffDays(goal.start, today), finishBy: goal.end ?? nthPlanDay(goal.start, Math.ceil(pending.length / n), goal.days) };
  }

  // Revision: the verses learnt before today (the most recent ones when there are many).
  const reviewVerses = goal.revise ? before.slice(-REVIEW_LIMIT) : [];
  const review = span(reviewVerses);
  const reviewDone = reviewVerses.length > 0 && reviewVerses.every((v) => v.lastReview === today);

  const planDay = isPlanDay(goal.days, today);
  const n = planDay ? dailyAmount(goal, today, pending.length) : 0;
  const lessonVerses = pending.slice(0, n);
  const lessonDone = lessonVerses.length > 0 && lessonVerses.every((v) => v.memorisedAt === today);
  const finishedToday = lessonDone && lessonVerses.length === pending.length;

  // Finish date: a dated plan adapts its daily amount to end on its last day; otherwise the rest at the same pace.
  const afterToday = pending.length - lessonVerses.length;
  const finishBy =
    afterToday <= 0 && planDay
      ? today
      : goal.end && today < goal.end
        ? goal.end
        : nthPlanDay(addDays(today, 1), Math.ceil(afterToday / Math.max(1, goal.end ? afterToday : Math.round(goal.perDay))), goal.days);

  // Pace: where an even schedule from the start would be by the end of yesterday.
  const totalPlanDays = goal.end ? countPlanDays(goal.start, goal.end, goal.days) : 0;
  const elapsed = countPlanDays(goal.start, addDays(today, -1), goal.days);
  const expected = goal.end ? (totalPlanDays > 0 ? Math.round((total * Math.min(elapsed, totalPlanDays)) / totalPlanDays) : total) : Math.min(total, elapsed * Math.max(1, goal.perDay));
  const behind = Math.max(0, expected - before.length);

  return {
    ...base,
    status: finishedToday ? 'finished' : planDay ? 'active' : 'rest',
    lesson: span(lessonVerses),
    lessonDone,
    review,
    reviewDone,
    todayTarget: lessonVerses.length,
    finishBy,
    behind,
  };
}

/** Verses a day for a dated plan, as a range when the days don't divide the verses evenly (e.g. 30 verses in 29 days → 1–2). */
export function perDayRange(total: number, planDays: number): { low: number; high: number } {
  if (planDays <= 0) return { low: total, high: total };
  return { low: Math.max(1, Math.floor(total / planDays)), high: Math.max(1, Math.ceil(total / planDays)) };
}

/** Whether nothing is left to do today for this plan. */
export function goalDoneToday(d: SurahGoalToday): boolean {
  if (d.status === 'upcoming' || d.status === 'finished') return true;
  return (!d.lesson || d.lessonDone) && (!d.review || d.reviewDone);
}

/** Ready-made plans offered in the editor. */
export const SURAH_GOAL_PRESETS: { key: string; surah: number; perDay: number; ramadan?: boolean }[] = [
  { key: 'mulkRamadan', surah: 67, perDay: 1, ramadan: true },
  { key: 'yasin', surah: 36, perDay: 3 },
  { key: 'rahman', surah: 55, perDay: 3 },
  { key: 'waqiah', surah: 56, perDay: 3 },
  { key: 'kahf', surah: 18, perDay: 2 },
  { key: 'sajdah', surah: 32, perDay: 1 },
];

export const newGoalId = () => `sg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
