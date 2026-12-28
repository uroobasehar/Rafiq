/** Rafeeq 1.6.3: qaza prayers, letters said from the wrong place, and the Ayah card's height and daily change. */
import { lockCardHeight, lockTurn } from '@/core/lockCard';
import { addMissedDays, DEFAULT_QAZA, daysToFinish, doneOn, offerOne, periodDays, prayersFor, qazaOwed, totalDone, totalOwed, undoOne } from '@/core/qaza';
import { alignRecitation, letterSlips, normalizeArabic, type ExpectedWord } from '@/core/recitation';

describe('qaza prayers', () => {
  it('owes the log’s missed prayers plus earlier ones, less those made up', () => {
    let q = addMissedDays({ ...DEFAULT_QAZA, witr: true }, periodDays(1, 'year'));
    const owed = qazaOwed({ fajr: 3, isha: 1 }, q);
    expect(owed.fajr).toBe(357);
    expect(owed.dhuhr).toBe(354);
    expect(owed.witr).toBe(355); // witr follows Isha in the log
    q = offerOne(q, 'fajr', '2026-12-28');
    q = offerOne(q, 'fajr', '2026-12-28');
    expect(qazaOwed({ fajr: 3, isha: 1 }, q).fajr).toBe(355);
    expect(doneOn(q, '2026-12-28')).toBe(2);
    expect(totalDone(q)).toBe(2);
    q = undoOne(q, 'fajr');
    expect(qazaOwed({ fajr: 3, isha: 1 }, q).fajr).toBe(356);
    expect(q.history).toHaveLength(1);
  });

  it('leaves witr out when it is not counted, and never goes below zero', () => {
    const q = { ...DEFAULT_QAZA, witr: false, extra: { witr: 9 }, done: { asr: 4 } };
    expect(prayersFor(q)).not.toContain('witr');
    const owed = qazaOwed({ isha: 2 }, q);
    expect(owed.witr).toBe(0);
    expect(owed.asr).toBe(0);
    expect(totalOwed(owed, q)).toBe(2);
  });

  it('works out periods and the finish', () => {
    expect(periodDays(2, 'year')).toBe(708);
    expect(periodDays(3, 'month')).toBe(90);
    expect(periodDays(-1, 'day')).toBe(0);
    expect(daysToFinish(10, 4)).toBe(3);
    expect(daysToFinish(0, 4)).toBe(0);
  });
});

describe('letters said from the wrong place', () => {
  const word = (text: string, forms: string[][]): ExpectedWord => ({ wordId: 1, ayahId: 1, surah: 1, ayah: 6, index: 0, text, forms });
  const sirat = word('ٱلصِّرَٰطَ', [[normalizeArabic('الصراط')]]);

  it('finds a heavy letter said light', () => {
    expect(letterSlips(sirat, 'السراط')).toEqual([{ want: 'ص', got: 'س', kind: 'heavy' }]);
    expect(letterSlips(sirat, 'الصراط')).toEqual([]);
    // A long vowel written or not is spelling, not a slip.
    expect(letterSlips(sirat, 'الصرط')).toEqual([]);
  });

  it('finds ع dropped to a plain alif, and a light letter made heavy', () => {
    const alamin = word('ٱلۡعَٰلَمِينَ', [[normalizeArabic('العالمين')]]);
    expect(letterSlips(alamin, 'الالمين').map((x) => x.kind)).toEqual(['ain']);
    const sabil = word('سَبِيلِ', [[normalizeArabic('سبيل')]]);
    expect(letterSlips(sabil, 'صبيل')).toEqual([{ want: 'س', got: 'ص', kind: 'light' }]);
  });

  it('does not call a different word a letter slip', () => {
    expect(letterSlips(sirat, 'الطريق')).toEqual([]);
  });

  it('accepts a spelling the verse allows (يبسط for يبصط)', () => {
    const yabsut = word('وَيَبۡصُۜطُ', [[normalizeArabic('ويبسط')], [normalizeArabic('ويبصط')]]);
    expect(letterSlips(yabsut, 'ويبسط')).toEqual([]);
  });

  it('keeps what was heard for every word reached', () => {
    const r = alignRecitation([sirat, word('ٱلۡمُسۡتَقِيمَ', [[normalizeArabic('المستقيم')]])], ['السراط', 'المستقيم']);
    expect(r.said).toEqual(['السراط', 'المستقيم']);
  });
});

describe('Ayah card height and daily change', () => {
  it('is the chosen height, never taller than the widget', () => {
    expect(lockCardHeight(0, 180)).toBe(180);
    expect(lockCardHeight(130, 180)).toBe(130);
    expect(lockCardHeight(250, 180)).toBe(180);
  });

  it('changes the verse every hour, or once a day', () => {
    expect(lockTurn(493205, 'hour')).toBe(493205);
    expect(lockTurn(493205, 'day')).toBe(Math.floor(493205 / 24));
    expect(lockTurn(24 * 100 + 23, 'day')).toBe(lockTurn(24 * 100, 'day'));
  });
});
