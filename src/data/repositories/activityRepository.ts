import type { DateKey } from '@/core/time';
import { getAppDb } from '../db/database';

// ───────────── Tasbeeh

export interface CustomDhikr {
  id: string;
  ar: string;
  label: string;
  target: number;
}

export async function addTasbeehSession(dhikrId: string, count: number, target: number, date: DateKey) {
  if (count <= 0) return;
  const db = await getAppDb();
  await db.runAsync(
    'INSERT INTO tasbeeh_sessions (dhikr_id, count, target, date, created_at) VALUES (?, ?, ?, ?, ?)',
    dhikrId,
    count,
    target,
    date,
    Date.now(),
  );
}

export async function getDhikrTotal(date?: DateKey): Promise<number> {
  const db = await getAppDb();
  const r = date
    ? await db.getFirstAsync<{ n: number }>('SELECT COALESCE(SUM(count),0) AS n FROM tasbeeh_sessions WHERE date = ?', date)
    : await db.getFirstAsync<{ n: number }>('SELECT COALESCE(SUM(count),0) AS n FROM tasbeeh_sessions');
  return r?.n ?? 0;
}

export async function getDhikrByDate(from: DateKey, to: DateKey): Promise<Record<DateKey, number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; n: number }>(
    'SELECT date, SUM(count) AS n FROM tasbeeh_sessions WHERE date BETWEEN ? AND ? GROUP BY date',
    from,
    to,
  );
  return Object.fromEntries(rows.map((r) => [r.date, r.n]));
}

export async function getRecentTasbeeh(limit = 30) {
  const db = await getAppDb();
  return db.getAllAsync<{ id: number; dhikrId: string; count: number; target: number; date: DateKey; createdAt: number }>(
    'SELECT id, dhikr_id AS dhikrId, count, target, date, created_at AS createdAt FROM tasbeeh_sessions ORDER BY created_at DESC LIMIT ?',
    limit,
  );
}

export async function getCustomDhikr(): Promise<CustomDhikr[]> {
  const db = await getAppDb();
  return db.getAllAsync<CustomDhikr>('SELECT id, ar, label, target FROM tasbeeh_custom ORDER BY created_at');
}

export async function saveCustomDhikr(d: CustomDhikr) {
  const db = await getAppDb();
  await db.runAsync(
    `INSERT INTO tasbeeh_custom (id, ar, label, target, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET ar = excluded.ar, label = excluded.label, target = excluded.target`,
    d.id,
    d.ar,
    d.label,
    Math.max(1, Math.min(100000, Math.round(d.target))),
    Date.now(),
  );
}

export async function deleteCustomDhikr(id: string) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM tasbeeh_custom WHERE id = ?', id);
}

// ───────────── Fasting

export type FastKind = 'ramadan' | 'voluntary' | 'qada' | 'nadhr' | 'kaffarah';
export type FastStatus = 'fasted' | 'missed' | 'excused';

export interface FastEntry {
  date: DateKey;
  kind: FastKind;
  status: FastStatus;
  note: string | null;
}

export async function setFast(date: DateKey, kind: FastKind, status: FastStatus | null, note?: string) {
  const db = await getAppDb();
  if (!status) {
    await db.runAsync('DELETE FROM fasting_log WHERE date = ?', date);
    return;
  }
  await db.runAsync(
    `INSERT INTO fasting_log (date, kind, status, note, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET kind = excluded.kind, status = excluded.status, note = excluded.note, updated_at = excluded.updated_at`,
    date,
    kind,
    status,
    note ?? null,
    Date.now(),
  );
}

export async function getFasts(from: DateKey, to: DateKey): Promise<Record<DateKey, FastEntry>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<FastEntry>(
    'SELECT date, kind, status, note FROM fasting_log WHERE date BETWEEN ? AND ?',
    from,
    to,
  );
  return Object.fromEntries(rows.map((r) => [r.date, r]));
}

