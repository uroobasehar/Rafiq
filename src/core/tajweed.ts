/**
 * Tajweed colouring. Positions are computed at build time (scripts/build-tajweed.mjs) and stored per verse as
 * "start.len.legend;…" runs into the verse's KFGQPC text. A run always covers whole letters (a letter and its
 * marks), so cutting a word into coloured pieces never separates a mark from the letter it sits on.
 */
import data from '@/data/tajweedSchemes.json';

export type TajweedSchemeId = 'indopak7' | 'indopak4' | 'arabic';
export type TajweedPref = 'off' | TajweedSchemeId;

export interface TajweedLegendEntry {
  color: string;
  label: { ar: string; en: string; ur: string };
}

export interface TajweedScheme {
  id: TajweedSchemeId;
  /** Row number in the database's tajweed table. */
  index: number;
  legend: TajweedLegendEntry[];
}

export const TAJWEED_SCHEMES: TajweedScheme[] = data.schemes.map((s, index) => ({
  id: s.id as TajweedSchemeId,
  index,
  legend: s.legend,
}));

export function tajweedScheme(pref: TajweedPref | undefined | null): TajweedScheme | null {
  if (!pref || pref === 'off') return null;
  return TAJWEED_SCHEMES.find((s) => s.id === pref) ?? null;
}

export interface TajweedRun {
  start: number;
  end: number;
  legend: number;
}

export function decodeRuns(raw: string | null | undefined): TajweedRun[] {
  if (!raw) return [];
  const out: TajweedRun[] = [];
  for (const part of raw.split(';')) {
    const [s, l, c] = part.split('.').map(Number);
    if (Number.isFinite(s) && Number.isFinite(l) && Number.isFinite(c) && l > 0) out.push({ start: s, end: s + l, legend: c });
  }
  return out;
}

export interface TajweedPiece {
  text: string;
  /** Legend entry, or null for uncoloured text. */
  legend: number | null;
}

/**
 * Cuts `text` — which starts at `offset` in its verse — into coloured and plain pieces.
 * Returns a single plain piece when there is nothing to colour.
 */
export function tajweedPieces(text: string, offset: number, runs: readonly TajweedRun[]): TajweedPiece[] {
  const end = offset + text.length;
  const out: TajweedPiece[] = [];
  let cur = offset;
  for (const r of runs) {
    if (r.end <= offset) continue;
    if (r.start >= end) break;
    const s = Math.max(r.start, offset);
    const e = Math.min(r.end, end);
    if (s > cur) out.push({ text: text.slice(cur - offset, s - offset), legend: null });
    out.push({ text: text.slice(s - offset, e - offset), legend: r.legend });
    cur = e;
  }
  if (cur < end) out.push({ text: text.slice(cur - offset), legend: null });
  return out.length ? out : [{ text, legend: null }];
}

// Arabic joining types (Unicode ArabicShaping.txt) for the letters the Quran text uses.
const RIGHT_JOINING = new Set(
  '\u0622\u0623\u0624\u0625\u0627\u0629\u062F\u0630\u0631\u0632\u0648\u0671\u0672\u0673\u0675\u0676\u0677\u0688\u0689\u068A\u068B\u068C\u068D\u068E\u068F\u0690\u0691\u0692\u0693\u0694\u0695\u0696\u0697\u0698\u0699\u06C0\u06C3\u06C4\u06C5\u06C6\u06C7\u06C8\u06C9\u06CA\u06CB\u06CD\u06CF\u06D2\u06D3\u06D5\u06EE\u06EF'.split(''),
);
const NON_JOINING = new Set('\u0621\u0674\u06E5\u06E6\u06FD\u06FE'.split(''));
const JOIN_CAUSING = new Set('\u0640\u200D'.split(''));
const TRANSPARENT = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u08D3-\u08FF]/;

type Joining = 'D' | 'R' | 'C' | 'U';
function joiningOf(ch: string): Joining {
  if (JOIN_CAUSING.has(ch)) return 'C';
  if (NON_JOINING.has(ch)) return 'U';
  if (RIGHT_JOINING.has(ch)) return 'R';
  const c = ch.charCodeAt(0);
  if ((c >= 0x0620 && c <= 0x064a) || (c >= 0x066e && c <= 0x06d3) || (c >= 0x06fa && c <= 0x06ff) || (c >= 0x0750 && c <= 0x077f)) return 'D';
  return 'U';
}

/** The last letter of `text` (marks skipped), or null. */
function lastLetter(text: string): string | null {
  for (let i = text.length - 1; i >= 0; i--) if (!TRANSPARENT.test(text[i])) return text[i];
  return null;
}
function firstLetter(text: string): string | null {
  for (let i = 0; i < text.length; i++) if (!TRANSPARENT.test(text[i])) return text[i];
  return null;
}

const ZWJ = '\u200D';

/**
 * Keeps a word joined across its coloured pieces. Android shapes each differently styled piece of a word on its own,
 * so a letter at the edge of a piece would take its isolated or final form and the word would break apart. Where the
 * two letters meeting at a cut join each other, a zero-width joiner goes at the end of the first piece and the start
 * of the next: each piece is then shaped as part of a joined word, and the joiner itself draws nothing.
 */
