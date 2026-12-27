import { LAYOUT_PAGES, type LayoutId } from '@/core/mushafLayout';
import {
  khatmPlanStatus,
  parseReminder,
  periodRange,
  slotFor,
  surahPlanToday,
  type DaySlot,
  type GoalPeriod,
  type KhatmPlanStatus,
  type SurahPlanToday,
} from '@/core/planner';
import { addDays, weekdayOfKey, type DateKey } from '@/core/time';
import { useSettings } from '@/stores/settingsStore';
import { getAppDb } from '../db/database';
import { getAdhkarCategoriesByDate, getCharityByDate, getDhikrByDate, getFasts } from './activityRepository';
import { getExcusedDates, getPrayedCountsByDate } from './prayerRepository';
import { getKhatmsByDate, getPageListsByDate, getPagesByDate, getSurahPages, getSurahReadsByDate } from './quranRepository';

export type GoalKind =
  | 'salah'
  | 'quran'
  | 'khatm'
  | 'surah'
  | 'surahPlan'
  | 'nafl'
  | 'dhikr'
  | 'adhkar'
  | 'fasting'
  | 'charity'
  | 'khatms'
  | 'custom';

export type NaflPrayer = 'tahajjud' | 'ishraq' | 'duha' | 'awwabin' | 'witr';

export interface GoalMeta {
  /** surah / surahPlan */
  surah?: number;
  /** surahPlan: complete the surah every N days */
  days?: number;
  /** surahPlan, khatm: first day of the plan */
  start?: DateKey;
  /** khatm: finish by this day */
  end?: DateKey;
  /** khatm: pages already done when the plan began */
  startPage?: number;
  /** khatm: page layout the plan counts in */
  layout?: LayoutId;
  /** nafl */
  prayer?: NaflPrayer;
  /** adhkar: morning | evening | sleep | … (absent = morning + evening) */
  category?: string;
  /** Where the goal sits in the day when it has no reminder. */
  slot?: DaySlot;
}

export interface Goal {
  id: string;
  kind: GoalKind;
  title: string;
  target: number;
  unit: string;
  icon: string;
  color: string;
  /** 7 chars, Sunday first: '1' = scheduled that weekday (daily goals). */
  days: string;
  /** "HH:MM" or a prayer-relative spec such as "@fajr+20" (see core/planner). */
  reminder: string | null;
  sort: number;
  active: boolean;
  builtin: string | null;
  period: GoalPeriod;
  meta: GoalMeta;
}

export interface GoalProgress {
  goal: Goal;
  /** Progress today (daily goals) or so far this week/month/year. */
  value: number;
  /** Effective target (plans compute theirs). */
  target: number;
  auto: number;
  manual: number;
  /** Manual entries made today only (for undo). */
  manualToday: number;
  scheduled: boolean;
  done: boolean;
  slot: DaySlot;
  khatm?: KhatmPlanStatus & { totalPages: number; layout: LayoutId };
  surahPlan?: SurahPlanToday & { readPages: number[]; surah: number };
}

export const GOAL_COLORS = ['emerald', 'gold', 'teal', 'rose', 'indigo', 'amber', 'sky', 'violet'] as const;

type DefaultGoal = Omit<Goal, 'sort'>;

const g = (x: Partial<DefaultGoal> & Pick<DefaultGoal, 'id' | 'kind' | 'title' | 'icon' | 'color'>): DefaultGoal => ({
  target: 1,
  unit: 'times',
  days: '1111111',
  reminder: null,
  active: false,
  builtin: x.id.replace(/^g-/, ''),
  period: 'daily',
  meta: {},
  ...x,
});

/**
 * The routine the planner starts with. Users switch each one on or off; built-in goals can be edited but not deleted.
 * Morning/evening adhkar and Tahajjud take their reminders from Settings → Azan & notifications.
 */
