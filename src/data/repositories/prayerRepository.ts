import { PRAYERS, type PrayerName } from '@/core/prayer';
import { addDays, type DateKey } from '@/core/time';
import { getAppDb } from '../db/database';

/** 'excused': a sister's period day — neither prayed nor missed. */
export type PrayerStatus = 'jamaah' | 'ontime' | 'late' | 'qada' | 'missed' | 'excused';
export const PRAYED_STATUSES: PrayerStatus[] = ['jamaah', 'ontime', 'late', 'qada'];
export type DayLog = Partial<Record<PrayerName, PrayerStatus>>;

export const isPrayed = (s?: PrayerStatus) => !!s && s !== 'missed' && s !== 'excused';

export async function getDayLog(date: DateKey): Promise<DayLog> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ prayer: PrayerName; status: PrayerStatus }>(
    'SELECT prayer, status FROM prayer_log WHERE date = ?',
    date,
  );
  const out: DayLog = {};
  for (const r of rows) out[r.prayer] = r.status;
  return out;
}

export async function setPrayerStatus(date: DateKey, prayer: PrayerName, status: PrayerStatus | null) {
  const db = await getAppDb();
  if (!status) {
    await db.runAsync('DELETE FROM prayer_log WHERE date = ? AND prayer = ?', date, prayer);
    return;
  }
  await db.runAsync(
    `INSERT INTO prayer_log (date, prayer, status, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(date, prayer) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`,
    date,
    prayer,
    status,
    Date.now(),
  );
}

export async function getRangeLogs(from: DateKey, to: DateKey): Promise<Record<DateKey, DayLog>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; prayer: PrayerName; status: PrayerStatus }>(
    'SELECT date, prayer, status FROM prayer_log WHERE date BETWEEN ? AND ? ORDER BY date',
    from,
    to,
  );
  const out: Record<DateKey, DayLog> = {};
  for (const r of rows) (out[r.date] ??= {})[r.prayer] = r.status;
  return out;
}

export interface PrayerTotals {
  logged: number;
  prayed: number;
  jamaah: number;
  fullDays: DateKey[];
  fajrOnTimeDays: DateKey[];
}

export async function getPrayerTotals(): Promise<PrayerTotals> {
  const db = await getAppDb();
  const totals = await db.getFirstAsync<{ logged: number; prayed: number; jamaah: number }>(
    `SELECT COUNT(*) AS logged,
            SUM(CASE WHEN status NOT IN ('missed','excused') THEN 1 ELSE 0 END) AS prayed,
            SUM(CASE WHEN status = 'jamaah' THEN 1 ELSE 0 END) AS jamaah
       FROM prayer_log`,
  );
  const full = await db.getAllAsync<{ date: DateKey }>(
    `SELECT date FROM prayer_log WHERE status NOT IN ('missed','excused') GROUP BY date HAVING COUNT(*) >= ${PRAYERS.length}`,
  );
  const fajr = await db.getAllAsync<{ date: DateKey }>(
    `SELECT date FROM prayer_log WHERE prayer = 'fajr' AND status IN ('jamaah','ontime')`,
  );
  return {
    logged: totals?.logged ?? 0,
    prayed: totals?.prayed ?? 0,
    jamaah: totals?.jamaah ?? 0,
    fullDays: full.map((r) => r.date),
    fajrOnTimeDays: fajr.map((r) => r.date),
  };
}

export async function getPrayedCountsByDate(from: DateKey, to: DateKey): Promise<Record<DateKey, number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; n: number }>(
    `SELECT date, COUNT(*) AS n FROM prayer_log WHERE status NOT IN ('missed','excused') AND date BETWEEN ? AND ? GROUP BY date`,
    from,
    to,
  );
  return Object.fromEntries(rows.map((r) => [r.date, r.n]));
}

/** Dates with at least one excused prayer (a sister's period days). */
export async function getExcusedDates(from?: DateKey, to?: DateKey): Promise<Set<DateKey>> {
  const db = await getAppDb();
  const rows = from && to
    ? await db.getAllAsync<{ date: DateKey }>("SELECT DISTINCT date FROM prayer_log WHERE status = 'excused' AND date BETWEEN ? AND ?", from, to)
    : await db.getAllAsync<{ date: DateKey }>("SELECT DISTINCT date FROM prayer_log WHERE status = 'excused'");
  return new Set(rows.map((r) => r.date));
}

/**
 * Keeps the log in step with the period: every excused prayer that has no status gets 'excused'; 'excused' entries
 * that no longer belong to a period (looking back `days`) are removed. Prayers she did log are never changed.
 */
export async function syncExcusedPrayers(entries: { date: DateKey; prayers: PrayerName[] }[], today: DateKey, days = 120) {
  const db = await getAppDb();
  const from = addDays(today, -days);
  const keep = new Set(entries.flatMap((e) => e.prayers.map((p) => `${e.date}|${p}`)));
  const existing = await db.getAllAsync<{ date: DateKey; prayer: PrayerName }>("SELECT date, prayer FROM prayer_log WHERE status = 'excused' AND date >= ?", from);
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const e of existing) if (!keep.has(`${e.date}|${e.prayer}`)) await db.runAsync("DELETE FROM prayer_log WHERE date = ? AND prayer = ? AND status = 'excused'", e.date, e.prayer);
    for (const e of entries) {
      if (e.date < from || e.date > today) continue;
      for (const p of e.prayers) {
        await db.runAsync("INSERT OR IGNORE INTO prayer_log (date, prayer, status, updated_at) VALUES (?, ?, 'excused', ?)", e.date, p, now);
      }
    }
  });
}

/** Prayers marked Missed in the log, per prayer (what is owed as qaza from the log). */
export async function getMissedCounts(): Promise<Partial<Record<PrayerName, number>>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ prayer: PrayerName; n: number }>("SELECT prayer, COUNT(*) AS n FROM prayer_log WHERE status = 'missed' GROUP BY prayer");
  const out: Partial<Record<PrayerName, number>> = {};
  for (const r of rows) out[r.prayer] = r.n;
  return out;
}
