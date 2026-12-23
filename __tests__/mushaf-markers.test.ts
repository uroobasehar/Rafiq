/** Every division sign appears exactly once across the pages of both printed layouts. */
import path from 'node:path';
import { LAYOUT_PAGES, type LayoutId, type LayoutLine } from '@/core/mushafLayout';
import { endMarkers, juzQuarterAt, lineMarkers, markerStyleFor, quarterAt, startMarkers, type Marker, type MarkerVerse } from '@/core/mushafMarkers';

const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
const db = new DatabaseSync(path.join(__dirname, '..', 'assets', 'db', 'quran.db'), { readOnly: true });
const verses = db
  .prepare(
    'SELECT id, surah, ayah, juz, rub, rub_start AS rubStart, sajda, ruku_end AS rukuEnd, ruku_no AS rukuNo, ruku_len AS rukuLen, ruku_juz AS rukuJuz, manzil, manzil_start AS manzilStart, wid, wcount FROM ayahs ORDER BY id',
  )
  .all() as unknown as MarkerVerse[];
afterAll(() => db.close());

it('has the classic division counts', () => {
  const all = verses.flatMap((v) => [...startMarkers(v), ...endMarkers(v)]);
  const count = (k: Marker['kind']) => all.filter((m) => m.kind === k).length;
  expect(count('ruku')).toBe(556);
  expect(count('sajda')).toBe(15);
  expect(count('juz')).toBe(29); // juz 2–30 (the first starts the Quran)
  expect(count('juzQuarter')).toBe(90); // الربع، النصف، الثلٰثة in each of the 30 juz
  expect(count('quarter')).toBe(120); // the remaining ¼ and ¾ hizb marks of the Madani print
  expect(count('manzil')).toBe(6);
});

it('marks only the juz quarters in the Indo-Pak style', () => {
  const all = verses.flatMap((v) => startMarkers(v, 'indopak'));
  expect(all.filter((m) => m.kind === 'quarter')).toHaveLength(0);
  const parts = all.filter((m): m is Extract<Marker, { kind: 'juzQuarter' }> => m.kind === 'juzQuarter');
  expect(parts).toHaveLength(90);
  // Each juz has its rubʿ, nisf and thuluth, in that order.
  for (let juz = 1; juz <= 30; juz++) expect(parts.filter((p) => p.juz === juz).map((p) => p.part)).toEqual([1, 2, 3]);
  expect(markerStyleFor(16)).toBe('indopak');
  expect(markerStyleFor(15)).toBe('madani');
});

it('names the juz quarters where they are printed', () => {
  const at = (s: number, a: number) => verses.find((v) => v.surah === s && v.ayah === a)!;
  // Juz 1: rubʿ at 2:44, nisf at 2:75 (the second hizb begins), thuluth at 2:106; 2:26 and 2:60 are hizb quarters.
  expect(startMarkers(at(2, 44))).toEqual([{ kind: 'juzQuarter', juz: 1, part: 1, ayahId: at(2, 44).id }]);
  expect(startMarkers(at(2, 75))[0]).toMatchObject({ kind: 'juzQuarter', juz: 1, part: 2 });
  expect(startMarkers(at(2, 106))[0]).toMatchObject({ kind: 'juzQuarter', juz: 1, part: 3 });
  expect(startMarkers(at(2, 60))[0]).toMatchObject({ kind: 'quarter', hizb: 1, quarter: 3 });
  expect(startMarkers(at(2, 60), 'indopak')).toEqual([]);
  expect(juzQuarterAt(at(2, 50).rub)).toBe(1);
  expect(juzQuarterAt(at(2, 142).rub)).toBe(0);
});

it('numbers each ruku within its surah, with its length', () => {
  const at = (s: number, a: number) => verses.find((v) => v.surah === s && v.ayah === a)!;
  expect(endMarkers(at(1, 7))).toEqual([{ kind: 'ruku', no: 1, len: 7, inJuz: 1, ayahId: 7 }]);
  expect(endMarkers(at(2, 7))[0]).toMatchObject({ kind: 'ruku', no: 1, len: 7, inJuz: 1 });
  expect(endMarkers(at(2, 286)).find((m) => m.kind === 'ruku')).toMatchObject({ no: 40 });
  expect(startMarkers(at(2, 142))).toEqual([{ kind: 'juz', juz: 2, ayahId: at(2, 142).id }]);
  expect(startMarkers(at(15, 49))[0]).toMatchObject({ kind: 'quarter' }); // as printed, one verse before Tanzil's list
  expect(quarterAt(at(2, 26).rub)).toEqual({ hizb: 1, quarter: 1 });
});

it.each([15, 16] as LayoutId[])('places every sign on exactly one line of the %i-line Mushaf', (layout) => {
  const rows = db
    .prepare("SELECT page, line, type, first_word AS firstWord, last_word AS lastWord FROM layout_lines WHERE layout = ? AND type = 'ayah'")
    .all(layout) as unknown as (LayoutLine & { page: number })[];
  const seen = new Map<string, number>();
  for (const l of rows) {
    const vs = verses.filter((v) => v.wid <= l.lastWord! && v.wid + v.wcount - 1 >= l.firstWord!);
    for (const m of lineMarkers(l, vs, markerStyleFor(layout))) seen.set(`${m.kind}-${m.ayahId}`, (seen.get(`${m.kind}-${m.ayahId}`) ?? 0) + 1);
  }
  expect([...seen.values()].every((n) => n === 1)).toBe(true);
  expect(seen.size).toBe(556 + 15 + 29 + 90 + (layout === 15 ? 120 : 0) + 6);
  expect(rows.every((r) => r.page <= LAYOUT_PAGES[layout])).toBe(true);
});