export const DEFAULT_GOALS: DefaultGoal[] = [
  g({ id: 'g-salah', kind: 'salah', title: 'Five daily prayers', target: 5, unit: 'prayers', icon: 'mosque', color: 'emerald', active: true }),
  g({ id: 'g-adhkar-m', kind: 'adhkar', title: 'Morning adhkar', icon: 'weather-sunset-up', color: 'teal', active: true, meta: { category: 'morning', slot: 'morning' } }),
  g({ id: 'g-adhkar-e', kind: 'adhkar', title: 'Evening adhkar', icon: 'weather-sunset-down', color: 'indigo', active: true, meta: { category: 'evening', slot: 'evening' } }),
  g({ id: 'g-yasin', kind: 'surah', title: 'Surah Yasin (morning)', icon: 'book-open-variant', color: 'gold', active: true, meta: { surah: 36, slot: 'morning' } }),
  g({ id: 'g-mulk', kind: 'surah', title: 'Surah al-Mulk (night)', icon: 'book-open-variant', color: 'violet', active: true, meta: { surah: 67, slot: 'night' } }),
  g({ id: 'g-quran', kind: 'quran', title: 'Read Quran', target: 2, unit: 'pages', icon: 'book-open-page-variant', color: 'gold', active: true, meta: { slot: 'anytime' } }),
  g({ id: 'g-dhikr', kind: 'dhikr', title: 'Daily dhikr', target: 100, unit: 'times', icon: 'counter', color: 'indigo', active: true }),
  g({ id: 'g-tahajjud', kind: 'nafl', title: 'Tahajjud', icon: 'weather-night', color: 'violet', meta: { prayer: 'tahajjud', slot: 'night' } }),
  g({ id: 'g-ishraq', kind: 'nafl', title: 'Ishraq', icon: 'white-balance-sunny', color: 'amber', reminder: '@sunrise+20', meta: { prayer: 'ishraq', slot: 'morning' } }),
  g({ id: 'g-duha', kind: 'nafl', title: 'Chasht (Duha)', icon: 'weather-sunny', color: 'amber', reminder: '@duha', meta: { prayer: 'duha', slot: 'morning' } }),
  g({ id: 'g-waqiah', kind: 'surah', title: 'Surah al-Waqiah (evening)', icon: 'book-open-variant', color: 'teal', meta: { surah: 56, slot: 'evening' } }),
  g({ id: 'g-baqarah', kind: 'surahPlan', title: 'Surah al-Baqarah', unit: 'pages', icon: 'book-open-page-variant', color: 'emerald', meta: { surah: 2, days: 7, slot: 'anytime' } }),
  g({ id: 'g-kahf', kind: 'surah', title: 'Surah al-Kahf on Friday', icon: 'book-open-variant', color: 'sky', days: '0000010', meta: { surah: 18, slot: 'morning' } }),
  g({ id: 'g-charity', kind: 'charity', title: 'Give charity', icon: 'hand-heart', color: 'rose', days: '0000010' }),
  g({ id: 'g-fasting', kind: 'fasting', title: 'Sunnah fast (Mon & Thu)', unit: 'fast', icon: 'food-apple-outline', color: 'amber', days: '0100100' }),
  g({ id: 'g-whitedays', kind: 'fasting', title: 'Fast the white days', target: 3, unit: 'fast', icon: 'moon-full', color: 'sky', period: 'monthly' }),
];

/** Builtins whose reminder lives in the notification settings rather than on the goal. */
export const SETTINGS_REMINDER: Record<string, 'morningAdhkar' | 'eveningAdhkar' | 'lastThird'> = {
  'adhkar-m': 'morningAdhkar',
  'adhkar-e': 'eveningAdhkar',
  tahajjud: 'lastThird',
};

/** Ready-made habits offered when adding a goal. `key` names the title in i18n (goals.templates.*). */
export interface GoalTemplate {
  key: string;
  goal: Omit<Goal, 'id' | 'sort' | 'active' | 'builtin' | 'title'>;
}

const tpl = (key: string, x: Partial<GoalTemplate['goal']> & Pick<GoalTemplate['goal'], 'kind' | 'icon' | 'color'>): GoalTemplate => ({
  key,
  goal: { target: 1, unit: 'times', days: '1111111', reminder: null, period: 'daily', meta: {}, ...x },
});

