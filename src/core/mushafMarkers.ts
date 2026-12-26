/**
 * Printed-Mushaf division signs: where a juz, hizb, quarter or manzil begins, where a ruku ends (ع) and where a
 * prostration verse is. Pure functions over verse rows, so the Mushaf, the verse reader and tests share them.
 */
import type { LayoutLine } from './mushafLayout';

export interface MarkerVerse {
  id: number;
  surah: number;
  ayah: number;
  juz: number;
  rub: number;
  rubStart: number;
  sajda: number;
  rukuEnd: number;
  rukuNo: number;
  rukuLen: number;
  rukuJuz: number;
  manzil: number;
  manzilStart: number;
  wid: number;
  wcount: number;
}

export type Marker =
  | { kind: 'juz'; juz: number; ayahId: number }
  /** Quarters of a juz as printed in Indo-Pak copies: 1 = الربع (¼), 2 = النصف (½, also a new hizb), 3 = الثلٰثة (¾). */
  | { kind: 'juzQuarter'; juz: number; part: 1 | 2 | 3; ayahId: number }
  /** The other hizb quarters of the Madani print (¼ and ¾ of a hizb), shown with ۞. */
  | { kind: 'quarter'; hizb: number; quarter: 1 | 3; ayahId: number }
  | { kind: 'manzil'; manzil: number; ayahId: number }
  | { kind: 'ruku'; no: number; len: number; inJuz: number; ayahId: number }
  | { kind: 'sajda'; ayahId: number };

/**
 * Margin style: 'madani' (15-line) marks every eighth of a juz — the juz quarters by name plus the remaining hizb
 * quarters with ۞; 'indopak' (16-line, as in Taj Company prints) marks only the juz quarters: الربع، النصف، الثلٰثة.
 */
export type MarkerStyle = 'madani' | 'indopak';

export const markerStyleFor = (layout: 15 | 16): MarkerStyle => (layout === 16 ? 'indopak' : 'madani');

/** Signs printed where this verse begins (none for the very first verse of the Quran). */
export function startMarkers(v: MarkerVerse, style: MarkerStyle = 'madani'): Marker[] {
  if (v.id === 1) return [];
  const out: Marker[] = [];
  if (v.manzilStart) out.push({ kind: 'manzil', manzil: v.manzil, ayahId: v.id });
  if (v.rubStart) {
    const pos = (v.rub - 1) % 8; // eighth of the juz, 0–7
    const juz = Math.floor((v.rub - 1) / 8) + 1;
    if (pos === 0) out.push({ kind: 'juz', juz, ayahId: v.id });
    else if (pos % 2 === 0) out.push({ kind: 'juzQuarter', juz, part: (pos / 2) as 1 | 2 | 3, ayahId: v.id });
    else if (style === 'madani') out.push({ kind: 'quarter', hizb: Math.floor((v.rub - 1) / 4) + 1, quarter: ((v.rub - 1) % 4) as 1 | 3, ayahId: v.id });
  }
  return out;
}

/** Signs printed where this verse ends. */
export function endMarkers(v: MarkerVerse): Marker[] {
  const out: Marker[] = [];
  if (v.sajda) out.push({ kind: 'sajda', ayahId: v.id });
  if (v.rukuEnd) out.push({ kind: 'ruku', no: v.rukuNo, len: v.rukuLen, inJuz: v.rukuJuz, ayahId: v.id });
  return out;
}

/** Signs for one printed line: verse beginnings whose first word is on it and verse endings whose number is on it. */
export function lineMarkers(line: Pick<LayoutLine, 'type' | 'firstWord' | 'lastWord'>, verses: MarkerVerse[], style: MarkerStyle = 'madani'): Marker[] {
  if (line.type !== 'ayah' || line.firstWord == null || line.lastWord == null) return [];
  const first = line.firstWord;
  const last = line.lastWord;
  const out: Marker[] = [];
  for (const v of verses) {
    if (v.wid >= first && v.wid <= last) out.push(...startMarkers(v, style));
    const end = v.wid + v.wcount - 1;
    if (end >= first && end <= last) out.push(...endMarkers(v));
  }
  return out;
}

/** Where a page stands in the hizb/quarter count, for the page header: the quarter in force at the page's first verse. */
export function quarterAt(rub: number): { hizb: number; quarter: 0 | 1 | 2 | 3 } {
  return { hizb: Math.floor((rub - 1) / 4) + 1, quarter: ((rub - 1) % 4) as 0 | 1 | 2 | 3 };
}

export const QUARTER_GLYPH = ['', '¼', '½', '¾'] as const;

/** Which quarter of its juz a quarter-hizb index falls in: 0 = first quarter, 1 = after الربع, 2 = after النصف, 3 = after الثلٰثة. */
export function juzQuarterAt(rub: number): 0 | 1 | 2 | 3 {
  return Math.floor(((rub - 1) % 8) / 2) as 0 | 1 | 2 | 3;
}

/** Names printed in the margin of Indo-Pak copies for the quarters of a juz. */
export const JUZ_QUARTER_NAME = ['', 'الربع', 'النصف', 'الثلٰثة'] as const;

/** The traditional name of each para (juz), from its opening words, as printed in the page header of Indo-Pak copies. */
export const PARA_NAMES = [
  'الٓمّٓ', 'سيقول', 'تلك الرسل', 'لن تنالوا', 'والمحصنات', 'لا يحب الله', 'وإذا سمعوا', 'ولو أننا', 'قال الملأ', 'واعلموا',
  'يعتذرون', 'وما من دابة', 'وما أبرئ', 'ربما', 'سبحان الذي', 'قال ألم', 'اقترب', 'قد أفلح', 'وقال الذين', 'أمن خلق',
  'اتل ما أوحي', 'ومن يقنت', 'وما لي', 'فمن أظلم', 'إليه يرد', 'حٰمٓ', 'قال فما خطبكم', 'قد سمع الله', 'تبارك الذي', 'عمّ',
] as const;
