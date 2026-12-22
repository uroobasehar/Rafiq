/** The hifz plan over a real database: lessons follow the plan, a passed sabaq is memorised, revisions rotate. */
import { DEFAULT_HIFZ_PLAN, type HifzPlan } from '@/core/hifz';
import { addDays } from '@/core/time';
import { BEFORE_APP, getHifzStats, getHifzToday, getMemorisedSet, getVerseIndex, getWeakWords, markMemorised, saveSession } from '@/data/repositories/hifzRepository';

jest.mock('expo-sqlite', () => require('./helpers/expoSqliteNode'));
jest.mock('../assets/db/quran.db', () => 1);

const TODAY = '2026-12-22';
const plan: HifzPlan = { ...DEFAULT_HIFZ_PLAN, enabled: true, order: 'reverse', startSurah: 114, sabaqUnit: 'ayahs', sabaqAmount: 3, sabqiWindow: 2, sabqiPerDay: 2, manzilPerDay: 3 };
const ids = async (surah: number, from: number, to: number) => (await getVerseIndex()).bySurah.get(surah)!.filter((v) => v.ayah >= from && v.ayah <= to).map((v) => v.id);

describe('hifz plan', () => {
  it('starts at an-Nas with three verses', async () => {
    const d = await getHifzToday(plan, 15, TODAY);
    expect(d.sabaq).toMatchObject({ surah: 114, fromAyah: 1, toAyah: 3, done: false });
    expect(d.sabqi).toEqual([]);
    expect(d.manzil).toEqual([]);
  });

  it('a passed sabaq is memorised and the lesson stays done for the day', async () => {
    const d = await getHifzToday(plan, 15, TODAY);
    await saveSession({ date: TODAY, kind: 'sabaq', firstAyah: d.sabaq!.firstAyah, lastAyah: d.sabaq!.lastAyah, words: d.sabaq!.words, correct: d.sabaq!.words, wrong: 0, skipped: 0, extra: 0, hints: 0, duration: 60, mode: 'voice', passed: true, mistakes: [] });
    expect((await getMemorisedSet()).size).toBe(3);
    const again = await getHifzToday(plan, 15, TODAY);
    expect(again.sabaq).toMatchObject({ surah: 114, fromAyah: 1, toAyah: 3, done: true });
    // Tomorrow's lesson continues.
    const tomorrow = await getHifzToday(plan, 15, addDays(TODAY, 1));
    expect(tomorrow.sabaq).toMatchObject({ surah: 114, fromAyah: 4, toAyah: 6 });
  });

  it('a failed sabaq is not memorised', async () => {
    const t2 = addDays(TODAY, 1);
    const d = await getHifzToday(plan, 15, t2);
    await saveSession({ date: t2, kind: 'sabaq', firstAyah: d.sabaq!.firstAyah, lastAyah: d.sabaq!.lastAyah, words: 20, correct: 10, wrong: 8, skipped: 2, extra: 0, hints: 0, duration: 60, mode: 'voice', passed: false, mistakes: [{ wordId: 99999, ayahId: d.sabaq!.firstAyah, type: 'wrong', heard: 'x' }] });
    expect((await getMemorisedSet()).size).toBe(3);
    expect((await getWeakWords())[0]).toMatchObject({ wordId: 99999, count: 1 });
  });

  it('builds sabqi from recent pages and manzil from older ones', async () => {
    // Already known before using the app: Juz ʿAmma from an-Naba to al-Ikhlas.
    const juz30: number[] = [];
    for (let s = 78; s <= 112; s++) juz30.push(...(await ids(s, 1, 999)));
    await markMemorised(juz30, BEFORE_APP);
    // Memorised recently in the app: al-Mulk 1–10 two days ago.
    await markMemorised(await ids(67, 1, 10), addDays(TODAY, -2));
    const d = await getHifzToday(plan, 15, addDays(TODAY, 2));
    expect(d.sabqi.length).toBeGreaterThan(0);
    expect(d.sabqi.map((p) => p.page)).toContain(562); // al-Mulk begins on page 562
    expect(d.manzil).toHaveLength(3);
    // Never-revised older pages come first, as one continuous run.
    const pages = d.manzil.map((p) => p.page);
    expect(pages[1] - pages[0]).toBe(1);
    expect(pages[2] - pages[1]).toBe(1);
  });

  it('a revision marks its pages done today and moves the manzil on next time', async () => {
    const day = addDays(TODAY, 2);
    const d = await getHifzToday(plan, 15, day);
    const first = d.manzil[0];
    const last = d.manzil[d.manzil.length - 1];
    await saveSession({ date: day, kind: 'manzil', firstAyah: first.firstAyah, lastAyah: last.lastAyah, words: 300, correct: 300, wrong: 0, skipped: 0, extra: 0, hints: 0, duration: 600, mode: 'self', passed: true, mistakes: [] });
    const after = await getHifzToday(plan, 15, day);
    expect(after.manzil.every((p) => p.done)).toBe(true);
    const next = await getHifzToday(plan, 15, addDays(day, 1));
    expect(next.manzil.map((p) => p.page)).not.toEqual(d.manzil.map((p) => p.page));
  });

  it('reports the journey', async () => {
    const s = await getHifzStats(15, addDays(TODAY, 2));
    expect(s.memorisedAyahs).toBeGreaterThan(500);
    expect(s.juz.find((j) => j.juz === 30)!.share).toBeGreaterThan(0.9);
    expect(s.juz.find((j) => j.juz === 1)!.share).toBe(0);
    expect(s.surahs.find((x) => x.surah === 112)).toMatchObject({ memorised: 4, total: 4 });
    expect(s.streak).toBeGreaterThanOrEqual(1);
    expect(s.sessions).toBe(3);
  });
});