export const GOAL_TEMPLATES: GoalTemplate[] = [
  tpl('awwabin', { kind: 'nafl', icon: 'weather-sunset', color: 'violet', reminder: '@maghrib+15', meta: { prayer: 'awwabin', slot: 'evening' } }),
  tpl('witr', { kind: 'nafl', icon: 'star-crescent', color: 'indigo', reminder: '@isha+30', meta: { prayer: 'witr', slot: 'night' } }),
  tpl('sajdah', { kind: 'surah', icon: 'book-open-variant', color: 'teal', meta: { surah: 32, slot: 'night' } }),
  tpl('dukhan', { kind: 'surah', icon: 'book-open-variant', color: 'sky', days: '0000100', meta: { surah: 44, slot: 'night' } }),
  tpl('rahman', { kind: 'surah', icon: 'book-open-variant', color: 'rose', meta: { surah: 55, slot: 'anytime' } }),
  tpl('istighfar', { kind: 'custom', icon: 'hands-pray', color: 'emerald', target: 100 }),
  tpl('durood', { kind: 'custom', icon: 'star-four-points', color: 'gold', target: 100 }),
  tpl('sleepAdhkar', { kind: 'adhkar', icon: 'bed', color: 'indigo', meta: { category: 'sleep', slot: 'night' } }),
  tpl('quranMemorise', { kind: 'custom', icon: 'brain', color: 'violet', meta: { slot: 'anytime' } }),
  tpl('islamicBook', { kind: 'custom', icon: 'bookshelf', color: 'amber', target: 10, unit: 'pages' }),
  tpl('family', { kind: 'custom', icon: 'account-heart', color: 'rose', period: 'weekly' }),
  tpl('newDua', { kind: 'custom', icon: 'hand-heart', color: 'teal', period: 'weekly' }),
  tpl('monthlyCharity', { kind: 'charity', icon: 'hand-coin', color: 'rose', target: 4, period: 'monthly' }),
  tpl('quranJuzMonth', { kind: 'quran', icon: 'book-open-page-variant', color: 'gold', target: 20, unit: 'pages', period: 'weekly' }),
  tpl('shawwal', { kind: 'fasting', icon: 'food-apple-outline', color: 'amber', target: 6, unit: 'fast', period: 'yearly' }),
  tpl('khatmYear', { kind: 'khatms', icon: 'star-crescent', color: 'emerald', target: 2, unit: 'khatm', period: 'yearly' }),
];

interface GoalRow {
  id: string;
  kind: GoalKind;
  title: string;
  target: number;
  unit: string;
  icon: string;
  color: string;
  days: string;
  reminder: string | null;
  sort: number;
  active: number;
  builtin: string | null;
  period: string | null;
  meta: string | null;
}

function parseMeta(raw: string | null): GoalMeta {
  if (!raw) return {};
  try {
    const m = JSON.parse(raw) as unknown;
    return m && typeof m === 'object' ? (m as GoalMeta) : {};
  } catch {
    return {};
  }
}

const PERIODS: GoalPeriod[] = ['daily', 'weekly', 'monthly', 'yearly'];
const fromRow = (r: GoalRow): Goal => ({
  ...r,
  active: !!r.active,
  period: PERIODS.includes(r.period as GoalPeriod) ? (r.period as GoalPeriod) : 'daily',
  meta: parseMeta(r.meta),
});

/** Adds any built-in goal this install doesn't have yet (new installs get all; upgrades get the new ones, switched off). */
export async function ensureDefaultGoals() {
  const db = await getAppDb();
  const existing = new Set((await db.getAllAsync<{ id: string }>('SELECT id FROM goals')).map((r) => r.id));
  const fresh = existing.size === 0;
  let sort = existing.size;
  for (const [i, d] of DEFAULT_GOALS.entries()) {
    if (existing.has(d.id)) continue;
    await saveGoal({ ...d, active: fresh ? d.active : false, sort: fresh ? i : sort++ });
  }
  // The first version had one combined "Morning & evening adhkar" goal; it is now two separate goals.
  if (existing.has('g-adhkar')) {
    await db.runAsync("UPDATE goals SET active = 0 WHERE id = 'g-adhkar'");
    if (!fresh) await db.runAsync("UPDATE goals SET active = 1 WHERE id IN ('g-adhkar-m','g-adhkar-e')");
  }
}

export async function listGoals(includeInactive = false): Promise<Goal[]> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<GoalRow>(
    `SELECT id, kind, title, target, unit, icon, color, days, reminder, sort, active, builtin, period, meta FROM goals
      ${includeInactive ? '' : 'WHERE active = 1'} ORDER BY sort, created_at`,
  );
  return rows.map(fromRow);
}

export async function getGoal(id: string): Promise<Goal | null> {
  const db = await getAppDb();
  const r = await db.getFirstAsync<GoalRow>(
    'SELECT id, kind, title, target, unit, icon, color, days, reminder, sort, active, builtin, period, meta FROM goals WHERE id = ?',
    id,
  );
  return r ? fromRow(r) : null;
}

