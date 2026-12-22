/**
 * Checks the line-by-line Mushaf against the bundled database: rendering every page of both layouts must
 * reproduce every verse exactly once, in order, with the verse number at the end — and the 15-line pages
 * must agree with the page numbers used everywhere else in the app.
 */
import path from 'node:path';
import { lineFontSize, lineTokens, lineWidthEm, LAYOUT_PAGES, pageWidthFontSize, splitWords, verseWordIds, type LayoutId, type LayoutLine, type WordSource } from '@/core/mushafLayout';

const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

const db = new DatabaseSync(path.join(__dirname, '..', 'assets', 'db', 'quran.db'), { readOnly: true });
type Row = WordSource & { page: number; page16: number };
const verses = db.prepare('SELECT id, surah, ayah, text, wid, wcount, wmap, page, page16 FROM ayahs ORDER BY id').all() as unknown as Row[];
const byWord: Row[] = [];
for (const v of verses) for (let w = v.wid; w < v.wid + v.wcount; w++) byWord[w] = v;

function pageLines(layout: LayoutId, page: number): LayoutLine[] {
  const rows = db
    .prepare('SELECT line, type, centered, first_word AS firstWord, last_word AS lastWord, surah FROM layout_lines WHERE layout = ? AND page = ? ORDER BY line')
    .all(layout, page) as unknown as (Omit<LayoutLine, 'centered'> & { centered: number })[];
  return rows.map((r) => ({ ...r, centered: !!r.centered }));
}

afterAll(() => db.close());

describe('word splitting', () => {
  it('keeps a detached combining mark with its word', () => {
    expect(splitWords('فَٱدَّٰرَْٰٔتُمْ فِيهَا')).toHaveLength(2);
    expect(splitWords('بِسْمِ \u0670ٱللَّهِ')).toEqual(['بِسْمِ \u0670ٱللَّهِ']);
  });

  it('maps word ids including the rare multi-id words', () => {
    const v = verses.find((x) => x.surah === 37 && x.ayah === 130)!;
    const ids = verseWordIds(v);
    expect(ids.size).toBe(v.wcount);
    expect(ids.get(v.wid + v.wcount - 1)).toBeNull();
  });
});

describe.each([15, 16] as LayoutId[])('%i-line Mushaf', (layout) => {
  const pages = LAYOUT_PAGES[layout];
  const rendered = new Map<number, string[]>();
  const pageOf = new Map<number, Set<number>>();
  const problems: string[] = [];

  beforeAll(() => {
    let lastWord = 0;
    for (let p = 1; p <= pages; p++) {
      const lines = pageLines(layout, p);
      if (lines.length === 0) problems.push(`page ${p} has no lines`);
      if (lines.length > layout) problems.push(`page ${p} has ${lines.length} lines`);
      for (const l of lines) {
        if (l.type !== 'ayah') continue;
        if (l.firstWord !== lastWord + 1) problems.push(`gap before word ${l.firstWord} (page ${p} line ${l.line})`);
        lastWord = l.lastWord!;
        const vs = [byWord[l.firstWord!], byWord[l.lastWord!]];
        const candidates = verses.slice(vs[0].id - 1, vs[1].id);
        for (const tk of lineTokens(l, candidates)) {
          const list = rendered.get(tk.ayahId) ?? [];
          list.push(tk.text ?? '#');
          rendered.set(tk.ayahId, list);
          const set = pageOf.get(tk.ayahId) ?? new Set<number>();
          set.add(p);
          pageOf.set(tk.ayahId, set);
        }
      }
    }
    if (lastWord !== 83668) problems.push(`last word ${lastWord}`);
  });

  it('places every word on exactly one line, with no gaps', () => {
    expect(problems).toEqual([]);
  });

  it('reproduces the text of all 6,236 verses, each ending with its number', () => {
    const wrong: string[] = [];
    for (const v of verses) {
      const toks = rendered.get(v.id) ?? [];
      const ok = toks[toks.length - 1] === '#' && toks.slice(0, -1).join(' ') === splitWords(v.text).join(' ');
      if (!ok) wrong.push(`${v.surah}:${v.ayah}`);
    }
    expect(wrong).toEqual([]);
  });

  it('agrees with the stored page number of every verse', () => {
    const col = layout === 15 ? 'page' : 'page16';
    const wrong = verses.filter((v) => Math.min(...pageOf.get(v.id)!) !== v[col]).map((v) => `${v.surah}:${v.ayah}`);
    expect(wrong).toEqual([]);
  });

  it('has a surah header for each of the 114 surahs', () => {
    const n = db.prepare("SELECT COUNT(*) AS n FROM layout_lines WHERE layout = ? AND type = 'surah'").get(layout) as { n: number };
    expect(n.n).toBe(114);
  });
});

it('matches known page numbers of the printed Mushafs', () => {
  const at = (s: number, a: number) => verses.find((v) => v.surah === s && v.ayah === a)!;
  expect([at(2, 1).page, at(2, 286).page, at(18, 1).page, at(36, 1).page, at(67, 1).page, at(114, 6).page]).toEqual([2, 49, 293, 440, 562, 604]);
  expect([at(2, 286).page16, at(114, 6).page16]).toEqual([44, 548]);
});

describe('fitting lines to the screen', () => {
  it('has a measured width for every verse line of both layouts', () => {
    const n = db.prepare("SELECT COUNT(*) AS n FROM layout_lines WHERE type = 'ayah' AND (tokens = 0 OR em_hafs <= 0 OR em_amiri <= 0)").get() as { n: number };
    expect(n.n).toBe(0);
  });

  it.each([15, 16] as LayoutId[])('never lets a line of the %i-line Mushaf overflow a small phone', (layout) => {
    const width = 320 * 0.97;
    for (const font of ['hafs', 'amiri'] as const) {
      for (let p = 1; p <= LAYOUT_PAGES[layout]; p++) {
        const rows = db
          .prepare('SELECT line, type, centered, first_word AS firstWord, last_word AS lastWord, surah, tokens AS tokenCount, em_hafs AS emHafs, em_amiri AS emAmiri FROM layout_lines WHERE layout = ? AND page = ?')
          .all(layout, p) as unknown as (Omit<LayoutLine, 'centered'> & { centered: number })[];
        const lines: LayoutLine[] = rows.map((r) => ({ ...r, centered: !!r.centered }));
        const pageFs = Math.min(30, pageWidthFontSize(lines, font, width));
        for (const l of lines.filter((x) => x.type === 'ayah')) {
          expect(lineFontSize(l, font, width, pageFs) * lineWidthEm(l, font)).toBeLessThanOrEqual(width + 1e-6);
        }
        // Most pages are readable at a comfortable size on a 320-px-wide screen.
        if (p > 2) expect(pageFs).toBeGreaterThan(13);
      }
    }
  });
});
