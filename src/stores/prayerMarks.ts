/**
 * Prayer ticks that show at once. A tap writes to the database and every screen re-reads it, which can take a
 * moment while the app also re-plans its alerts; until then the tapped value is shown from here. Writes for one
 * prayer run one after another, so quick taps land in the order they were made.
 */
import { create } from 'zustand';
import type { PrayerName } from '@/core/prayer';
import type { DateKey } from '@/core/time';
import type { DayLog, PrayerStatus } from '@/data/repositories/prayerRepository';
import { markPrayer } from '@/viewmodels/actions';

type Overrides = Record<string, PrayerStatus | null>;

const usePrayerMarks = create<{ overrides: Overrides }>(() => ({ overrides: {} }));
const queues = new Map<string, Promise<void>>();

const keyOf = (date: DateKey, prayer: PrayerName) => `${date}|${prayer}`;

/** Marks `prayer` on `date` (null clears it), showing the new value straight away. */
export function setPrayerMark(date: DateKey, prayer: PrayerName, status: PrayerStatus | null, today: DateKey): void {
  const key = keyOf(date, prayer);
  usePrayerMarks.setState((s) => ({ overrides: { ...s.overrides, [key]: status } }));
  const run: Promise<void> = (queues.get(key) ?? Promise.resolve())
    .then(() => markPrayer(date, prayer, status, today))
    .catch(() => undefined)
    .then(() => {
      // Screens reload from the database right after the write; drop the shown value once they have it,
      // unless a newer tap on the same prayer is still on its way.
      setTimeout(() => {
        if (queues.get(key) !== run) return;
        queues.delete(key);
        usePrayerMarks.setState((s) => {
          const next = { ...s.overrides };
          delete next[key];
          return { overrides: next };
        });
      }, 4000);
    });
  queues.set(key, run);
}

/** The day's log with any tap that is still being saved applied on top. */
export function useMarkedLog(date: DateKey, log: DayLog | undefined): DayLog {
  const overrides = usePrayerMarks((s) => s.overrides);
  const out: DayLog = { ...(log ?? {}) };
  for (const [key, status] of Object.entries(overrides)) {
    const [d, p] = key.split('|') as [DateKey, PrayerName];
    if (d !== date) continue;
    if (status == null) delete out[p];
    else out[p] = status;
  }
  return out;
}
