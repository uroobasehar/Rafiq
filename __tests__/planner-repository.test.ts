/**
 * End-to-end tests of the habit planner over a real SQLite database: default routines, automatic
 * tracking from prayers, Quran reading, adhkar and fasts, manual entries, surah plans and the khatm plan.
 */
import { computePrayerDay, DEFAULT_PRAYER_SETTINGS } from '@/core/prayer';
import { addDays } from '@/core/time';
import { markAdhkarComplete, setFast } from '@/data/repositories/activityRepository';
import {
  addManualProgress,
  DEFAULT_GOALS,
  ensureDefaultGoals,
  getDayProgress,
  getGoal,
  getGoalHistory,
  consistency,
  listGoals,
  saveGoal,
  setGoalActive,
  type GoalProgress,
} from '@/data/repositories/plannerRepository';
import { setPrayerStatus } from '@/data/repositories/prayerRepository';
import { getKhatmProgress, getSurahPages, markPageRead, markSurahRead } from '@/data/repositories/quranRepository';
import { goalReminders } from '@/services/notifications';
import { DEFAULT_NOTIFICATIONS, useSettings } from '@/stores/settingsStore';

jest.mock('expo-sqlite', () => require('./helpers/expoSqliteNode'));
jest.mock('../assets/db/quran.db', () => 1);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));
jest.mock('expo-notifications', () => ({}));
jest.mock('expo-sqlite/kv-store', () => {
  const mem = new Map<string, string>();
  const store = {
    getItemSync: (k: string) => mem.get(k) ?? null,
    setItemSync: (k: string, v: string) => void mem.set(k, v),
    removeItemSync: (k: string) => void mem.delete(k),
    getItem: async (k: string) => mem.get(k) ?? null,
    setItem: async (k: string, v: string) => void mem.set(k, v),
    removeItem: async (k: string) => void mem.delete(k),
  };
  return { __esModule: true, default: store, Storage: store };
});

const TODAY = '2026-12-22'; // a Tuesday
const byId = (list: GoalProgress[], id: string) => list.find((p) => p.goal.id === id)!;

beforeAll(async () => {
  await ensureDefaultGoals();
});

describe('default routine', () => {
  it('installs every built-in habit once, with the core ones switched on', async () => {
    await ensureDefaultGoals(); // idempotent
    const all = await listGoals(true);
    expect(all.filter((g) => g.builtin).map((g) => g.id).sort()).toEqual(DEFAULT_GOALS.map((g) => g.id).sort());
    const active = (await listGoals()).map((g) => g.id);
    expect(active).toEqual(expect.arrayContaining(['g-salah', 'g-adhkar-m', 'g-adhkar-e', 'g-yasin', 'g-mulk', 'g-quran']));
    expect(active).not.toContain('g-tahajjud');
    expect(active).not.toContain('g-baqarah');
  });

  it('can switch habits on and off', async () => {
    for (const id of ['g-tahajjud', 'g-ishraq', 'g-duha', 'g-waqiah', 'g-baqarah', 'g-whitedays']) await setGoalActive(id, true);
    const active = (await listGoals()).map((g) => g.id);
    expect(active).toEqual(expect.arrayContaining(['g-tahajjud', 'g-ishraq', 'g-duha', 'g-waqiah', 'g-baqarah', 'g-whitedays']));
  });
});

