/** Rafeeq 1.6: fasting days and debts, partly excused period days, and tajweed colours laid over whole words. */
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { excusedPrayers } from '@/core/cycle';
import { debtLeft, isFastingWhiteDay, isForbiddenFastDay, ramadanLeft, specialFast, upcomingSpecialFasts, type FastDebt } from '@/core/fasting';
import { gregorianKeyToHijri } from '@/core/hijri';
import { splitWords, verseWordIds } from '@/core/mushafLayout';
import { decodeRuns, decodeShapes, tajweedClips } from '@/core/tajweed';

describe('fasting days', () => {
  it('never reminds of a fast on Eid or the days of tashreeq', () => {
    expect(isForbiddenFastDay({ year: 1447, month: 10, day: 1 })).toBe(true);
    for (const day of [10, 11, 12, 13]) expect(isForbiddenFastDay({ year: 1447, month: 12, day })).toBe(true);
    expect(isForbiddenFastDay({ year: 1447, month: 12, day: 9 })).toBe(false);
    expect(isForbiddenFastDay({ year: 1447, month: 10, day: 2 })).toBe(false);
  });

  it('knows the special Sunnah fasts', () => {
    expect(specialFast({ year: 1448, month: 1, day: 9 })).toBe('tasua');
    expect(specialFast({ year: 1448, month: 1, day: 10 })).toBe('ashura');
    expect(specialFast({ year: 1447, month: 12, day: 9 })).toBe('arafah');
    expect(specialFast({ year: 1447, month: 12, day: 1 })).toBe('dhulhijjah');
    expect(specialFast({ year: 1447, month: 10, day: 2 })).toBe('shawwal');
    expect(specialFast({ year: 1447, month: 9, day: 10 })).toBeNull();
  });

  it('skips 13 Dhul Hijjah among the white days', () => {
    expect(isFastingWhiteDay({ year: 1447, month: 5, day: 13 })).toBe(true);
    expect(isFastingWhiteDay({ year: 1447, month: 12, day: 13 })).toBe(false);
    expect(isFastingWhiteDay({ year: 1447, month: 12, day: 14 })).toBe(true);
  });

  it('lists the coming special fasts in order, each on its Hijri day', () => {
    const list = upcomingSpecialFasts('2026-12-27', 0, 400, 5);
    expect(list.length).toBe(5);
    for (let i = 1; i < list.length; i++) expect(list[i].date > list[i - 1].date).toBe(true);
    for (const u of list) expect(specialFast(gregorianKeyToHijri(u.date))).toBe(u.kind);
  });

  it('counts what is owed', () => {
    const vow: FastDebt = { id: 'a', kind: 'nadhr', title: 'PhD', total: 2, done: [], waiting: true, createdAt: 0 };
    expect(debtLeft(vow)).toBe(0);
    expect(debtLeft({ ...vow, waiting: false })).toBe(2);
    expect(debtLeft({ ...vow, waiting: false, done: ['2026-12-27', '2026-12-28', '2026-12-29'] })).toBe(0);
    expect(ramadanLeft(6, 4, 3)).toBe(7);
    expect(ramadanLeft(2, 0, 5)).toBe(0);
  });
});

describe('partly excused period days', () => {
  it('excuses only from the start prayer on the first day', () => {
    const days = excusedPrayers({ start: '2026-12-20', end: null, from: 'asr' }, '2026-12-22');
    expect(days[0]).toEqual({ date: '2026-12-20', prayers: ['asr', 'maghrib', 'isha'] });
    expect(days[1].prayers).toHaveLength(5);
    expect(days.map((d) => d.date)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
  });

  it('keeps the prayers from the resume prayer on the last day', () => {
    const days = excusedPrayers({ start: '2026-12-20', end: '2026-12-26', resume: 'dhuhr' }, '2026-12-27');
    expect(days[days.length - 1]).toEqual({ date: '2026-12-26', prayers: ['fajr'] });
    // resume = null: the whole last day stays excused
    const all = excusedPrayers({ start: '2026-12-20', end: '2026-12-26', resume: null }, '2026-12-27');
    expect(all[all.length - 1].prayers).toHaveLength(5);
  });

  it('handles a one-day period with both ends', () => {
    expect(excusedPrayers({ start: '2026-12-20', end: '2026-12-20', from: 'dhuhr', resume: 'isha' }, '2026-12-27')).toEqual([
      { date: '2026-12-20', prayers: ['dhuhr', 'asr', 'maghrib'] },
    ]);
  });
});

describe('tajweed colours over whole words', () => {
  const db = new DatabaseSync(path.join(__dirname, '..', 'assets', 'db', 'quran.db'), { readOnly: true });
  const verses = db.prepare('SELECT id, surah, ayah, text, wid, wcount, wmap FROM ayahs ORDER BY id').all() as unknown as {
    id: number;
    surah: number;
    ayah: number;
    text: string;
    wid: number;
    wcount: number;
    wmap: string;
  }[];

  it('decodes word positions', () => {
    const m = decodeShapes('15.12:1.1.799.891,2.3.599.799|28.10:7.1.214.358');
    expect(m.get('15.12')).toEqual([
      { c: 1, n: 1, l: 799, r: 891 },
      { c: 2, n: 3, l: 599, r: 799 },
    ]);
    expect(m.get('28.10')).toHaveLength(1);
  });

  for (const [scheme, font] of [
    [0, 0],
    [1, 0],
    [2, 1],
  ]) {
    it(`every coloured word has its positions (scheme ${scheme}, font ${font})`, () => {
      const runsBy = new Map((db.prepare('SELECT ayah_id, runs FROM tajweed WHERE scheme = ?').all(scheme) as { ayah_id: number; runs: string }[]).map((r) => [r.ayah_id, decodeRuns(r.runs)]));
      const shapesBy = new Map((db.prepare('SELECT ayah_id, data FROM tajweed_shapes WHERE font = ?').all(font) as { ayah_id: number; data: string }[]).map((r) => [r.ayah_id, decodeShapes(r.data)]));
      let words = 0;
      for (const v of verses) {
        const runs = runsBy.get(v.id) ?? [];
        const tokens = [...splitWords(v.text), ...[...verseWordIds(v).values()].filter((w): w is string => !!w)];
        let cursor = 0;
        for (const w of splitWords(v.text)) {
          const at = v.text.indexOf(w, cursor);
          cursor = at + w.length;
          const clips = tajweedClips(w, at, runs, shapesBy.get(v.id));
          expect(clips).not.toBeNull();
          for (const c of clips ?? []) {
            expect(c.l).toBeGreaterThanOrEqual(0);
            expect(c.r).toBeLessThanOrEqual(1000);
            expect(c.r).toBeGreaterThan(c.l);
          }
          if (clips?.length) words++;
        }
        expect(tokens.length).toBeGreaterThan(0);
      }
      expect(words).toBeGreaterThan(10000);
    });
  }
});