export async function saveGoal(goal: Goal) {
  const db = await getAppDb();
  const days = /^[01]{7}$/.test(goal.days) && goal.days.includes('1') ? goal.days : '1111111';
  const reminder = goal.reminder && parseReminder(goal.reminder) ? goal.reminder : null;
  await db.runAsync(
    `INSERT INTO goals (id, kind, title, target, unit, icon, color, days, reminder, sort, active, builtin, period, meta, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, title = excluded.title, target = excluded.target,
       unit = excluded.unit, icon = excluded.icon, color = excluded.color, days = excluded.days,
       reminder = excluded.reminder, sort = excluded.sort, active = excluded.active, period = excluded.period, meta = excluded.meta`,
    goal.id,
    goal.kind,
    goal.title.trim().slice(0, 80) || 'Goal',
    Math.max(1, Math.min(100000, Math.round(goal.target))),
    goal.unit,
    goal.icon,
    goal.color,
    days,
    reminder,
    goal.sort,
    goal.active ? 1 : 0,
    goal.builtin,
    PERIODS.includes(goal.period) ? goal.period : 'daily',
    JSON.stringify(goal.meta ?? {}),
    Date.now(),
  );
}

export async function setGoalActive(id: string, active: boolean) {
  const db = await getAppDb();
  await db.runAsync('UPDATE goals SET active = ? WHERE id = ?', active ? 1 : 0, id);
}

export async function deleteGoal(id: string) {
  const db = await getAppDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM goal_entries WHERE goal_id = ?', id);
    await db.runAsync('DELETE FROM goals WHERE id = ? AND builtin IS NULL', id);
  });
}

export async function addManualProgress(goalId: string, date: DateKey, delta: number) {
  const db = await getAppDb();
  // Plans allow negative corrections (e.g. "I'm actually on page 40"); other goals floor at 0.
  await db.runAsync(
    `INSERT INTO goal_entries (goal_id, date, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(goal_id, date) DO UPDATE SET value = value + ?, updated_at = excluded.updated_at`,
    goalId,
    date,
    delta,
    Date.now(),
    delta,
  );
}

export const isScheduled = (goal: Goal, date: DateKey) => goal.period !== 'daily' || goal.days[weekdayOfKey(date)] === '1';

export const goalSlot = (goal: Goal): DaySlot => slotFor(parseReminder(goal.reminder), goal.meta.slot ?? null);

// ---- progress ------------------------------------------------------------------------------------------

interface Sources {
  salah: Record<DateKey, number>;
  quran: Record<DateKey, number>;
  pageLists: Record<DateKey, number[]>;
  dhikr: Record<DateKey, number>;
  adhkar: Record<DateKey, Set<string>>;
  charity: Record<DateKey, number>;
  fasting: Record<DateKey, number>;
  surahs: Record<DateKey, Set<number>>;
  khatms: Record<DateKey, number>;
  surahPages: Map<number, number[]>;
  layout: LayoutId;
  /** A sister's period days: prayer goals are not due. */
  excused: Set<DateKey>;
}

function currentLayout(): LayoutId {
  return useSettings.getState().mushafLayout === 16 ? 16 : 15;
}

async function loadSources(from: DateKey, to: DateKey, goals: Goal[]): Promise<Sources> {
  const layout = currentLayout();
  const tz = useSettings.getState().location?.timeZone;
  const planSurahs = [...new Set(goals.filter((x) => x.kind === 'surahPlan' && x.meta.surah).map((x) => x.meta.surah as number))];
  const [excused, salah, quran, pageLists, dhikr, adhkar, charity, fasts, surahs, khatms, ...pageArrays] = await Promise.all([
    getExcusedDates(from, to),
    getPrayedCountsByDate(from, to),
    getPagesByDate(from, to),
    getPageListsByDate(from, to, layout),
    getDhikrByDate(from, to),
    getAdhkarCategoriesByDate(from, to),
    getCharityByDate(from, to),
    getFasts(from, to),
    getSurahReadsByDate(from, to),
    getKhatmsByDate(from, to, tz),
    ...planSurahs.map((s) => getSurahPages(s, layout)),
  ]);
  const fasting: Record<DateKey, number> = {};
  for (const [d, f] of Object.entries(fasts)) if (f.status === 'fasted') fasting[d] = 1;
  const surahPages = new Map<number, number[]>();
  planSurahs.forEach((s, i) => surahPages.set(s, pageArrays[i]));
  return { salah, quran, pageLists, dhikr, adhkar, charity, fasting, surahs, khatms, surahPages, layout, excused };
}

