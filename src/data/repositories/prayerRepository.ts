import { PRAYERS, type PrayerName } from '@/core/prayer';
import type { DateKey } from '@/core/time';
import { getAppDb } from '../db/database';

export type PrayerStatus = 'jamaah' | 'ontime' | 'late' | 'qada' | 'missed';
export const PRAYED_STATUSES: PrayerStatus[] = ['jamaah', 'ontime', 'late', 'qada'];
export type DayLog = Partial<Record<PrayerName, PrayerStatus>>;

export const isPrayed = (s?: PrayerStatus) => !!s && s !== 'missed';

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
            SUM(CASE WHEN status != 'missed' THEN 1 ELSE 0 END) AS prayed,
            SUM(CASE WHEN status = 'jamaah' THEN 1 ELSE 0 END) AS jamaah
       FROM prayer_log`,
  );
  const full = await db.getAllAsync<{ date: DateKey }>(
    `SELECT date FROM prayer_log WHERE status != 'missed' GROUP BY date HAVING COUNT(*) >= ${PRAYERS.length}`,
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
    `SELECT date, COUNT(*) AS n FROM prayer_log WHERE status != 'missed' AND date BETWEEN ? AND ? GROUP BY date`,
    from,
    to,
  );
  return Object.fromEntries(rows.map((r) => [r.date, r.n]));
}
