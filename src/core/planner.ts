/**
 * Pure planning logic for the habit planner: reminder times relative to prayers, goal periods,
 * the "finish the Quran by …" plan and "complete a surah every N days" plans.
 */
import type { PrayerDay } from './prayer';
import { addDays, diffDays, parseDateKey, parseHHMM, toDateKey, weekdayOfKey, zonedDateTime, type DateKey } from './time';

export type GoalPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';
export const GOAL_PERIODS: GoalPeriod[] = ['daily', 'weekly', 'monthly', 'yearly'];

export type ReminderAnchor = 'time' | 'fajr' | 'sunrise' | 'duha' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'lastThird';
export const REMINDER_ANCHORS: ReminderAnchor[] = ['time', 'fajr', 'sunrise', 'duha', 'dhuhr', 'asr', 'maghrib', 'isha', 'lastThird'];

export interface ReminderSpec {
  anchor: ReminderAnchor;
  /** For anchor 'time': local "HH:MM". */
  time?: string;
  /** Minutes after (+) or before (−) the anchor. */
  offset: number;
}

/** Parses "07:30" (a clock time) or "@fajr+20" / "@isha-15" / "@lastThird" (relative to prayer times). */
export function parseReminder(raw: string | null | undefined): ReminderSpec | null {
  if (!raw) return null;
  const hm = parseHHMM(raw);
  if (hm) return { anchor: 'time', time: raw, offset: 0 };
  const m = /^@([a-zA-Z]+)([+-]\d{1,3})?$/.exec(raw.trim());
  if (!m) return null;
  const anchor = m[1] as ReminderAnchor;
  if (!REMINDER_ANCHORS.includes(anchor) || anchor === 'time') return null;
  return { anchor, offset: m[2] ? Number(m[2]) : 0 };
}

export function formatReminder(spec: ReminderSpec | null): string | null {
  if (!spec) return null;
  if (spec.anchor === 'time') return spec.time && parseHHMM(spec.time) ? spec.time : null;
  const off = Math.round(spec.offset);
  return `@${spec.anchor}${off === 0 ? '' : off > 0 ? `+${off}` : `${off}`}`;
}

/**
 * Chasht/Duha: the recommended time is when the sun is well up — here the midpoint between
 * sunrise and Dhuhr (≈ 9–10 am), well inside the Duha window (≈20 min after sunrise until just before noon).
 */
export function duhaTime(day: PrayerDay): Date {
  return new Date((day.sunrise.getTime() + day.dhuhr.getTime()) / 2);
}

/** Ishraq: about 20 minutes after sunrise. */
export function ishraqTime(day: PrayerDay): Date {
  return new Date(day.sunrise.getTime() + 20 * 60000);
}

/** Awwabin: after the Maghrib sunnah, about 15 minutes after Maghrib begins (prayed before Isha). */
export function awwabinTime(day: PrayerDay): Date {
  return new Date(day.maghrib.getTime() + 15 * 60000);
}

export interface NaflWindow {
  /** When the reminder fires / the recommended start. */
  start: Date;
  /** The end of the window (none for Ishraq, which runs on into Chasht). */
  end?: Date;
}

/**
 * Times for the voluntary prayers shown on the prayer screen. Tahajjud: the last third of the night until Fajr.
 * Ishraq: from ~20 min after sunrise. Chasht (Duha): recommended mid-morning, until shortly before Dhuhr (zawal).
 * Awwabin: after Maghrib until Isha.
 */
export function naflTimes(day: PrayerDay, nextFajr?: Date): Record<'tahajjud' | 'ishraq' | 'chasht' | 'awwabin', NaflWindow> {
  const zawal = new Date(day.dhuhr.getTime() - 10 * 60000);
  return {
    // The last third belongs to the night after `day`; it ends at the next day's Fajr (≈ 24 h after this Fajr).
    tahajjud: { start: day.lastThird, end: nextFajr ?? new Date(day.fajr.getTime() + 86400000) },
    ishraq: { start: ishraqTime(day) },
    chasht: { start: duhaTime(day), end: zawal },
    awwabin: { start: awwabinTime(day), end: day.isha },
  };
}