async function loadManual(from: DateKey, to: DateKey): Promise<Record<string, Record<DateKey, number>>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ goal_id: string; date: DateKey; value: number }>(
    'SELECT goal_id, date, value FROM goal_entries WHERE date BETWEEN ? AND ?',
    from,
    to,
  );
  const out: Record<string, Record<DateKey, number>> = {};
  for (const r of rows) (out[r.goal_id] ??= {})[r.date] = r.value;
  return out;
}

/** Automatic progress for one day, from what the user did elsewhere in the app. */
function autoFor(goal: Goal, date: DateKey, src: Sources): number {
  switch (goal.kind) {
    case 'salah':
      return src.salah[date] ?? 0;
    case 'quran':
    case 'khatm':
      return src.quran[date] ?? 0;
    case 'dhikr':
      return src.dhikr[date] ?? 0;
    case 'charity':
      return src.charity[date] ?? 0;
    case 'fasting':
      return src.fasting[date] ?? 0;
    case 'khatms':
      return src.khatms[date] ?? 0;
    case 'surah':
      return goal.meta.surah && src.surahs[date]?.has(goal.meta.surah) ? 1 : 0;
    case 'adhkar': {
      const done = src.adhkar[date];
      if (!done) return 0;
      if (goal.meta.category) return done.has(goal.meta.category) ? 1 : 0;
      return (done.has('morning') ? 1 : 0) + (done.has('evening') ? 1 : 0);
    }
    default:
      return 0;
  }
}

function sumRange(rec: Record<DateKey, number> | undefined, from: DateKey, to: DateKey): number {
  if (!rec) return 0;
  let s = 0;
  for (const [d, v] of Object.entries(rec)) if (d >= from && d <= to) s += v;
  return s;
}

function progressFor(goal: Goal, date: DateKey, src: Sources, manual: Record<string, Record<DateKey, number>>): GoalProgress {
  const m = manual[goal.id] ?? {};
  const manualToday = m[date] ?? 0;
  const prayerGoal = goal.kind === 'salah' || goal.kind === 'nafl';
  const base = { goal, manualToday, scheduled: isScheduled(goal, date) && !(prayerGoal && src.excused.has(date)), slot: goalSlot(goal) };

  if (goal.kind === 'khatm' && goal.meta.start && goal.meta.end) {
    const layout = goal.meta.layout === 16 ? 16 : 15;
    const totalPages = LAYOUT_PAGES[layout];
    const yesterday = addDays(date, -1);
    let before = 0;
    let d = goal.meta.start;
    let guard = 0;
    while (d <= yesterday && guard++ < 4000) {
      before += (src.quran[d] ?? 0) + (m[d] ?? 0);
      d = addDays(d, 1);
    }
    const autoToday = src.quran[date] ?? 0;
    const status = khatmPlanStatus(
      { start: goal.meta.start, end: goal.meta.end, startPage: goal.meta.startPage ?? 0, totalPages },
      date,
      date >= goal.meta.start ? Math.max(0, before) : 0,
      date >= goal.meta.start ? Math.max(0, autoToday + manualToday) : 0,
    );
    return {
      ...base,
      value: status.readToday,
      target: status.todayTarget,
      auto: autoToday,
      manual: manualToday,
      done: status.done,
      khatm: { ...status, totalPages, layout },
    };
  }

  if (goal.kind === 'surahPlan' && goal.meta.surah) {
    const pages = src.surahPages.get(goal.meta.surah) ?? [];
    const plan = surahPlanToday(pages, goal.meta.days ?? 7, goal.meta.start ?? date, date);
    const readSet = new Set(src.pageLists[date] ?? []);
    const readPages = plan.pages.filter((p) => readSet.has(p));
    const value = readPages.length + manualToday;
    return {
      ...base,
      value,
      target: plan.pages.length,
      auto: readPages.length,
      manual: manualToday,
      done: plan.pages.length > 0 && value >= plan.pages.length,
      surahPlan: { ...plan, readPages, surah: goal.meta.surah },
    };
  }

  if (goal.period !== 'daily') {
    const r = periodRange(goal.period, date);
    const to = date < r.to ? date : r.to;
    let auto = 0;
    let d = r.from;
    let guard = 0;
    while (d <= to && guard++ < 400) {
      auto += autoFor(goal, d, src);
      d = addDays(d, 1);
    }
    const manualSum = sumRange(m, r.from, to);
    const value = Math.max(0, auto + manualSum);
    return { ...base, value, target: goal.target, auto, manual: manualSum, done: value >= goal.target };
  }

  const auto = autoFor(goal, date, src);
  const raw = Math.max(0, auto + manualToday);
  const value = goal.kind === 'salah' ? Math.min(5, raw) : raw;
  return { ...base, value, target: goal.target, auto, manual: manualToday, done: value >= goal.target };
}

