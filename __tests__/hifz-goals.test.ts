import { countPlanDays, dailyAmount, goalDoneToday, nthPlanDay, surahGoalToday, type GoalVerse, type SurahGoal } from '@/core/hifzGoals';
import { weekdayOfKey } from '@/core/time';

/** Surah al-Mulk: 30 verses (global ids 5242–5271). */
const mulk = (memorised: Record<number, string> = {}, reviewed: Record<number, string> = {}): GoalVerse[] =>
  Array.from({ length: 30 }, (_, i) => ({ id: 5242 + i, ayah: i + 1, memorisedAt: memorised[i + 1] ?? null, lastReview: reviewed[i + 1] ?? null }));

const goal = (x: Partial<SurahGoal> = {}): SurahGoal => ({
  id: 'g1',
  surah: 67,
  perDay: 1,
  start: '2027-02-08',
  end: null,
  days: '1111111',
  revise: true,
  reminder: null,
  label: null,
  createdAt: 0,
  ...x,
});

describe('plan days', () => {
  it('counts the chosen weekdays in a range, both ends included', () => {
    expect(countPlanDays('2027-02-08', '2027-02-14', '1111111')).toBe(7);
    // Monday 8 Feb 2027 → Sunday 14 Feb; weekdays only (Mon–Fri)
    expect(weekdayOfKey('2027-02-08')).toBe(1);
    expect(countPlanDays('2027-02-08', '2027-02-14', '0111110')).toBe(5);
    expect(countPlanDays('2027-02-08', '2027-03-09', '1111111')).toBe(30);
    expect(countPlanDays('2027-02-10', '2027-02-08', '1111111')).toBe(0);
    expect(countPlanDays('2027-02-08', '2027-02-14', '0000000')).toBe(0);
  });

  it('finds the n-th plan day', () => {
    expect(nthPlanDay('2027-02-08', 1, '1111111')).toBe('2027-02-08');
    expect(nthPlanDay('2027-02-08', 30, '1111111')).toBe('2027-03-09');
    // Fridays only: the 2nd Friday from Monday 8 Feb is 19 Feb
    expect(nthPlanDay('2027-02-08', 2, '0000010')).toBe('2027-02-19');
  });
});

describe('a verse of al-Mulk a day through Ramadan', () => {
  // Ramadan 1448: about 8 Feb – 9 Mar 2027 (30 days).
  const ramadan = goal({ start: '2027-02-08', end: '2027-03-09', label: 'ramadan' });

  it('waits for Ramadan, then gives one verse a day', () => {
    const before = surahGoalToday(ramadan, mulk(), '2027-01-20');
    expect(before.status).toBe('upcoming');
    expect(before.startsIn).toBe(19);
    expect(before.finishBy).toBe('2027-03-09');
    expect(goalDoneToday(before)).toBe(true);

    const day1 = surahGoalToday(ramadan, mulk(), '2027-02-08');
    expect(day1.status).toBe('active');
    expect(day1.lesson).toEqual({ firstId: 5242, lastId: 5242, fromAyah: 1, toAyah: 1, count: 1 });
    expect(day1.review).toBeNull();
    expect(day1.finishBy).toBe('2027-03-09');
  });

  it('moves on once a verse is learnt, and asks to revise the earlier ones', () => {
    const d = surahGoalToday(ramadan, mulk({ 1: '2027-02-08', 2: '2027-02-09' }), '2027-02-10');
    expect(d.lesson?.fromAyah).toBe(3);
    expect(d.review).toMatchObject({ fromAyah: 1, toAyah: 2, count: 2 });
    expect(d.reviewDone).toBe(false);
    expect(d.memorised).toBe(2);
    expect(d.behind).toBe(0);
  });

  it('keeps today’s lesson in place after it is learnt, and marks the day done', () => {
    const d = surahGoalToday(ramadan, mulk({ 1: '2027-02-08', 2: '2027-02-09', 3: '2027-02-10' }, { 1: '2027-02-10', 2: '2027-02-10' }), '2027-02-10');
    expect(d.lesson?.fromAyah).toBe(3);
    expect(d.lessonDone).toBe(true);
    expect(d.reviewDone).toBe(true);
    expect(goalDoneToday(d)).toBe(true);
  });

  it('spreads missed days over the days left so it still finishes on the last day', () => {
    // Day 11 with only 4 verses learnt: 26 verses over 20 days → 2 a day.
    const learnt = { 1: '2027-02-08', 2: '2027-02-09', 3: '2027-02-10', 4: '2027-02-11' };
    const d = surahGoalToday(ramadan, mulk(learnt), '2027-02-18');
    expect(d.todayTarget).toBe(2);
    expect(d.lesson).toMatchObject({ fromAyah: 5, toAyah: 6 });
    expect(d.behind).toBe(6);
    expect(d.finishBy! <= '2027-03-09').toBe(true);
    expect(dailyAmount(ramadan, '2027-02-18', 26)).toBe(2);
    expect(dailyAmount(ramadan, '2027-03-20', 5)).toBe(5); // after the end: everything left
  });

  it('finishes', () => {
    const all = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, '2027-02-01']));
    expect(surahGoalToday(ramadan, mulk(all), '2027-02-20').status).toBe('finished');
    const lastDay = { ...all, 30: '2027-03-09' };
    const d = surahGoalToday(ramadan, mulk(lastDay), '2027-03-09');
    expect(d.status).toBe('finished');
    expect(d.lessonDone).toBe(true);
  });
});

describe('a fixed number of verses a day', () => {
  it('rests on days off and estimates the finish from the pace', () => {
    // Three verses a day, weekdays only, from Monday 8 Feb.
    const g = goal({ perDay: 3, days: '0111110' });
    const mon = surahGoalToday(g, mulk(), '2027-02-08');
    expect(mon.lesson).toMatchObject({ fromAyah: 1, toAyah: 3 });
    expect(mon.finishBy).toBe('2027-02-19'); // 30 verses / 3 = 10 weekdays
    const sat = surahGoalToday(g, mulk({ 1: '2027-02-08', 2: '2027-02-08', 3: '2027-02-08' }), '2027-02-13');
    expect(sat.status).toBe('rest');
    expect(sat.lesson).toBeNull();
    expect(sat.review).toMatchObject({ fromAyah: 1, toAyah: 3 });
  });

  it('counts verses memorised before the plan as done', () => {
    const d = surahGoalToday(goal({ perDay: 5, revise: false }), mulk({ 1: '2000-01-01', 2: '2000-01-01' }), '2027-02-08');
    expect(d.lesson).toMatchObject({ fromAyah: 3, toAyah: 7 });
    expect(d.review).toBeNull();
    expect(d.memorised).toBe(2);
  });
});
