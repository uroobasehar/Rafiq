/**
 * Period tracking for sisters: which days are excused from prayer, and gentle predictions from her own history.
 * Everything here is arithmetic on her dates; the app gives no fiqh rulings (schools differ on minimum and maximum
 * lengths and on istihada), and says so where it shows predictions.
 */
import { PRAYERS, type PrayerName } from './prayer';
import { addDays, type DateKey } from './time';

export interface Period {
  start: DateKey;
  /** Last day (inclusive); null while it is still going on. */
  end: DateKey | null;
  /** First prayer she did not pray on the start day (earlier ones that day are prayed as usual). Absent = Fajr. */
  from?: PrayerName;
  /** First prayer she prays again on the end day (earlier ones that day are excused). Absent or null = none that day. */
  resume?: PrayerName | null;
}

export const DEFAULT_CYCLE = 28;
export const DEFAULT_LENGTH = 7;

export function daysBetween(a: DateKey, b: DateKey): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

/** Newest first, without overlaps or duplicates (a later start wins). */
export function normalise(periods: Period[]): Period[] {
  const sorted = [...periods].filter((p) => p.start).sort((a, b) => (a.start < b.start ? 1 : -1));
  const out: Period[] = [];
  for (const p of sorted) {
    const prev = out[out.length - 1];
    if (prev && (p.end ?? p.start) >= prev.start) {
      // overlaps the newer one: keep the newer, extend its start
      prev.start = p.start < prev.start ? p.start : prev.start;
      continue;
    }
    out.push({ ...p, end: p.end && p.end < p.start ? p.start : p.end });
  }
  return out;
}

/** The period going on today, if any. */
export function activePeriod(periods: Period[], today: DateKey): Period | null {
  return periods.find((p) => p.start <= today && (p.end == null || p.end >= today)) ?? null;
}

/** Every date from a period's start to its end (or to today while it continues), oldest first. */
export function periodDates(p: Period, today: DateKey): DateKey[] {
  const last = p.end ?? today;
  const out: DateKey[] = [];
  for (let d = p.start, i = 0; d <= last && d <= today && i < 40; d = addDays(d, 1), i++) out.push(d);
  return out;
}

/**
 * The excused prayers of each day of a period (up to today): every prayer, except before `from` on the first day
 * and from `resume` on the last day.
 */
export function excusedPrayers(p: Period, today: DateKey): { date: DateKey; prayers: PrayerName[] }[] {
  const out: { date: DateKey; prayers: PrayerName[] }[] = [];
  for (const d of periodDates(p, today)) {
    let first = 0;
    let last: number = PRAYERS.length;
    if (d === p.start && p.from) first = Math.max(0, PRAYERS.indexOf(p.from));
    if (p.end && d === p.end && p.resume) last = Math.max(0, PRAYERS.indexOf(p.resume));
    const prayers = PRAYERS.slice(first, last);
    if (prayers.length) out.push({ date: d, prayers });
  }
  return out;
}

export function isExcused(date: DateKey, periods: Period[], today: DateKey): boolean {
  return periods.some((p) => p.start <= date && date <= (p.end ?? today) && date <= today);
}

/** Average length (days) of finished periods, and of cycles (start to next start), from the last six. */
export function averages(periods: Period[]): { length: number; cycle: number; known: boolean } {
  const ps = normalise(periods);
  const lengths = ps.filter((p) => p.end).slice(0, 6).map((p) => daysBetween(p.start, p.end!) + 1);
  const cycles: number[] = [];
  for (let i = 0; i < Math.min(ps.length - 1, 6); i++) {
    const c = daysBetween(ps[i + 1].start, ps[i].start);
    if (c >= 15 && c <= 60) cycles.push(c);
  }
  const avg = (xs: number[], d: number) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : d);
  return { length: avg(lengths, DEFAULT_LENGTH), cycle: avg(cycles, DEFAULT_CYCLE), known: cycles.length > 0 };
}

/** Expected last day of the period going on, and the expected start of the next one. */
export function predictions(periods: Period[], today: DateKey): { expectedEnd: DateKey | null; nextStart: DateKey | null; day: number | null } {
  const ps = normalise(periods);
  const { length, cycle } = averages(ps);
  const active = activePeriod(ps, today);
  const last = ps[0];
  return {
    expectedEnd: active && !active.end ? addDays(active.start, length - 1) : null,
    nextStart: last ? addDays(last.start, cycle) : null,
    day: active ? daysBetween(active.start, today) + 1 : null,
  };
}
