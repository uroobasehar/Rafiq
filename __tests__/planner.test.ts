import {
  endDateForPace,
  expectedByNow,
  formatReminder,
  khatmPlanStatus,
  parseReminder,
  periodRange,
  resolveReminder,
  slotFor,
  surahPlanToday,
  duhaTime,
  ishraqTime,
} from '@/core/planner';
import { computePrayerDay, DEFAULT_PRAYER_SETTINGS } from '@/core/prayer';

const KARACHI = { latitude: 24.8607, longitude: 67.0011 };
const settings = { ...DEFAULT_PRAYER_SETTINGS, method: 'karachi' as const, madhab: 'hanafi' as const };

describe('reminder specs', () => {
  it('parses clock times and prayer-relative times', () => {
    expect(parseReminder('07:30')).toEqual({ anchor: 'time', time: '07:30', offset: 0 });
    expect(parseReminder('@fajr+20')).toEqual({ anchor: 'fajr', offset: 20 });
    expect(parseReminder('@isha-15')).toEqual({ anchor: 'isha', offset: -15 });
    expect(parseReminder('@lastThird')).toEqual({ anchor: 'lastThird', offset: 0 });
    expect(parseReminder('@nonsense+5')).toBeNull();
    expect(parseReminder('25:00')).toBeNull();
    expect(parseReminder(null)).toBeNull();
  });

  it('round-trips through formatReminder', () => {
    for (const raw of ['06:05', '@sunrise+20', '@duha', '@maghrib-10', '@lastThird']) {
      expect(formatReminder(parseReminder(raw))).toBe(raw);
    }
  });

  it('resolves relative to the day’s prayer times', () => {
    const day = computePrayerDay('2026-12-22', KARACHI, settings);
    const r = resolveReminder({ anchor: 'fajr', offset: 20 }, '2026-12-22', 'Asia/Karachi', day);
    expect(r!.getTime() - day.fajr.getTime()).toBe(20 * 60000);
    const lt = resolveReminder({ anchor: 'lastThird', offset: 0 }, '2026-12-22', 'Asia/Karachi', day);
    expect(lt!.getTime()).toBe(day.lastThird.getTime());
    const clock = resolveReminder({ anchor: 'time', time: '21:00', offset: 0 }, '2026-12-22', 'Asia/Karachi', null);
    expect(clock!.toISOString()).toBe('2026-12-22T16:00:00.000Z');
    expect(resolveReminder({ anchor: 'asr', offset: 0 }, '2026-12-22', 'Asia/Karachi', null)).toBeNull();
  });

  it('places Ishraq ~20 min after sunrise and Chasht between sunrise and Dhuhr', () => {
    const day = computePrayerDay('2026-12-22', KARACHI, settings);
    expect(ishraqTime(day).getTime() - day.sunrise.getTime()).toBe(20 * 60000);
    const d = duhaTime(day).getTime();
    expect(d).toBeGreaterThan(day.sunrise.getTime() + 60 * 60000);
    expect(d).toBeLessThan(day.dhuhr.getTime() - 60 * 60000);
  });

  it('assigns goals to a part of the day', () => {
    expect(slotFor(parseReminder('@fajr+20'))).toBe('morning');
    expect(slotFor(parseReminder('@asr+15'))).toBe('day');
    expect(slotFor(parseReminder('@asr+90'))).toBe('evening');
    expect(slotFor(parseReminder('@isha'))).toBe('night');
    expect(slotFor(parseReminder('22:30'))).toBe('night');
    expect(slotFor(parseReminder('09:00'))).toBe('morning');
    expect(slotFor(null)).toBe('anytime');
    expect(slotFor(parseReminder('09:00'), 'night')).toBe('night');
  });
});