/** How far back data must be loaded to evaluate these goals on `to`. */
function earliestNeeded(goals: Goal[], from: DateKey, to: DateKey): DateKey {
  let min = from;
  for (const x of goals) {
    if (x.period !== 'daily') {
      const r = periodRange(x.period, from);
      if (r.from < min) min = r.from;
    }
    if (x.kind === 'khatm' && x.meta.start && x.meta.start < min) min = x.meta.start;
  }
  return min < to ? min : to;
}

export async function getDayProgress(date: DateKey): Promise<GoalProgress[]> {
  const goals = await listGoals();
  const from = earliestNeeded(goals, date, date);
  const [src, manual] = await Promise.all([loadSources(from, date, goals), loadManual(from, date)]);
  return goals.map((x) => progressFor(x, date, src, manual));
}

export async function getRangeProgress(from: DateKey, to: DateKey, includeInactive = false): Promise<Record<DateKey, GoalProgress[]>> {
  const goals = await listGoals(includeInactive);
  const start = earliestNeeded(goals, from, to);
  const [src, manual] = await Promise.all([loadSources(start, to, goals), loadManual(start, to)]);
  const out: Record<DateKey, GoalProgress[]> = {};
  let d = from;
  let guard = 0;
  while (d <= to && guard++ < 800) {
    out[d] = goals.map((x) => progressFor(x, d, src, manual));
    d = addDays(d, 1);
  }
  return out;
}

/** One goal's day-by-day history (for the yearly heatmap on the goal screen). */
export async function getGoalHistory(goalId: string, from: DateKey, to: DateKey): Promise<Record<DateKey, GoalProgress>> {
  const goal = await getGoal(goalId);
  if (!goal) return {};
  const start = earliestNeeded([goal], from, to);
  const [src, manual] = await Promise.all([loadSources(start, to, [goal]), loadManual(start, to)]);
  const out: Record<DateKey, GoalProgress> = {};
  let d = from;
  let guard = 0;
  while (d <= to && guard++ < 800) {
    out[d] = progressFor(goal, d, src, manual);
    d = addDays(d, 1);
  }
  return out;
}

export interface GoalStreak {
  current: number;
  best: number;
}

/** Streaks over scheduled days only; an unfinished today does not break the current streak. Daily goals only. */
export function computeGoalStreaks(range: Record<DateKey, GoalProgress[]>, today: DateKey): Record<string, GoalStreak> {
  const dates = Object.keys(range).sort();
  const out: Record<string, GoalStreak> = {};
  const goalIds = new Set<string>();
  for (const d of dates) for (const p of range[d]) if (p.goal.period === 'daily') goalIds.add(p.goal.id);
  for (const id of goalIds) {
    let best = 0;
    let run = 0;
    for (const d of dates) {
      const p = range[d].find((x) => x.goal.id === id);
      if (!p || !p.scheduled) continue;
      if (p.done) {
        run++;
        best = Math.max(best, run);
      } else if (d !== today) {
        run = 0;
      }
    }
    out[id] = { current: run, best };
  }
  return out;
}

/** Share of scheduled days completed (0…1) in a range — the goal's consistency score. */
export function consistency(history: Record<DateKey, GoalProgress>, today: DateKey): number {
  let scheduled = 0;
  let done = 0;
  for (const [d, p] of Object.entries(history)) {
    if (!p.scheduled || d > today || (d === today && !p.done)) continue;
    scheduled++;
    if (p.done) done++;
  }
  return scheduled ? done / scheduled : 0;
}
