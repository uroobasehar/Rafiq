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