describe('automatic tracking', () => {
  it('counts prayers, adhkar and surahs read in the app', async () => {
    for (const p of ['fajr', 'dhuhr', 'asr'] as const) await setPrayerStatus(TODAY, p, 'ontime');
    await setPrayerStatus(TODAY, 'maghrib', 'missed');
    await markAdhkarComplete(TODAY, 'morning');
    await markSurahRead(36, TODAY);

    const day = await getDayProgress(TODAY);
    expect(byId(day, 'g-salah')).toMatchObject({ value: 3, target: 5, done: false });
    expect(byId(day, 'g-adhkar-m').done).toBe(true);
    expect(byId(day, 'g-adhkar-e').done).toBe(false);
    expect(byId(day, 'g-yasin').done).toBe(true);
    expect(byId(day, 'g-mulk').done).toBe(false);
    expect(byId(day, 'g-yasin').slot).toBe('morning');
    expect(byId(day, 'g-mulk').slot).toBe('night');
  });

  it('lets nafl prayers be ticked by hand, and un-ticked', async () => {
    await addManualProgress('g-tahajjud', TODAY, 1);
    expect(byId(await getDayProgress(TODAY), 'g-tahajjud').done).toBe(true);
    await addManualProgress('g-tahajjud', TODAY, -1);
    expect(byId(await getDayProgress(TODAY), 'g-tahajjud').done).toBe(false);
  });

  it('only schedules weekday habits on their days', async () => {
    await setGoalActive('g-kahf', true);
    const day = await getDayProgress(TODAY);
    expect(byId(day, 'g-kahf').scheduled).toBe(false); // Friday only
    const friday = await getDayProgress('2026-12-25');
    expect(byId(friday, 'g-kahf').scheduled).toBe(true);
  });
});

describe('monthly goals', () => {
  it('adds up the white-day fasts across the month', async () => {
    await setFast('2026-12-13', 'voluntary', 'fasted');
    await setFast('2026-12-14', 'voluntary', 'fasted');
    let p = byId(await getDayProgress(TODAY), 'g-whitedays');
    expect(p).toMatchObject({ value: 2, target: 3, done: false });
    await setFast('2026-12-15', 'voluntary', 'fasted');
    p = byId(await getDayProgress(TODAY), 'g-whitedays');
    expect(p.done).toBe(true);
    // A new month starts again from zero.
    expect(byId(await getDayProgress('2027-01-02'), 'g-whitedays').value).toBe(0);
  });
});

describe('Surah al-Baqarah plan', () => {
  it('works out today’s pages and ticks itself when they are read', async () => {
    const goal = (await getGoal('g-baqarah'))!;
    await saveGoal({ ...goal, meta: { ...goal.meta, days: 3, start: TODAY } });
    const pages = await getSurahPages(2, 15);
    expect(pages[0]).toBe(2);
    expect(pages).toHaveLength(48);

    let p = byId(await getDayProgress(TODAY), 'g-baqarah');
    expect(p.target).toBe(16);
    expect(p.surahPlan!.pages).toEqual(pages.slice(0, 16));
    for (const page of p.surahPlan!.pages.slice(0, 10)) await markPageRead(page, TODAY, 15);
    p = byId(await getDayProgress(TODAY), 'g-baqarah');
    expect(p).toMatchObject({ value: 10, done: false });
    for (const page of p.surahPlan!.pages.slice(10)) await markPageRead(page, TODAY, 15);
    p = byId(await getDayProgress(TODAY), 'g-baqarah');
    expect(p.done).toBe(true);

    // Day two picks up where day one ends.
    const tomorrow = byId(await getDayProgress(addDays(TODAY, 1)), 'g-baqarah');
    expect(tomorrow.surahPlan!.pages[0]).toBe(pages[16]);
  });

  it('follows the 16-line Mushaf when that layout is chosen', async () => {
    useSettings.setState({ mushafLayout: 16 });
    try {
      const p = byId(await getDayProgress(TODAY), 'g-baqarah');
      expect(p.target).toBe(14); // 43 pages over 3 days: 14 + 14 + 15
      expect(p.done).toBe(false);
    } finally {
      useSettings.setState({ mushafLayout: 15 });
    }
  });

  it('counts the daily Quran-pages goal from the same reading', async () => {
    expect(byId(await getDayProgress(TODAY), 'g-quran')).toMatchObject({ value: 16, done: true });
  });
});

