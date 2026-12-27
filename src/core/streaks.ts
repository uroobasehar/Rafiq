import { addDays, type DateKey } from './time';

/**
 * Current streak = consecutive qualifying days ending today (or yesterday, so an unfinished
 * today does not break the streak). Best streak = longest run in the set.
 */
export function currentStreak(days: Set<DateKey>, today: DateKey, paused?: Set<DateKey>): number {
  const ok = (d: DateKey) => days.has(d) || !!paused?.has(d);
  let cursor = ok(today) ? today : addDays(today, -1);
  let n = 0;
  let guard = 0;
  // Paused days (a sister's period) carry the streak across without adding to it.
  while (ok(cursor) && guard++ < 5000) {
    if (days.has(cursor)) n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function bestStreak(days: Iterable<DateKey>, paused?: Set<DateKey>): number {
  const set = new Set(days);
  const sorted = [...new Set([...set, ...(paused ?? [])])].sort();
  let best = 0;
  let run = 0;
  let prev: DateKey | null = null;
  for (const d of sorted) {
    if (!(prev && addDays(prev, 1) === d)) run = 0;
    if (set.has(d)) run++;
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
