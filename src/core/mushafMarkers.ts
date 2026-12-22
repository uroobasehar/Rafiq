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
  | { kind: 'hizb'; hizb: number; ayahId: number }
  /** quarter: 1 = ¼, 2 = ½, 3 = ¾ of the hizb */
  | { kind: 'quarter'; hizb: number; quarter: 1 | 2 | 3; ayahId: number }
  | { kind: 'manzil'; manzil: number; ayahId: number }
  | { kind: 'ruku'; no: number; len: number; inJuz: number; ayahId: number }
  | { kind: 'sajda'; ayahId: number };

/** Signs printed where this verse begins (none for the very first verse of the Quran). */
export function startMarkers(v: MarkerVerse): Marker[] {
  if (v.id === 1) return [];
  const out: Marker[] = [];
  if (v.manzilStart) out.push({ kind: 'manzil', manzil: v.manzil, ayahId: v.id });
  if (v.rubStart) {
    const q = (v.rub - 1) % 4;
    const hizb = Math.floor((v.rub - 1) / 4) + 1;
    if ((v.rub - 1) % 8 === 0) out.push({ kind: 'juz', juz: Math.floor((v.rub - 1) / 8) + 1, ayahId: v.id });
    else if (q === 0) out.push({ kind: 'hizb', hizb, ayahId: v.id });
    else out.push({ kind: 'quarter', hizb, quarter: q as 1 | 2 | 3, ayahId: v.id });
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
export function lineMarkers(line: Pick<LayoutLine, 'type' | 'firstWord' | 'lastWord'>, verses: MarkerVerse[]): Marker[] {
  if (line.type !== 'ayah' || line.firstWord == null || line.lastWord == null) return [];
  const first = line.firstWord;
  const last = line.lastWord;
  const out: Marker[] = [];
  for (const v of verses) {
    if (v.wid >= first && v.wid <= last) out.push(...startMarkers(v));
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