export function anchorTime(anchor: Exclude<ReminderAnchor, 'time'>, day: PrayerDay): Date {
  switch (anchor) {
    case 'duha':
      return duhaTime(day);
    case 'lastThird':
      return day.lastThird;
    default:
      return day[anchor];
  }
}

/** The moment a reminder fires on a given day. */
export function resolveReminder(spec: ReminderSpec, dateKey: DateKey, timeZone: string, day: PrayerDay | null): Date | null {
  if (spec.anchor === 'time') {
    const hm = parseHHMM(spec.time);
    return hm ? zonedDateTime(dateKey, hm.h, hm.m, timeZone) : null;
  }
  if (!day) return null;
  const base = anchorTime(spec.anchor, day);
  return new Date(base.getTime() + spec.offset * 60000);
}

export type DaySlot = 'morning' | 'day' | 'evening' | 'night' | 'anytime';
export const DAY_SLOTS: DaySlot[] = ['morning', 'day', 'evening', 'night', 'anytime'];

/** Where a goal sits in the day, from an explicit slot or its reminder. */
export function slotFor(spec: ReminderSpec | null, explicit?: DaySlot | null): DaySlot {
  if (explicit) return explicit;
  if (!spec) return 'anytime';
  switch (spec.anchor) {
    case 'fajr':
    case 'sunrise':
    case 'duha':
      return 'morning';
    case 'dhuhr':
      return 'day';
    case 'asr':
      return spec.offset >= 60 ? 'evening' : 'day';
    case 'maghrib':
      return 'evening';
    case 'isha':
    case 'lastThird':
      return 'night';
    case 'time': {
      const hm = parseHHMM(spec.time);
      if (!hm) return 'anytime';
      if (hm.h < 4) return 'night';
      if (hm.h < 12) return 'morning';
      if (hm.h < 16) return 'day';
      if (hm.h < 20) return 'evening';
      return 'night';
    }
  }
}

// ---- periods ---------------------------------------------------------------------------------

export interface PeriodRange {
  from: DateKey;
  to: DateKey;
  /** Days in the period. */
  days: number;
}

/** The week runs Monday → Sunday. */
export function periodRange(period: GoalPeriod, date: DateKey): PeriodRange {
  if (period === 'daily') return { from: date, to: date, days: 1 };
  if (period === 'weekly') {
    const back = (weekdayOfKey(date) + 6) % 7; // days since Monday
    const from = addDays(date, -back);
    return { from, to: addDays(from, 6), days: 7 };
  }
  const { year, month } = parseDateKey(date);
  if (period === 'monthly') {
    const from = `${year}-${String(month).padStart(2, '0')}-01`;
    const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const to = addDays(nextMonth, -1);
    return { from, to, days: diffDays(to, from) + 1 };
  }
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  return { from, to, days: diffDays(to, from) + 1 };
}

/** How much of a weekly/monthly/yearly target should be done by `date` to be on pace (inclusive). */
export function expectedByNow(period: GoalPeriod, target: number, date: DateKey): number {
  const r = periodRange(period, date);
  const elapsed = diffDays(date, r.from) + 1;
  return Math.min(target, Math.ceil((target * elapsed) / r.days));
}

// ---- finish-the-Quran plan ------------------------------------------------------------------------

export interface KhatmPlanInput {
  /** First day of the plan. */
  start: DateKey;
  /** Day the reader wants to finish (inclusive). */
  end: DateKey;
  /** Pages already completed when the plan started (0 = from the beginning). */
  startPage: number;
  totalPages: number;
}

export interface KhatmPlanStatus {
  /** Pages completed so far, including today. */
  position: number;
  remaining: number;
  /** Days left including today (0 after the end date). */
  daysLeft: number;
  /** Pages to read today (fixed for the day: based on progress up to yesterday). */
  todayTarget: number;
  /** Today's suggested page range, 1-based and inclusive (empty when finished). */
  todayFrom: number;
  todayTo: number;
  readToday: number;
  done: boolean;
  finished: boolean;
  /** Where an even pace from the start would be by the end of today. */
  expectedPosition: number;
  pace: 'ahead' | 'onTrack' | 'behind';
  /** Pages per day at the original even pace. */
  basePerDay: number;
}