describe('finish-the-Quran plan', () => {
  it('sets a daily target, counts app reading and physical-Mushaf entries, and adjusts when behind', async () => {
    const start = '2026-12-20';
    await saveGoal({
      id: 'g-khatm',
      kind: 'khatm',
      title: 'Quran khatm plan',
      target: 1,
      unit: 'pages',
      icon: 'book-check',
      color: 'gold',
      days: '1111111',
      reminder: '@isha+30',
      sort: 0,
      active: true,
      builtin: 'khatm',
      period: 'daily',
      meta: { start, end: addDays(start, 29), startPage: 0, layout: 15 },
    });
    // Day one: 20 pages from a printed Mushaf. Day two: nothing.
    await addManualProgress('g-khatm', start, 20);
    const p = byId(await getDayProgress(TODAY), 'g-khatm');
    expect(p.khatm!.basePerDay).toBe(21);
    // 584 pages left over 28 days → 21 a day; today's 16 app pages count towards it.
    expect(p.target).toBe(21);
    expect(p.value).toBe(16);
    expect(p.done).toBe(false);
    expect(p.khatm!.position).toBe(36);
    await addManualProgress('g-khatm', TODAY, 5);
    expect(byId(await getDayProgress(TODAY), 'g-khatm').done).toBe(true);
  });
});

describe('history', () => {
  it('reports consistency over the last 30 days', async () => {
    const h = await getGoalHistory('g-yasin', addDays(TODAY, -29), TODAY);
    expect(Object.keys(h)).toHaveLength(30);
    expect(consistency(h, TODAY)).toBeCloseTo(1 / 30, 5);
  });

  it('tracks mushaf completion separately for each layout', async () => {
    const k15 = await getKhatmProgress(15);
    const k16 = await getKhatmProgress(16);
    expect(k15.pagesRead).toBe(16);
    expect(k16.pagesRead).toBe(0);
    expect(k16.layoutPages).toBe(548);
  });
});

describe('habit reminders', () => {
  const karachi = { mode: 'manual' as const, latitude: 24.8607, longitude: 67.0011, city: 'Karachi', country: 'Pakistan', iso2: 'PK', timeZone: 'Asia/Karachi', updatedAt: 0 };

  it('schedules Ishraq and Chasht from the day’s sunrise, skips habits done today and those reminded from settings', async () => {
    const prayer = { ...DEFAULT_PRAYER_SETTINGS, method: 'karachi' as const, madhab: 'hanafi' as const };
    const s = { location: karachi, prayer, notifications: { ...DEFAULT_NOTIFICATIONS, goalReminders: true }, language: 'en' as const };

    await saveGoal({ ...(await getGoal('g-yasin'))!, reminder: '@fajr+15' }); // already read today
    await saveGoal({ ...(await getGoal('g-mulk'))!, reminder: '@isha+60' });
    const now = new Date('2026-12-22T00:30:00Z'); // 05:30 in Karachi, before sunrise
    const planned = await goalReminders(s as never, now, 2);
    const ids = planned.map((p) => p.id);

    const day = computePrayerDay(TODAY, karachi, prayer);
    const ishraq = planned.find((p) => p.id === `goal-g-ishraq-${TODAY}`)!;
    expect(ishraq.date.getTime()).toBe(day.sunrise.getTime() + 20 * 60000);
    expect(ishraq.data).toMatchObject({ type: 'goal', goalId: 'g-ishraq', kind: 'nafl' });
    expect(ids).toContain(`goal-g-duha-${TODAY}`);
    expect(ids).toContain(`goal-g-mulk-${TODAY}`);
    expect(ids).not.toContain(`goal-g-yasin-${TODAY}`); // done
    expect(ids).toContain(`goal-g-yasin-${addDays(TODAY, 1)}`);
    expect(ids.some((id) => id.startsWith('goal-g-tahajjud'))).toBe(false); // has its own setting
    expect(planned.find((p) => p.id === `goal-g-mulk-${TODAY}`)!.body).toBe('Tap to open the Quran and continue.');
  });
});