export async function getFastingTotals(): Promise<{ fasted: number; ramadanFasted: number; missedRamadan: number; qadaDone: number; voluntary: number }> {
  const db = await getAppDb();
  const r = await db.getFirstAsync<{ fasted: number; ramadanFasted: number; missedRamadan: number; qadaDone: number; voluntary: number }>(
    `SELECT
       SUM(CASE WHEN status = 'fasted' THEN 1 ELSE 0 END) AS fasted,
       SUM(CASE WHEN status = 'fasted' AND kind = 'ramadan' THEN 1 ELSE 0 END) AS ramadanFasted,
       SUM(CASE WHEN kind = 'ramadan' AND status IN ('missed','excused') THEN 1 ELSE 0 END) AS missedRamadan,
       SUM(CASE WHEN kind = 'qada' AND status = 'fasted' THEN 1 ELSE 0 END) AS qadaDone,
       SUM(CASE WHEN kind = 'voluntary' AND status = 'fasted' THEN 1 ELSE 0 END) AS voluntary
     FROM fasting_log`,
  );
  return {
    fasted: r?.fasted ?? 0,
    ramadanFasted: r?.ramadanFasted ?? 0,
    missedRamadan: r?.missedRamadan ?? 0,
    qadaDone: r?.qadaDone ?? 0,
    voluntary: r?.voluntary ?? 0,
  };
}

// ───────────── Adhkar completion

export async function markAdhkarComplete(date: DateKey, category: string) {
  const db = await getAppDb();
  await db.runAsync('INSERT OR IGNORE INTO adhkar_log (date, category, completed_at) VALUES (?, ?, ?)', date, category, Date.now());
}

export async function getAdhkarCompleted(date: DateKey): Promise<Set<string>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ category: string }>('SELECT category FROM adhkar_log WHERE date = ?', date);
  return new Set(rows.map((r) => r.category));
}

export async function getAdhkarByDate(from: DateKey, to: DateKey): Promise<Record<DateKey, number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; n: number }>(
    "SELECT date, COUNT(*) AS n FROM adhkar_log WHERE category IN ('morning','evening') AND date BETWEEN ? AND ? GROUP BY date",
    from,
    to,
  );
  return Object.fromEntries(rows.map((r) => [r.date, r.n]));
}

/** Adhkar categories completed per day (morning, evening, afterPrayer, sleep, waking). */
export async function getAdhkarCategoriesByDate(from: DateKey, to: DateKey): Promise<Record<DateKey, Set<string>>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; category: string }>('SELECT date, category FROM adhkar_log WHERE date BETWEEN ? AND ?', from, to);
  const out: Record<DateKey, Set<string>> = {};
  for (const r of rows) (out[r.date] ??= new Set()).add(r.category);
  return out;
}

export async function getAdhkarFullDays(): Promise<number> {
  const db = await getAppDb();
  const r = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM (SELECT date FROM adhkar_log WHERE category IN ('morning','evening') GROUP BY date HAVING COUNT(*) = 2)",
  );
  return r?.n ?? 0;
}

// ───────────── Charity

export async function addCharity(date: DateKey, amount: number, note?: string) {
  const db = await getAppDb();
  await db.runAsync(
    'INSERT INTO charity_log (date, amount, note, created_at) VALUES (?, ?, ?, ?)',
    date,
    Number.isFinite(amount) ? amount : 0,
    note?.trim() || null,
    Date.now(),
  );
}

export async function deleteCharity(id: number) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM charity_log WHERE id = ?', id);
}

export async function getCharity(from: DateKey, to: DateKey) {
  const db = await getAppDb();
  return db.getAllAsync<{ id: number; date: DateKey; amount: number; note: string | null }>(
    'SELECT id, date, amount, note FROM charity_log WHERE date BETWEEN ? AND ? ORDER BY created_at DESC',
    from,
    to,
  );
}

export async function getCharityByDate(from: DateKey, to: DateKey): Promise<Record<DateKey, number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; n: number }>(
    'SELECT date, COUNT(*) AS n FROM charity_log WHERE date BETWEEN ? AND ? GROUP BY date',
    from,
    to,
  );
  return Object.fromEntries(rows.map((r) => [r.date, r.n]));
}

export async function getCharityDayCount(): Promise<number> {
  const db = await getAppDb();
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(DISTINCT date) AS n FROM charity_log');
  return r?.n ?? 0;
}

// ───────────── Achievements (unlock timestamps)

export async function getUnlockedAchievements(): Promise<Map<string, number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ id: string; unlocked_at: number }>('SELECT id, unlocked_at FROM achievements');
  return new Map(rows.map((r) => [r.id, r.unlocked_at]));
}

export async function recordUnlocked(ids: string[]) {
  if (!ids.length) return;
  const db = await getAppDb();
  for (const id of ids) {
    await db.runAsync('INSERT OR IGNORE INTO achievements (id, unlocked_at) VALUES (?, ?)', id, Date.now());
  }
}
