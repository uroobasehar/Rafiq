import { addDays, type DateKey } from './time';

/**
 * Current streak = consecutive qualifying days ending today (or yesterday, so an unfinished
 * today does not break the streak). Best streak = longest run in the set.
 */
export function currentStreak(days: Set<DateKey>, today: DateKey): number {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function bestStreak(days: Iterable<DateKey>): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: DateKey | null = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Dates between from and to inclusive. */
export function dateRange(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  let d = from;
  let guard = 0;
  while (d <= to && guard++ < 1000) {
    out.push(d);
    d = addDays(d, 1);
  }
  return out;
}