describe('goal periods', () => {
  it('uses Monday-to-Sunday weeks', () => {
    // 22 Dec 2026 is a Tuesday.
    expect(periodRange('weekly', '2026-12-22')).toEqual({ from: '2026-12-21', to: '2026-12-27', days: 7 });
    expect(periodRange('weekly', '2026-12-27')).toEqual({ from: '2026-12-21', to: '2026-12-27', days: 7 });
  });

  it('knows month and year lengths, including leap years', () => {
    expect(periodRange('monthly', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29', days: 29 });
    expect(periodRange('monthly', '2026-12-22')).toEqual({ from: '2026-12-01', to: '2026-12-31', days: 31 });
    expect(periodRange('yearly', '2028-06-01').days).toBe(366);
    expect(periodRange('daily', '2026-12-22')).toEqual({ from: '2026-12-22', to: '2026-12-22', days: 1 });
  });

  it('computes an even pace through the period', () => {
    expect(expectedByNow('monthly', 3, '2026-12-01')).toBe(1);
    expect(expectedByNow('monthly', 3, '2026-12-31')).toBe(3);
    expect(expectedByNow('weekly', 7, '2026-12-23')).toBe(3);
  });
});

describe('finish-the-Quran plan', () => {
  const plan = { start: '2026-12-01', end: '2026-12-30', startPage: 0, totalPages: 604 };

  it('splits the Quran evenly over the days', () => {
    const s = khatmPlanStatus(plan, '2026-12-01', 0, 0);
    expect(s.basePerDay).toBe(21); // 604 / 30 → 20.13 → 21
    expect(s.todayTarget).toBe(21);
    expect([s.todayFrom, s.todayTo]).toEqual([1, 21]);
    expect(s.daysLeft).toBe(30);
    expect(s.done).toBe(false);
  });

  it('raises the daily target when the reader falls behind, and marks the day done when it is met', () => {
    // Day 11 with only 100 pages read: 504 left over 20 days → 26 a day.
    const s = khatmPlanStatus(plan, '2026-12-11', 100, 0);
    expect(s.todayTarget).toBe(26);
    expect(s.pace).toBe('behind');
    const later = khatmPlanStatus(plan, '2026-12-11', 100, 26);
    expect(later.done).toBe(true);
    expect(later.position).toBe(126);
  });

  it('reports ahead and finished states', () => {
    expect(khatmPlanStatus(plan, '2026-12-05', 200, 0).pace).toBe('ahead');
    const fin = khatmPlanStatus(plan, '2026-12-20', 600, 10);
    expect(fin.finished).toBe(true);
    expect(fin.remaining).toBe(0);
    expect(fin.todayTarget).toBe(1); // 4 pages left over 11 days
  });

  it('respects pages already read when the plan began, and works with the 16-line Mushaf', () => {
    const s = khatmPlanStatus({ start: '2026-12-01', end: '2026-12-10', startPage: 248, totalPages: 548 }, '2026-12-01', 0, 0);
    expect(s.todayTarget).toBe(30);
    expect([s.todayFrom, s.todayTo]).toEqual([249, 278]);
  });

  it('finds an end date for a chosen pace', () => {
    expect(endDateForPace('2026-12-22', 604, 20)).toBe('2027-01-21');
  });
});

describe('surah every N days', () => {
  const baqarah = Array.from({ length: 48 }, (_, i) => i + 2); // pages 2–49 of the 15-line Mushaf

  it('splits the surah into daily portions that cover it exactly', () => {
    const days = [1, 2, 3, 4, 5, 6, 7].map((d) => surahPlanToday(baqarah, 7, '2026-12-01', `2026-12-0${d}`));
    expect(days.map((d) => d.cycleDay)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(days.flatMap((d) => d.pages)).toEqual(baqarah);
    expect(days[0].perDay).toBe(7);
  });

  it('repeats the cycle', () => {
    const d8 = surahPlanToday(baqarah, 7, '2026-12-01', '2026-12-08');
    expect(d8.cycle).toBe(2);
    expect(d8.cycleDay).toBe(1);
    expect(d8.pages[0]).toBe(2);
    expect(surahPlanToday(baqarah, 1, '2026-12-01', '2026-12-05').pages).toHaveLength(48);
  });

  it('handles surahs shorter than the number of days', () => {
    const p = surahPlanToday([440, 441], 5, '2026-12-01', '2026-12-03');
    expect(p.pages.length).toBe(1);
  });
});

describe('khatm pace', () => {
  it('is on track on the first morning, before anything is due', () => {
    expect(khatmPlanStatus({ start: '2026-12-22', end: '2027-01-20', startPage: 0, totalPages: 604 }, '2026-12-22', 0, 0).pace).toBe('onTrack');
  });
});
