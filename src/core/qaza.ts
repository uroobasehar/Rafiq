/**
 * Qaza (qada) prayers: the obligatory prayers still to be made up.
 *
 * What is owed for each prayer = prayers marked "Missed" in the prayer log + earlier missed prayers added by hand
 * − qaza prayers offered (ticked off here). A missed prayer that is later marked "Made up (qada)" on its own day
 * leaves the log's missed count by itself. Period days are excused, not missed, so they are never owed.
 * Witr is counted with Isha for those who hold it obligatory (wajib, the Hanafi school).
 */
import type { PrayerName } from './prayer';
import type { DateKey } from './time';

export const QAZA_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'] as const;
export type QazaPrayer = (typeof QAZA_PRAYERS)[number];
export type QazaCounts = Record<QazaPrayer, number>;

export interface QazaSettings {
  /** Missed before the log, added by hand. */
  extra: Partial<QazaCounts>;
  /** Made up, ticked off on this page. */
  done: Partial<QazaCounts>;
  /** Recent make-ups (newest last), for undo and the history list. */
  history: { d: DateKey; p: QazaPrayer }[];
  /** Count witr too (with Isha). */
  witr: boolean;
  /** A reminder each evening after Isha while prayers are owed. */
  reminder: boolean;
  /** How many a day the person aims for (the estimate of when they finish). */
  perDay: number;
}

export const DEFAULT_QAZA: QazaSettings = { extra: {}, done: {}, history: [], witr: true, reminder: false, perDay: 2 };

export function prayersFor(q: Pick<QazaSettings, 'witr'>): readonly QazaPrayer[] {
  return q.witr ? QAZA_PRAYERS : QAZA_PRAYERS.filter((p) => p !== 'witr');
}

/** Owed per prayer; never below zero. `missed` = prayers marked Missed in the log, per prayer. */
export function qazaOwed(missed: Partial<Record<PrayerName, number>>, q: QazaSettings): QazaCounts {
  const out = {} as QazaCounts;
  for (const p of QAZA_PRAYERS) {
    const logged = p === 'witr' ? (q.witr ? (missed.isha ?? 0) : 0) : (missed[p] ?? 0);
    const extra = p === 'witr' && !q.witr ? 0 : Math.max(0, q.extra[p] ?? 0);
    out[p] = Math.max(0, logged + extra - Math.max(0, q.done[p] ?? 0));
  }
  return out;
}

export function totalOwed(owed: QazaCounts, q: Pick<QazaSettings, 'witr'>): number {
  return prayersFor(q).reduce((s, p) => s + owed[p], 0);
}

export function totalDone(q: QazaSettings): number {
  return prayersFor(q).reduce((s, p) => s + Math.max(0, q.done[p] ?? 0), 0);
}

/** Days in a period of missed prayers: a lunar year is 354 days, a month 30. */
export function periodDays(n: number, unit: 'day' | 'month' | 'year'): number {
  const k = Math.max(0, Math.floor(n));
  return unit === 'year' ? k * 354 : unit === 'month' ? k * 30 : k;
}

/** Adds `days` days of missed prayers: one of each prayer per day (and witr when counted). */
export function addMissedDays(q: QazaSettings, days: number): QazaSettings {
  if (days <= 0) return q;
  const extra = { ...q.extra };
  for (const p of prayersFor(q)) extra[p] = Math.max(0, extra[p] ?? 0) + days;
  return { ...q, extra };
}

/** Ticks off one made-up prayer. */
export function offerOne(q: QazaSettings, p: QazaPrayer, today: DateKey): QazaSettings {
  const history = [...q.history, { d: today, p }];
  return { ...q, done: { ...q.done, [p]: Math.max(0, q.done[p] ?? 0) + 1 }, history: history.slice(-200) };
}

/** Takes back the last make-up of `p`. */
export function undoOne(q: QazaSettings, p: QazaPrayer): QazaSettings {
  if (!(q.done[p] ?? 0)) return q;
  const i = q.history.map((h) => h.p).lastIndexOf(p);
  const history = i >= 0 ? [...q.history.slice(0, i), ...q.history.slice(i + 1)] : q.history;
  return { ...q, done: { ...q.done, [p]: Math.max(0, (q.done[p] ?? 0) - 1) }, history };
}

/** Days to finish at `perDay` prayers a day. */
export function daysToFinish(total: number, perDay: number): number {
  return total > 0 ? Math.ceil(total / Math.max(1, perDay)) : 0;
}

/** Make-ups offered on `day`. */
export function doneOn(q: QazaSettings, day: DateKey): number {
  return q.history.filter((h) => h.d === day).length;
}
