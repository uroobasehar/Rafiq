/**
 * Line-by-line Mushaf pages. Layout rows (from QUL, see scripts/build-layouts.mjs) give, for each printed line,
 * a range of global word ids; every verse knows the id of its first word (`wid`), how many ids it uses
 * including its number (`wcount`) and, rarely, how its written words map onto ids (`wmap`).
 */
export type LayoutId = 15 | 16;

export const LAYOUT_PAGES: Record<LayoutId, number> = { 15: 604, 16: 548 };
export const LAYOUT_LINES: Record<LayoutId, number> = { 15: 15, 16: 16 };

export interface LayoutLine {
  line: number;
  type: 'surah' | 'bismillah' | 'ayah';
  centered: boolean;
  firstWord: number | null;
  lastWord: number | null;
  surah: number | null;
  /** Measured at build time (scripts/measure-lines.mjs): pieces drawn on the line and their total width in em per font. */
  tokenCount?: number;
  emHafs?: number;
  emAmiri?: number;
}

export interface WordSource {
  id: number;
  surah: number;
  ayah: number;
  text: string;
  wid: number;
  wcount: number;
  wmap: string;
}

export interface LineToken {
  key: string;
  /** Verse words, or null for a verse-number marker. */
  text: string | null;
  /** Where `text` starts in its verse's text (for tajweed colours); −1 if it can't be matched. */
  start: number;
  ayahId: number;
  surah: number;
  ayah: number;
}

/** Same splitting as scripts/build-layouts.mjs: a fragment that starts with a combining mark belongs to the previous word. */
export function splitWords(text: string): string[] {
  // Words at even indices, the whitespace between them at odd ones (kept, so a rejoined word is a slice of the verse).
  const parts = text.split(/(\s+)/);
  const out: string[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const w = parts[i];
    if (!w) continue;
    if (out.length && /^[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/u.test(w)) out[out.length - 1] += (parts[i - 1] ?? ' ') + w;
    else out.push(w);
  }
  return out;
}

/** Global word id → token text for one verse (the verse number has its own id, mapped to null). */
export function verseWordIds(v: WordSource): Map<number, string | null> {
  const words = splitWords(v.text);
  const counts = v.wmap ? v.wmap.split(',').map(Number) : words.map(() => 1);
  const out = new Map<number, string | null>();
  let id = v.wid;
  words.forEach((w, i) => {
    const c = counts[i] ?? 1;
    if (c === 0) {
      // Shares the previous id: append to that word.
      const prev = out.get(id - 1);
      out.set(id - 1, prev ? `${prev} ${w}` : w);
      return;
    }
    out.set(id, w);
    // A word standing for two ids: the second id renders nothing.
    for (let k = 1; k < c; k++) out.set(id + k, '');
    id += c;
  });
  out.set(v.wid + v.wcount - 1, null);
  return out;
}

/** Tokens to draw on one verse line. */
export function lineTokens(line: LayoutLine, verses: WordSource[]): LineToken[] {
  if (line.type !== 'ayah' || line.firstWord == null || line.lastWord == null) return [];
  const out: LineToken[] = [];
  for (const v of verses) {
    const last = v.wid + v.wcount - 1;
    if (last < line.firstWord || v.wid > line.lastWord) continue;
    const ids = verseWordIds(v);
    const starts = new Map<number, number>();
    let cursor = 0;
    for (const [id, text] of ids) {
      if (!text) continue;
      const at = v.text.indexOf(text, cursor);
      starts.set(id, at);
      if (at >= 0) cursor = at + text.length;
    }
    for (let w = Math.max(v.wid, line.firstWord); w <= Math.min(last, line.lastWord); w++) {
      const text = ids.get(w);
      if (text === '') continue;
      out.push({ key: `${w}`, text: text ?? null, start: starts.get(w) ?? -1, ayahId: v.id, surah: v.surah, ayah: v.ayah });
    }
  }
  return out;
}

/** Verses that have at least one word on a page with the given lines. */
export function pageWordRange(lines: LayoutLine[]): { first: number; last: number } | null {
  let first = Infinity;
  let last = -Infinity;
  for (const l of lines) {
    if (l.type === 'ayah' && l.firstWord != null && l.lastWord != null) {
      first = Math.min(first, l.firstWord);
      last = Math.max(last, l.lastWord);
    }
  }
  return Number.isFinite(first) ? { first, last } : null;
}

export type QuranFontId = 'hafs' | 'amiri';

/** Smallest space between pieces, in em: justified lines spread out from this; centred lines use the wider gap. */
export const MIN_GAP_EM = { justified: 0.18, centered: 0.35 } as const;

/** Width a verse line needs at 1px font size (0 when the line was not measured). */
export function lineWidthEm(l: LayoutLine, font: QuranFontId): number {
  const em = (font === 'hafs' ? l.emHafs : l.emAmiri) ?? 0;
  if (!em) return 0;
  const gaps = Math.max(0, (l.tokenCount ?? 1) - 1);
  return em + gaps * (l.centered ? MIN_GAP_EM.centered : MIN_GAP_EM.justified);
}

/**
 * Largest font size at which the page's verse lines fit `width`. The single widest line is ignored when the page
 * has several, so one unusually tight printed line doesn't shrink the whole page — `lineFontSize` shrinks it alone.
 */
export function pageWidthFontSize(lines: LayoutLine[], font: QuranFontId, width: number): number {
  const ws = lines
    .filter((l) => l.type === 'ayah')
    .map((l) => lineWidthEm(l, font))
    .filter((w) => w > 0)
    .sort((a, b) => b - a);
  if (ws.length === 0) return Infinity;
  return width / (ws.length > 2 ? ws[1] : ws[0]);
}

/** Font size for one line: the page size, or smaller if this line would not fit. */
export function lineFontSize(l: LayoutLine, font: QuranFontId, width: number, pageSize: number): number {
  const w = lineWidthEm(l, font);
  return w > 0 ? Math.min(pageSize, width / w) : pageSize;
}
