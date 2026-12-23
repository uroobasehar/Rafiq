import { averageScore, dayScore, fractionLevel, SCORE_COLORS, scoreLevel } from '@/core/dayScore';
import { naflTimes } from '@/core/planner';
import { computePrayerDay } from '@/core/prayer';
import { DEFAULT_PRAYER_SETTINGS } from '@/core/prayer';

describe('day score', () => {
  it('averages the five prayers and the scheduled goals', () => {
    expect(dayScore({ prayers: 5, goalsDone: 4, goalsScheduled: 4 })).toBe(1);
    expect(dayScore({ prayers: 5, goalsDone: 0, goalsScheduled: 4 })).toBe(0.5);
    expect(dayScore({ prayers: 3, goalsDone: 0, goalsScheduled: 0 })).toBeCloseTo(0.6);
    expect(dayScore({ prayers: 0, goalsDone: 2, goalsScheduled: 4 })).toBeCloseTo(0.25);
  });

  it('gives no score (grey) to a day with nothing logged, e.g. before the app was installed', () => {
    expect(dayScore({ prayers: 0, goalsDone: 0, goalsScheduled: 6 })).toBeNull();
    expect(scoreLevel(null)).toBe(0);
    expect(averageScore([{ prayers: 0, goalsDone: 0, goalsScheduled: 3 }, { prayers: 5, goalsDone: 3, goalsScheduled: 3 }])).toBe(1);
    expect(averageScore([])).toBeNull();
  });

  it('maps scores to red → green', () => {
    expect([0.1, 0.3, 0.6, 0.8, 1].map(scoreLevel)).toEqual([1, 2, 3, 4, 5]);
    expect(fractionLevel(4, 5)).toBe(4);
    expect(fractionLevel(0, 5)).toBe(0);
    expect(fractionLevel(2, 0)).toBe(5);
    expect(Object.keys(SCORE_COLORS)).toHaveLength(5);
  });
});

describe('nafl prayer times', () => {
  const karachi = { latitude: 24.8607, longitude: 67.0011, timeZone: 'Asia/Karachi', city: 'Karachi', country: 'PK' };
  const day = computePrayerDay('2026-12-23', karachi, { ...DEFAULT_PRAYER_SETTINGS, method: 'karachi', madhab: 'hanafi' });
  const next = computePrayerDay('2026-12-24', karachi, { ...DEFAULT_PRAYER_SETTINGS, method: 'karachi', madhab: 'hanafi' });
  const n = naflTimes(day, next.fajr);

  it('orders the windows through the day', () => {
    expect(n.ishraq.start.getTime() - day.sunrise.getTime()).toBe(20 * 60000);
    expect(n.chasht.start > n.ishraq.start).toBe(true);
    expect(n.chasht.end! < day.dhuhr).toBe(true);
    expect(n.ishraq.end).toBeUndefined();
    expect(n.awwabin.start > day.maghrib && n.awwabin.start < day.isha).toBe(true);
    expect(n.awwabin.end).toEqual(day.isha);
    expect(n.tahajjud.start).toEqual(day.lastThird);
    expect(n.tahajjud.end).toEqual(next.fajr);
    expect(n.tahajjud.start < n.tahajjud.end!).toBe(true);
  });
});