export function bridgeJoins(pieces: TajweedPiece[]): TajweedPiece[] {
  if (pieces.length < 2) return pieces;
  const out = pieces.map((p) => ({ ...p }));
  for (let i = 0; i < out.length - 1; i++) {
    const a = lastLetter(out[i].text);
    const b = firstLetter(out[i + 1].text);
    if (!a || !b) continue;
    const ja = joiningOf(a);
    const jb = joiningOf(b);
    if ((ja === 'D' || ja === 'C') && (jb === 'D' || jb === 'R' || jb === 'C')) {
      out[i].text += ZWJ;
      out[i + 1].text = ZWJ + out[i + 1].text;
    }
  }
  return out;
}

/** Start of each whitespace-separated piece of `words`, found in order in `verse` (−1 where it isn't found). */
export function wordOffsets(verse: string, words: readonly string[]): number[] {
  const out: number[] = [];
  let cursor = 0;
  for (const w of words) {
    const at = verse.indexOf(w, cursor);
    out.push(at);
    if (at >= 0) cursor = at + w.length;
  }
  return out;
}

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const x = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0');
  return `#${x(f(0))}${x(f(8))}${x(f(4))}`;
}

/**
 * The printed colour on light paper; on a dark page the same hue made light enough to read
 * (lightness at least 62%, saturation kept).
 */
export function tajweedColor(hex: string, dark: boolean): string {
  if (!dark || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const [h, s, l] = hexToHsl(hex);
  return l >= 0.62 ? hex : hslToHex(h, Math.min(1, s * 0.95), 0.62 + (l * 0.1));
}

/** One glyph cluster of a drawn word (positions from scripts/measure-tajweed.mjs). */
export interface WordCluster {
  /** First character of the cluster, relative to the word. */
  c: number;
  /** Characters the cluster covers. */
  n: number;
  /** Left and right edge, in thousandths of the word's advance width from the left. */
  l: number;
  r: number;
}

/** Clusters of each coloured word of a verse, by "start.len" of the word in the verse text. */
export type WordShapes = Map<string, WordCluster[]>;

export function decodeShapes(raw: string | null | undefined): WordShapes {
  const out: WordShapes = new Map();
  if (!raw) return out;
  for (const word of raw.split('|')) {
    const colon = word.indexOf(':');
    if (colon < 0) continue;
    const list: WordCluster[] = [];
    for (const part of word.slice(colon + 1).split(',')) {
      const [c, n, l, r] = part.split('.').map(Number);
      if ([c, n, l, r].every(Number.isFinite) && r > l) list.push({ c, n, l, r });
    }
    out.set(word.slice(0, colon), list);
  }
  return out;
}

/** A coloured stretch of a word: left and right edge in thousandths of its width (from the left), and its legend. */
export interface TajweedClip {
  l: number;
  r: number;
  legend: number;
}

/**
 * The coloured stretches of a word drawn whole: each cluster that a run covers takes that run's colour, and
 * neighbouring clusters of one colour merge into one stretch. Null when the word's positions are unknown (the
 * caller then colours with nested text); an empty list when nothing in it is coloured.
 */
export function tajweedClips(text: string, offset: number, runs: readonly TajweedRun[], shapes: WordShapes | undefined): TajweedClip[] | null {
  const end = offset + text.length;
  const hits = runs.filter((r) => r.start < end && r.end > offset);
  if (!hits.length) return [];
  const clusters = shapes?.get(`${offset}.${text.length}`);
  if (!clusters) return null;
  const coloured: TajweedClip[] = [];
  for (const k of clusters) {
    const s = offset + k.c;
    const e = s + k.n;
    // The run covering most of the cluster's characters wins (a ligature can hold letters of two rulings).
    let best: TajweedRun | null = null;
    let most = 0;
    for (const r of hits) {
      const overlap = Math.min(e, r.end) - Math.max(s, r.start);
      if (overlap > most) {
        most = overlap;
        best = r;
      }
    }
    if (best) coloured.push({ l: k.l, r: k.r, legend: best.legend });
  }
  coloured.sort((a, b) => a.l - b.l);
  const merged: TajweedClip[] = [];
  for (const c of coloured) {
    const last = merged[merged.length - 1];
    if (last && last.legend === c.legend && c.l - last.r <= 2) last.r = Math.max(last.r, c.r);
    else merged.push({ ...c });
  }
  return merged;
}

/** For each colour (legend index) of a scheme, the verses where it appears, in colour order: the passage's tajweed checklist. */
export function legendRefs(runsByAyah: ReadonlyMap<number, readonly TajweedRun[]>): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const [ayahId, runs] of runsByAyah) {
    for (const r of runs) {
      const list = out.get(r.legend) ?? [];
      if (!list.includes(ayahId)) list.push(ayahId);
      out.set(r.legend, list);
    }
  }
  return new Map([...out].sort((a, b) => a[0] - b[0]));
}
