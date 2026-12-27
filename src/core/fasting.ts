/**
 * Fasts to keep and the special days of the Hijri year. The day rules are the widely agreed ones: no fasting on the
 * two Eids and the days of tashreeq; Tasu'a and Ashura (9–10 Muharram), the day of Arafah (9 Dhul Hijjah), six days
 * of Shawwal and the start of Dhul Hijjah are the special Sunnah fasts the app reminds of.
 */
import { gregorianKeyToHijri, isWhiteDay, type HijriDate } from './hijri';
import { addDays, type DateKey } from './time';

export type SpecialFast = 'tasua' | 'ashura' | 'dhulhijjah' | 'arafah' | 'shawwal';

/** Eid al-Fitr (1 Shawwal), Eid al-Adha and the days of tashreeq (10–13 Dhul Hijjah). */
export function isForbiddenFastDay(h: HijriDate): boolean {
  return (h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13);
}

/** The special Sunnah fast that falls on this Hijri day, if any. */
export function specialFast(h: HijriDate): SpecialFast | null {
  if (h.month === 1 && h.day === 9) return 'tasua';
  if (h.month === 1 && h.day === 10) return 'ashura';
  if (h.month === 12 && h.day === 1) return 'dhulhijjah';
  if (h.month === 12 && h.day === 9) return 'arafah';
  if (h.month === 10 && h.day === 2) return 'shawwal';
  return null;
}

/** White days (13–15 of each month) on which fasting is allowed (not 13 Dhul Hijjah, a day of tashreeq). */
export function isFastingWhiteDay(h: HijriDate): boolean {
  return isWhiteDay(h) && !isForbiddenFastDay(h);
}

/** The next special Sunnah fasts from `from` (inclusive), looking up to `days` ahead. */
export function upcomingSpecialFasts(from: DateKey, adjustment: number, days = 400, limit = 4): { date: DateKey; kind: SpecialFast }[] {
  const out: { date: DateKey; kind: SpecialFast }[] = [];
  for (let i = 0; i < days && out.length < limit; i++) {
    const d = addDays(from, i);
    const k = specialFast(gregorianKeyToHijri(d, adjustment));
    if (k) out.push({ date: d, kind: k });
  }
  return out;
}

/** A fast she or he owes, other than Ramadan make-up days (which come from the Ramadan log). */
export interface FastDebt {
  id: string;
  /** nadhr = a vow ("if my exams go well I will fast two days"), kaffarah = an expiation, other = anything else. */
  kind: 'nadhr' | 'kaffarah' | 'other';
  title: string;
  /** Days owed in all. */
  total: number;
  /** The days already kept. */
  done: DateKey[];
  /** A vow whose condition hasn't happened yet: nothing is owed until it does. */
  waiting?: boolean;
  createdAt: number;
}

export function debtLeft(d: FastDebt): number {
  return d.waiting ? 0 : Math.max(0, d.total - d.done.length);
}

/** Ramadan make-up days still owed: days missed or excused in the Ramadan log, plus earlier ones she added, minus those kept. */
export function ramadanLeft(missedLogged: number, extra: number, kept: number): number {
  return Math.max(0, missedLogged + Math.max(0, extra) - kept);
}
