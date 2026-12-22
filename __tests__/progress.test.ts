import { BADGES, EMPTY_STATS, evaluateBadges, newlyUnlocked } from '@/core/achievements';
import { bestStreak, currentStreak, dateRange } from '@/core/streaks';
import en from '@/i18n/en';

describe('streaks', () => {
  const days = new Set(['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-19', '2026-12-20']);

  it('counts the current streak ending today or yesterday', () => {
    expect(currentStreak(days, '2026-12-20')).toBe(2);
    expect(currentStreak(days, '2026-12-21')).toBe(2); // today not done yet: streak survives
    expect(currentStreak(days, '2026-12-22')).toBe(0);
  });

  it('finds the best run', () => {
    expect(bestStreak(days)).toBe(3);
    expect(bestStreak([])).toBe(0);
    expect(bestStreak(['2025-12-31', '2026-01-01', '2026-01-02'])).toBe(3);
  });

  it('builds inclusive ranges', () => {
    expect(dateRange('2026-02-27', '2026-03-02')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
    expect(dateRange('2026-03-02', '2026-03-01')).toEqual([]);
  });
});

describe('achievements', () => {
  it('has unique ids, each with a translated title and description', () => {
    const ids = BADGES.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    const badges = en.badges as unknown as Record<string, { title?: string; desc?: string }>;
    for (const id of ids) {
      expect(badges[id]?.title).toBeTruthy();
      expect(badges[id]?.desc).toBeTruthy();
    }
  });

  it('unlocks badges from stats and reports only new ones', () => {
    const states = evaluateBadges({ ...EMPTY_STATS, prayersLogged: 3, bestPrayerStreak: 8, dhikrTotal: 999 });
    const unlocked = states.filter((s) => s.unlocked).map((s) => s.id);
    expect(unlocked).toEqual(expect.arrayContaining(['first-prayer', 'salah-7']));
    expect(unlocked).not.toContain('salah-30');
    expect(states.find((s) => s.id === 'dhikr-1000')?.progress).toBeCloseTo(0.999, 3);
    expect(newlyUnlocked(new Set(['first-prayer']), states).map((s) => s.id)).toEqual(['salah-7']);
  });

  it('locks everything for a fresh install', () => {
    expect(evaluateBadges(EMPTY_STATS).some((s) => s.unlocked)).toBe(false);
  });
});
