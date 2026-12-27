import { activePeriod, excusedPrayers, normalise, periodDates, predictions, type Period } from '@/core/cycle';
import type { PrayerName } from '@/core/prayer';
import { gregorianKeyToHijri } from '@/core/hijri';
import { addDays, toDateKey, type DateKey } from '@/core/time';
import { getFasts, setFast } from '@/data/repositories/activityRepository';
import { syncExcusedPrayers } from '@/data/repositories/prayerRepository';
import { useSettings } from '@/stores/settingsStore';

function todayKey(): DateKey {
  const tz = useSettings.getState().location?.timeZone;
  return toDateKey(new Date(), tz);
}

/**
 * Brings the prayer log in step with her period dates (prayers on those days are excused, never missed) and, for
 * Ramadan days, records the fast as excused so it shows in the qada balance. Safe to call often.
 */
export async function syncCycle(): Promise<void> {
  const s = useSettings.getState();
  const periods = s.profile.gender === 'female' ? normalise(s.cycle.periods) : [];
  const today = todayKey();
  const dates = periods.flatMap((p) => periodDates(p, today));
  await syncExcusedPrayers(periods.flatMap((p) => excusedPrayers(p, today)), today);
  // Home and the Prayer tab show the change straight away.
  const { bumpData } = await import('@/viewmodels/common');
  bumpData();
  if (!dates.length) return;
  const from = dates.reduce((a, b) => (a < b ? a : b));
  const fasts = await getFasts(from, today);
  for (const d of dates) {
    if (fasts[d]) continue;
    if (gregorianKeyToHijri(d, s.hijriAdjustment).month === 9) await setFast(d, 'ramadan', 'excused');
  }
}

/** Starts a period on `date` (today by default), from the prayer `from` of that day (Fajr: the whole day). */
export function startPeriod(date?: DateKey, from?: PrayerName): Period[] {
  const today = todayKey();
  const start = date ?? today;
  const s = useSettings.getState();
  const periods = normalise([{ start, end: null, ...(from && from !== 'fajr' ? { from } : {}) }, ...s.cycle.periods.filter((p) => p.start !== start)]);
  s.update('cycle', (c) => ({ ...c, periods }));
  return periods;
}

/**
 * Ends the period going on, on `date` (today by default). `resume` = the first prayer she prays again that day;
 * null when she prays again only from the next day.
 */
export function endPeriod(date?: DateKey, resume?: PrayerName | null): Period[] {
  const today = todayKey();
  const s = useSettings.getState();
  const active = activePeriod(normalise(s.cycle.periods), today) ?? s.cycle.periods.find((p) => p.end == null);
  if (!active) return s.cycle.periods;
  const end = date ?? today;
  const periods = normalise(s.cycle.periods.map((p) => (p.start === active.start ? { ...p, end: end < p.start ? p.start : end, resume: resume ?? null } : p)));
  s.update('cycle', (c) => ({ ...c, periods }));
  return periods;
}

export function removePeriod(start: DateKey) {
  useSettings.getState().update('cycle', (c) => ({ ...c, periods: c.periods.filter((p) => p.start !== start) }));
}

/** Prayer alerts are paused from today until this day (inclusive), or null when they are not. */
export function azanPausedUntil(today: DateKey): DateKey | null {
  const s = useSettings.getState();
  if (s.profile.gender !== 'female' || !s.cycle.muteAzan) return null;
  const periods = normalise(s.cycle.periods);
  const active = activePeriod(periods, today);
  if (!active) return null;
  if (active.end) return active.end;
  return predictions(periods, today).expectedEnd ?? addDays(today, 6);
}
