/**
 * Tajweed colours: the stored runs must line up with the bundled verse text (whole letters, inside the verse), every
 * Mushaf token must find its place in its verse, and cutting a token into pieces must give back the token unchanged.
 */
import path from 'node:path';
import { lineTokens, type LayoutId, type LayoutLine, type WordSource } from '@/core/mushafLayout';
import { decodeRuns, tajweedColor, tajweedPieces, TAJWEED_SCHEMES, tajweedScheme, wordOffsets } from '@/core/tajweed';

const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

const db = new DatabaseSync(path.join(__dirname, '..', 'assets', 'db', 'quran.db'), { readOnly: true });
const verses = db.prepare('SELECT id, surah, ayah, text, wid, wcount, wmap FROM ayahs ORDER BY id').all() as unknown as WordSource[];
afterAll(() => db.close());

const MARK = /\p{M}/u;

describe('stored runs', () => {
  it.each(TAJWEED_SCHEMES.map((s) => [s.id, s.index, s.legend.length]))('%s: every run is inside its verse and covers whole letters', (_id, index, legendSize) => {
    const rows = db.prepare('SELECT ayah_id, runs FROM tajweed WHERE scheme = ?').all(index) as { ayah_id: number; runs: string }[];
    expect(rows.length).toBeGreaterThan(5000);
    for (const r of rows) {
      const text = verses[r.ayah_id - 1].text;
      let last = -1;
      for (const run of decodeRuns(r.runs)) {
        expect(run.start).toBeGreaterThanOrEqual(last);
        expect(run.end).toBeLessThanOrEqual(text.length);
        expect(run.legend).toBeLessThan(legendSize);
        // never starts on a mark (the letter carrying it is coloured with it) and never leaves a mark behind
        expect(MARK.test(text[run.start])).toBe(false);
        if (run.end < text.length) expect(MARK.test(text[run.end])).toBe(false);
        last = run.end;
      }
    }
  });

  it('colours the qalqalah on the final dal of al-Ikhlas 1', () => {
    const v = verses.find((x) => x.surah === 112 && x.ayah === 1)!;
    const scheme = tajweedScheme('indopak7')!;
    const row = db.prepare('SELECT runs FROM tajweed WHERE scheme = ? AND ayah_id = ?').get(scheme.index, v.id) as { runs: string };
    const runs = decodeRuns(row.runs);
    const dal = v.text.lastIndexOf('د');
    const hit = runs.find((r) => r.start <= dal && dal < r.end);
    expect(hit).toBeDefined();
    expect(scheme.legend[hit!.legend].label.en.toLowerCase()).toContain('qalqala');
    expect(scheme.legend[hit!.legend].label.ur).toBe('قلقلہ');
  });
});

describe('pieces', () => {
  it('cuts a token into coloured and plain pieces without changing it', () => {
    const runs = decodeRuns('2.3.0;7.2.1');
    const text = 'abcdefghij';
    const p = tajweedPieces(text.slice(1, 9), 1, runs);
    expect(p.map((x) => x.text).join('')).toBe(text.slice(1, 9));
    expect(p).toEqual([
      { text: 'b', legend: null },
      { text: 'cde', legend: 0 },
      { text: 'fg', legend: null },
      { text: 'hi', legend: 1 },
    ]);
  });

  it('returns one plain piece when nothing is coloured', () => {
    expect(tajweedPieces('abc', 0, [])).toEqual([{ text: 'abc', legend: null }]);
    expect(tajweedPieces('abc', 10, decodeRuns('0.2.0'))).toEqual([{ text: 'abc', legend: null }]);
  });

  it('finds word offsets in order', () => {
    expect(wordOffsets('ab cd ab', ['ab', 'cd', 'ab'])).toEqual([0, 3, 6]);
    expect(wordOffsets('ab cd', ['xy'])).toEqual([-1]);
  });

  it('lightens dark colours for a dark page and leaves light pages alone', () => {
    expect(tajweedColor('#0378c3', false)).toBe('#0378c3');
    const d = tajweedColor('#0378c3', true);
    expect(d).toMatch(/^#[0-9a-f]{6}$/);
    expect(d).not.toBe('#0378c3');
  });
});

describe.each([15, 16] as LayoutId[])('%i-line Mushaf tokens', (layout) => {
  it('every word token finds its place in its verse', () => {
    const lines = db
      .prepare('SELECT page, line, type, centered, first_word AS firstWord, last_word AS lastWord, surah FROM layout_lines WHERE layout = ? ORDER BY page, line')
      .all(layout) as unknown as (LayoutLine & { page: number })[];
    let checked = 0;
    for (const l of lines) {
      if (l.type !== 'ayah' || l.firstWord == null || l.lastWord == null) continue;
      const vs = verses.filter((v) => v.wid + v.wcount - 1 >= l.firstWord! && v.wid <= l.lastWord!);
      for (const tk of lineTokens(l, vs)) {
        if (tk.text == null) continue;
        const v = verses[tk.ayahId - 1];
        expect(tk.start).toBeGreaterThanOrEqual(0);
        expect(v.text.slice(tk.start, tk.start + tk.text.length)).toBe(tk.text);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(70000);
  });
});
