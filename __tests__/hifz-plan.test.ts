import { nextStrength, nextUnmemorised, rotation, sabaqRange, sabqiWindow, surahOrder, finishEstimate, type PageState } from '@/core/hifz';
import { guessLayout, guessOffset, mappingFits, pageForPdfIndex, pdfIndexForPage } from '@/core/pdfMushaf';

describe('memorisation order', () => {
  it('goes back from an-Nas, or forward from the starting surah, and wraps round', () => {
    expect(surahOrder('reverse', 114).slice(0, 4)).toEqual([114, 113, 112, 111]);
    expect(surahOrder('forward', 1).slice(0, 3)).toEqual([1, 2, 3]);
    expect(surahOrder('forward', 67)).toHaveLength(114);
    expect(surahOrder('forward', 67).slice(0, 2)).toEqual([67, 68]);
    expect(surahOrder('forward', 67)[48]).toBe(1);
    expect(new Set(surahOrder('reverse', 30)).size).toBe(114);
  });

  it('finds the first verse not yet memorised', () => {
    const bySurah = new Map([
      [114, [{ id: 6231, surah: 114, ayah: 1 }, { id: 6232, surah: 114, ayah: 2 }]],
      [113, [{ id: 6226, surah: 113, ayah: 1 }]],
    ]);
    expect(nextUnmemorised(bySurah, new Set([6231]), 'reverse', 114)).toEqual({ id: 6232, surah: 114, ayah: 2 });
    expect(nextUnmemorised(bySurah, new Set([6231, 6232]), 'reverse', 114)?.surah).toBe(113);
  });
});

describe('the daily lesson', () => {
  // Five verses of 4 words each (word ids include the verse number): 1–5, 6–10, …
  const verses = [1, 2, 3, 4, 5].map((n) => ({ id: n, surah: 99, ayah: n, wid: (n - 1) * 5 + 1, wcount: 5 }));
  const lines = [
    { firstWord: 1, lastWord: 7 },
    { firstWord: 8, lastWord: 16 },
    { firstWord: 17, lastWord: 25 },
  ];

  it('takes whole verses that end within the chosen number of lines', () => {
    expect(sabaqRange(verses, verses[0], 'lines', 1, lines, 15)).toEqual({ firstId: 1, lastId: 1 });
    expect(sabaqRange(verses, verses[0], 'lines', 2, lines, 15)).toEqual({ firstId: 1, lastId: 3 });
    expect(sabaqRange(verses, verses[0], 'lines', 3, lines, 15)).toEqual({ firstId: 1, lastId: 5 });
  });

  it('counts verses, and never leaves the surah', () => {
    expect(sabaqRange(verses, verses[1], 'ayahs', 2, [], 15)).toEqual({ firstId: 2, lastId: 3 });
    expect(sabaqRange(verses, verses[3], 'ayahs', 10, [], 15)).toEqual({ firstId: 4, lastId: 5 });
  });

  it('always gives at least one verse, even if it is longer than the lines', () => {
    expect(sabaqRange(verses, verses[0], 'lines', 1, [{ firstWord: 1, lastWord: 3 }], 15)).toEqual({ firstId: 1, lastId: 1 });
  });
});

const page = (p: number, memorisedAt: string, lastReview: string | null, strength = 0.6): PageState => ({ page: p, memorisedAt, lastReview, strength, doneToday: false });

describe('sabqi and manzil', () => {
  const today = '2026-12-22';

  it('sabqi is the most recently memorised pages, not including today’s lesson', () => {
    const pages = [page(10, '2026-12-01', null), page(11, '2026-12-10', null), page(12, '2026-12-21', null), page(13, today, null)];
    expect(sabqiWindow(pages, 2, today).map((p) => p.page)).toEqual([12, 11]);
  });

  it('manzil starts with the page revised longest ago and carries on in Mushaf order', () => {
    const pages = [page(1, '2000-01-01', '2026-12-20'), page(2, '2000-01-01', '2026-12-21'), page(3, '2000-01-01', '2026-12-10'), page(4, '2000-01-01', '2026-12-11'), page(5, '2000-01-01', '2026-12-12')];
    expect(rotation(pages, 2, today).map((p) => p.page)).toEqual([3, 4]);
    expect(rotation(pages, 4, today).map((p) => p.page)).toEqual([1, 3, 4, 5]);
  });

  it('pages never revised come first, weakest first', () => {
    const pages = [page(1, '2000-01-01', '2026-12-01'), page(7, '2000-01-01', null, 0.6), page(9, '2000-01-01', null, 0.2)];
    expect(rotation(pages, 1, today)[0].page).toBe(9);
  });

  it('keeps today’s portion once it has been revised', () => {
    const pages = [page(1, '2000-01-01', today), page(2, '2000-01-01', today), page(3, '2000-01-01', '2026-12-01')];
    expect(rotation(pages, 2, today).map((p) => p.page)).toEqual([1, 2]);
  });

  it('mistakes weaken a verse; clean revisions strengthen it', () => {
    expect(nextStrength(0.6, 0, 40)).toBeGreaterThan(0.6);
    expect(nextStrength(0.6, 5, 40)).toBeLessThan(0.6);
    expect(nextStrength(0.6, 1, 100)).toBeLessThan(nextStrength(0.6, 0, 100));
  });

  it('estimates when the Quran will be complete at the recent pace', () => {
    const now = new Date('2026-12-22T00:00:00Z');
    expect(finishEstimate(2800, 280, now)?.toISOString().slice(0, 10)).toBe('2027-09-28');
    expect(finishEstimate(100, 0, now)).toBeNull();
  });
});

describe('PDF Mushaf page numbers', () => {
  it('guesses the printed layout from the page count', () => {
    expect(guessLayout(548)).toBe(16);
    expect(guessLayout(552)).toBe(16);
    expect(guessLayout(604)).toBe(15);
    expect(guessLayout(610)).toBe(15);
    expect(guessLayout(300)).toBeNull();
    expect(guessOffset(552, 16)).toBe(4);
  });

  it('maps Mushaf pages to PDF pages and back with the offset', () => {
    const m = { pageCount: 552, offset: 3, layout: 16 as const };
    expect(pdfIndexForPage(1, m)).toBe(3);
    expect(pdfIndexForPage(548, m)).toBe(550);
    expect(pageForPdfIndex(0, m)).toBeNull(); // cover
    expect(pageForPdfIndex(3, m)).toBe(1);
    expect(pageForPdfIndex(551, m)).toBeNull(); // du'a page after the Quran
    expect(mappingFits(m)).toBe(true);
    expect(mappingFits({ ...m, offset: 10 })).toBe(false);
  });
});