export function khatmPlanStatus(plan: KhatmPlanInput, today: DateKey, readBeforeToday: number, readToday: number): KhatmPlanStatus {
  const total = Math.max(1, plan.totalPages);
  const startPage = clamp(Math.round(plan.startPage), 0, total);
  const totalDays = Math.max(1, diffDays(plan.end, plan.start) + 1);
  const basePerDay = Math.ceil((total - startPage) / totalDays);
  const posYesterday = clamp(startPage + readBeforeToday, 0, total);
  const position = clamp(posYesterday + readToday, 0, total);
  const remainingAtDayStart = total - posYesterday;
  const daysLeft = today > plan.end ? 0 : Math.max(1, diffDays(plan.end, today < plan.start ? plan.start : today) + 1);
  const todayTarget = remainingAtDayStart <= 0 ? 0 : daysLeft === 0 ? remainingAtDayStart : Math.ceil(remainingAtDayStart / daysLeft);
  // Where the reader should be by the end of today, and by the time today started.
  const expectedAt = (days: number) => clamp(startPage + Math.round(((total - startPage) * clamp(days, 0, totalDays)) / totalDays), 0, total);
  const expectedPosition = expectedAt(diffDays(today, plan.start) + 1);
  const expectedBeforeToday = expectedAt(diffDays(today, plan.start));
  const finished = position >= total;
  const slack = Math.max(1, Math.round(basePerDay / 2));
  // Today's portion isn't late until the day is over, so "behind" compares with where yesterday should have ended.
  const pace = finished || position >= expectedPosition + slack ? 'ahead' : position + slack < expectedBeforeToday ? 'behind' : 'onTrack';
  return {
    position,
    remaining: total - position,
    daysLeft,
    todayTarget,
    todayFrom: todayTarget > 0 ? posYesterday + 1 : 0,
    todayTo: todayTarget > 0 ? Math.min(total, posYesterday + todayTarget) : 0,
    readToday,
    done: finished || (todayTarget > 0 && readToday >= todayTarget),
    finished,
    expectedPosition,
    pace,
    basePerDay,
  };
}

/** Days needed to finish `pages` at `perDay` pages a day, and the resulting end date. */
export function endDateForPace(start: DateKey, pagesLeft: number, perDay: number): DateKey {
  const days = Math.max(1, Math.ceil(Math.max(0, pagesLeft) / Math.max(1, perDay)));
  return addDays(start, days - 1);
}

// ---- complete a surah every N days -------------------------------------------------------------

export interface SurahPlanToday {
  /** 1-based day within the current cycle. */
  cycleDay: number;
  cycle: number;
  perDay: number;
  /** Pages (in the chosen layout) to read today, in order. */
  pages: number[];
}

/** Splits a surah's pages evenly over `days`, repeating every `days` days from `start`. */
export function surahPlanToday(surahPages: number[], days: number, start: DateKey, today: DateKey): SurahPlanToday {
  const n = Math.max(1, Math.round(days));
  const elapsed = Math.max(0, diffDays(today, start));
  const cycleDay = (elapsed % n) + 1;
  const cycle = Math.floor(elapsed / n) + 1;
  const perDay = Math.max(1, Math.ceil(surahPages.length / n));
  // Spread evenly so the last day is not left with a stub: day k gets pages [floor(k·L/n), floor((k+1)·L/n)).
  const L = surahPages.length;
  const from = Math.floor(((cycleDay - 1) * L) / n);
  const to = Math.floor((cycleDay * L) / n);
  return { cycleDay, cycle, perDay, pages: surahPages.slice(from, Math.max(from + (L >= n ? 0 : 1), to)) };
}

// ---- helpers ----------------------------------------------------------------------------------------

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/** Local date key of the current moment in a time zone (re-exported for convenience). */
export const todayKey = (tz?: string) => toDateKey(new Date(), tz);
