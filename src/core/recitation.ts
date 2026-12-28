/**
 * Checks a recitation against the Quran text, word by word.
 *
 * The phone's speech service returns plain Arabic in standard (imla'i) spelling without vowel marks, while the
 * Mushaf is in Uthmani script, so every displayed word carries matching keys: its Tanzil Simple spelling (aligned
 * word-for-word with the Uthmani text) and a normalised form of the Uthmani word itself. A recitation is aligned
 * to the expected words with a dynamic-programming alignment that knows about skipped, wrong, extra and repeated
 * words, words the recogniser splits or joins ("يا أيها" for "يَـٰٓأَيُّهَا") and the spelled-out opening letters
 * ("ألف لام ميم" for "الٓمٓ").
 *
 * It finds word-level mistakes, and letters said from the wrong place (a heavy letter said light, ص as س; ع as a
 * plain alif…) when the recogniser writes what it heard. Vowels (i'rab), lengths (madd) and ghunnah are not in the
 * recogniser's text, so they cannot be checked from it.
 */
import { splitWords } from './mushafLayout';

// ───────────────────────── Normalisation

const ALEFS = /[\u0622\u0623\u0625\u0671\u0672\u0673]/g;
const MARKS = /[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u08D3-\u08FF\u0640]/g;
const NON_LETTERS = /[^\u0621-\u064A]/g;

/**
 * Letters only, in one canonical spelling: Uthmani conventions are mapped to standard ones (و + dagger alif → ا as in
 * الصلوٰة, dagger alif → ا, small yeh/noon → letters), alef and hamza forms are unified, ة → ه, ى → ي.
 */
export function normalizeArabic(input: string): string {
  return input
    .replace(/\u0648\u0670/g, '\u0627') // صلوٰة → صلاة
    .replace(/\u0649\u0670/g, '\u0649') // موسىٰ
    .replace(/\u06E7/g, '\u064A') // small high yeh: إبرٰهـۧم → إبراهيم
    .replace(/\u06E8/g, '\u0646') // small high noon: نـۨجي → ننجي
    .replace(/\u0670/g, '\u0627') // dagger alif
    .replace(ALEFS, '\u0627')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0621\u0654\u0655]/g, '')
    .replace(MARKS, '')
    .replace(NON_LETTERS, '');
}

/** Splits recogniser output (or any Arabic text) into normalised word tokens. */
export function tokenize(text: string): string[] {
  return text
    .split(/[\s\u060C\u061B\u061F.,!?؛،]+/)
    .map(normalizeArabic)
    .filter(Boolean);
}

// ───────────────────────── Word similarity

/** Letters that recognisers (and learners) confuse; a swap between them costs half. */
const NEAR: string[] = ['سص', 'تط', 'دض', 'ذزظ', 'كق', 'هح', 'اع', 'ثس', 'غخ'];
const BASE = 0x0620;
const SPAN = 0x064b - BASE;
const NEAR_TABLE = new Uint8Array(SPAN * SPAN);
for (const g of NEAR) {
  for (const a of g) for (const b of g) if (a !== b) NEAR_TABLE[(a.charCodeAt(0) - BASE) * SPAN + (b.charCodeAt(0) - BASE)] = 1;
}
const ALEF = 0x0627;
const WAW = 0x0648;
const YEH = 0x064a;
const indel = (c: number) => (c === ALEF ? 0.5 : c === WAW || c === YEH ? 0.75 : 1);
const subst = (a: number, b: number) => {
  if (a === b) return 0;
  const x = a - BASE;
  const y = b - BASE;
  return x >= 0 && y >= 0 && x < SPAN && y < SPAN && NEAR_TABLE[x * SPAN + y] ? 0.5 : 1;
};

let rowA = new Float64Array(32);
let rowB = new Float64Array(32);

/** Weighted edit distance: alef/waw/yeh insertions and near-letter swaps are cheap. */
export function editCost(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (rowA.length <= n) {
    rowA = new Float64Array(n * 2 + 2);
    rowB = new Float64Array(n * 2 + 2);
  }
  let prev = rowA;
  let cur = rowB;
  prev[0] = 0;
  for (let j = 1; j <= n; j++) prev[j] = prev[j - 1] + indel(b.charCodeAt(j - 1));
  for (let i = 1; i <= m; i++) {
    const ca = a.charCodeAt(i - 1);
    const del = indel(ca);
    cur[0] = prev[0] + del;
    for (let j = 1; j <= n; j++) {
      const cb = b.charCodeAt(j - 1);
      const x = prev[j - 1] + subst(ca, cb);
      const y = prev[j] + del;
      const z = cur[j - 1] + indel(cb);
      cur[j] = x < y ? (x < z ? x : z) : y < z ? y : z;
    }
    const t = prev;
    prev = cur;
    cur = t;
  }
  return prev[n];
}

/** 1 = same word, 0 = unrelated. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const len = Math.max(a.length, b.length);
  if (len === 0) return 1;
  // Very different lengths can't be the same word; skip the full comparison.
  if (Math.abs(a.length - b.length) * 2 > len + 2) return Math.max(0, 1 - Math.abs(a.length - b.length) / len) * 0.5;
  return Math.max(0, 1 - editCost(a, b) / len);
}

/** How close a heard word must be to count as correct: exact for very short words, a little slack for longer ones. */
export function acceptThreshold(len: number): number {
  // Short words must match exactly (قل / قال are different words); longer ones allow a letter's slack.
  return len <= 3 ? 0.99 : len <= 5 ? 0.85 : 0.78;
}

// ───────────────────────── Letters said from the wrong place

/** Letters that are heavy (tafkhim) — said with the back of the tongue raised. */
const HEAVY = new Set(['ص', 'ض', 'ط', 'ظ', 'ق', 'غ', 'خ']);

/** What a slip is about, by the letter that should have been said. */
export type SlipKind = 'heavy' | 'light' | 'tha' | 'thaal' | 'zay' | 'seen' | 'haa' | 'ha' | 'ain' | 'hamza' | 'ghain' | 'khaa';

export interface LetterSlip {
  /** The letter the verse has. */
  want: string;
  /** The letter heard instead. */
  got: string;
  kind: SlipKind;
}

function slipKind(want: string, got: string): SlipKind {
  if (HEAVY.has(want) && !HEAVY.has(got)) return 'heavy';
  if (!HEAVY.has(want) && HEAVY.has(got)) return 'light';
  switch (want) {
    case 'ث':
      return 'tha';
    case 'ذ':
      return 'thaal';
    case 'ز':
      return 'zay';
    case 'س':
      return 'seen';
    case 'ح':
      return 'haa';
    case 'ه':
      return 'ha';
    case 'ع':
      return 'ain';
    case 'ا':
      return 'hamza';
    case 'غ':
      return 'ghain';
    case 'خ':
      return 'khaa';
    default:
      return HEAVY.has(want) ? 'heavy' : 'light';
  }
}

/** Letter-by-letter alignment of `a` (expected) and `b` (heard): the near-letter swaps, and whether anything else differs. */
function letterSwaps(a: string, b: string): { swaps: [string, string][]; other: number } {
  const m = a.length;
  const n = b.length;
  const D: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 1; i <= m; i++) D[i][0] = D[i - 1][0] + indel(a.charCodeAt(i - 1));
  for (let j = 1; j <= n; j++) D[0][j] = D[0][j - 1] + indel(b.charCodeAt(j - 1));
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      D[i][j] = Math.min(D[i - 1][j - 1] + subst(a.charCodeAt(i - 1), b.charCodeAt(j - 1)), D[i - 1][j] + indel(a.charCodeAt(i - 1)), D[i][j - 1] + indel(b.charCodeAt(j - 1)));
  const swaps: [string, string][] = [];
  let other = 0;
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + subst(a.charCodeAt(i - 1), b.charCodeAt(j - 1)))) < 1e-9) {
      const c = subst(a.charCodeAt(i - 1), b.charCodeAt(j - 1));
      if (c === 0.5) swaps.push([a[i - 1], b[j - 1]]);
      else if (c > 0) other++;
      i--;
      j--;
    } else if (i > 0 && Math.abs(D[i][j] - (D[i - 1][j] + indel(a.charCodeAt(i - 1)))) < 1e-9) {
      // A long vowel written or not (alif, waw, yeh) is spelling, not a slip; ع dropped is ع said as a hamza.
      if (a[i - 1] === 'ع') swaps.push(['ع', 'ء']);
      else if (indel(a.charCodeAt(i - 1)) === 1) other++;
      i--;
    } else {
      if (indel(b.charCodeAt(j - 1)) === 1) other++;
      j--;
    }
  }
  return { swaps: swaps.reverse(), other };
}

/**
 * Letters of a word said from the wrong place, from what the recogniser wrote: only when the rest of the word was
 * said right, so a different word is a word mistake, not a letter one. Recognisers often write the word they
 * expect, so some slips go unheard; a slip reported is one they did hear.
 */
export function letterSlips(w: ExpectedWord, heard: string): LetterSlip[] {
  const got = tokenize(heard).join('');
  if (!got) return [];
  let best: { swaps: [string, string][]; other: number } | null = null;
  for (const f of w.forms) {
    const want = f.join('');
    if (want === got) return [];
    const r = letterSwaps(want, got);
    if (!best || r.other < best.other || (r.other === best.other && r.swaps.length < best.swaps.length)) best = r;
  }
  if (!best || best.other > 0) return [];
  return best.swaps.map(([want, g]) => ({ want, got: g, kind: slipKind(want, g) }));
}

// ───────────────────────── Expected words

/** How each opening-letter word sounds when its letters are named. */
const LETTER_NAMES: Record<string, string[][]> = {
  الم: [['الف', 'لام', 'ميم']],
  المص: [['الف', 'لام', 'ميم', 'صاد']],
  الر: [['الف', 'لام', 'را']],
  المر: [['الف', 'لام', 'ميم', 'را']],
  كهيعص: [['كاف', 'ها', 'يا', 'عين', 'صاد']],
  طه: [['طا', 'ها']],
  طسم: [['طا', 'سين', 'ميم']],
  طس: [['طا', 'سين']],
  يس: [['يا', 'سين']],
  ص: [['صاد']],
  حم: [['حا', 'ميم']],
  عسق: [['عين', 'سين', 'قاف']],
  ق: [['قاف']],
  ن: [['نون']],
};

export interface ExpectedWord {
  /** Global QUL word id (verse numbers count as words, so these skip one id per verse). */
  wordId: number;
  ayahId: number;
  surah: number;
  ayah: number;
  /** Index of the word within its verse (0-based). */
  index: number;
  /** The Uthmani word as displayed. */
  text: string;
  /** Accepted spoken forms, each a sequence of normalised tokens. */
  forms: string[][];
}

export interface RecitationVerse {
  id: number;
  surah: number;
  ayah: number;
  /** Uthmani text */
  text: string;
  /** Tanzil Simple text of the same verse */
  simple: string;
  wid: number;
}

const BISMILLAH_KEYS = ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'].map((w) => normalizeArabic(w));

/** Splits the Simple text into words, dropping pause marks and the bismillah Tanzil prefixes to surah openings. */
export function simpleWords(simple: string, surah: number, ayah: number): string[] {
  let words = simple.split(/\s+/).filter((w) => normalizeArabic(w).length > 0);
  if (ayah === 1 && surah !== 1 && surah !== 9 && words.length > 4 && BISMILLAH_KEYS.every((k, i) => normalizeArabic(words[i]) === k)) {
    words = words.slice(4);
  }
  return words;
}

/**
 * Pairs each Uthmani word with its Simple-spelling word(s). Almost all pairs are one-to-one; vocatives are one
 * Uthmani word but two Simple words (يَـٰٓأَيُّهَا / يَا أَيُّهَا). Returns, per Uthmani word, the normalised Simple tokens.
 */
export function alignSpellings(uthmani: string[], simple: string[]): string[][] {
  const U = uthmani.map(normalizeArabic);
  const S = simple.map(normalizeArabic);
  const n = U.length;
  const m = S.length;
  const INF = 1e9;
  const D: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(INF));
  const B: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  D[0][0] = 0;
  // Spellings line up almost one-to-one, so only a narrow band around the diagonal needs checking.
  const band = 4 + Math.abs(n - m);
  for (let i = 0; i <= n; i++) {
    for (let j = Math.max(0, i - band); j <= Math.min(m, i + band); j++) {
      const d = D[i][j];
      if (d >= INF) continue;
      const relax = (ni: number, nj: number, c: number, kind: number) => {
        if (d + c < D[ni][nj]) {
          D[ni][nj] = d + c;
          B[ni][nj] = kind;
        }
      };
      if (i < n && j < m) relax(i + 1, j + 1, 1 - similarity(U[i], S[j]), 1);
      if (i < n && j + 1 < m) relax(i + 1, j + 2, 1 - similarity(U[i], S[j] + S[j + 1]) + 0.1, 2);
      if (i + 1 < n && j < m) relax(i + 2, j + 1, 1 - similarity(U[i] + U[i + 1], S[j]) + 0.1, 3);
      if (i < n) relax(i + 1, j, 1.5, 4);
      if (j < m) relax(i, j + 1, 1.5, 5);
    }
  }
  const out: string[][] = U.map((u) => [u]);
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const k = B[i][j];
    if (k === 1) {
      out[i - 1] = [S[j - 1]];
      i--;
      j--;
    } else if (k === 2) {
      out[i - 1] = [S[j - 2], S[j - 1]];
      i--;
      j -= 2;
    } else if (k === 3) {
      // Two Uthmani words written as one: keep each word's own form.
      i -= 2;
      j--;
    } else if (k === 4) i--;
    else j--;
  }
  return out;
}

/** The expected words for a run of verses, with every spoken form each word accepts. */
export function expectedWords(verses: RecitationVerse[]): ExpectedWord[] {
  const out: ExpectedWord[] = [];
  for (const v of verses) {
    const words = splitWords(v.text);
    const spellings = alignSpellings(words, simpleWords(v.simple, v.surah, v.ayah));
    words.forEach((w, index) => {
      const own = normalizeArabic(w);
      const forms: string[][] = [];
      const add = (f: string[]) => {
        if (f.length && f.every(Boolean) && !forms.some((x) => x.join(' ') === f.join(' '))) forms.push(f);
      };
      add(spellings[index]);
      add([own]);
      if (index === 0) for (const f of LETTER_NAMES[own] ?? []) add(f);
      out.push({ wordId: v.wid + index, ayahId: v.id, surah: v.surah, ayah: v.ayah, index, text: w, forms });
    });
  }
  return out;
}

// ───────────────────────── Alignment

export type WordStatus = 'pending' | 'correct' | 'wrong' | 'skipped';

export interface Extra {
  /** The extra word comes after this expected word index (-1 = before the first). */
  after: number;
  heard: string;
  /** repeat = the reciter went back over words already said (not a mistake); extra = a word that isn't there */
  kind: 'extra' | 'repeat';
}

export interface AlignResult {
  status: WordStatus[];
  /** What was heard in place of a wrong word. */
  heard: (string | null)[];
  /** What was heard for each word reached, right or wrong (for the letter check). */
  said: (string | null)[];
  extras: Extra[];
  /** Index of the next word to recite (the first one after the last word reached). */
  position: number;
  /** For each word reached, how many heard tokens had been used once it was done. */
  endToken: number[];
}

const PREAMBLE_SET = new Set(['اعوذ', 'بالله', 'من', 'الشيطان', 'الرجيم', 'بسم', 'الله', 'الرحمن', 'الرحيم']);

function formCost(form: string[], tokens: string[]): number {
  // Token by token, or the whole form against the tokens joined (the recogniser split or joined words).
  let best = Infinity;
  if (form.length === tokens.length) {
    let c = 0;
    for (let k = 0; k < form.length; k++) {
      const s = similarity(form[k], tokens[k]);
      c += s >= acceptThreshold(form[k].length) ? 0 : 1 - s;
    }
    best = c / form.length;
  }
  const a = form.join('');
  const b = tokens.join('');
  const s = similarity(a, b);
  best = Math.min(best, s >= acceptThreshold(a.length) ? 0 : 1 - s);
  return best;
}

export type CostCache = Map<number, Map<string, number>>;

/** Cost of hearing `tokens` for expected word `w`: 0 = correct, up to 1 = completely different. */
function wordCost(w: ExpectedWord, tokens: string[], cache: CostCache): number {
  let inner = cache.get(w.wordId);
  if (!inner) {
    inner = new Map();
    cache.set(w.wordId, inner);
  }
  const key = tokens.length === 1 ? tokens[0] : tokens.join(' ');
  const hit = inner.get(key);
  if (hit !== undefined) return hit;
  let best = 1;
  for (const f of w.forms) best = Math.min(best, formCost(f, tokens));
  inner.set(key, best);
  return best;
}

/**
 * Whether a heard word is one of the nearby words: going back over a phrase (or starting it again) is not a mistake.
 */
function isRepeat(token: string, expected: ExpectedWord[], at: number): boolean {
  for (let k = Math.max(0, at - 12); k < Math.min(expected.length, at + 8); k++) {
    if (expected[k].forms.some((f) => f.some((t) => similarity(t, token) >= acceptThreshold(t.length)))) return true;
  }
  return false;
}

/** Two expected words as the recogniser might write them run together. */
const joinedWord = (a: ExpectedWord, b: ExpectedWord): ExpectedWord => ({ ...a, wordId: -a.wordId, forms: [[a.forms[0].join('') + b.forms[0].join('')]] });

/** A ta'awwudh or basmala said before the passage or before a surah's first verse costs nothing. */
const preambleAllowed = (expected: ExpectedWord[], i: number) => i === 0 || (expected[i] && expected[i].ayah === 1 && expected[i].index === 0);

/**
 * Aligns heard tokens (already normalised) to the expected words. Words after the last one reached are 'pending',
 * not skipped; a ta'awwudh/basmala before a surah and anything said after the final word cost nothing.
 */
export function alignRecitation(expected: ExpectedWord[], H: string[], cache: CostCache = new Map()): AlignResult {
  const n = expected.length;
  const m = H.length;
  const INF = 1e9;
  const W = m + 1;
  const D = new Float64Array((n + 1) * W).fill(INF);
  const B = new Uint8Array((n + 1) * W);
  // Longest and shortest written length of each word's forms, to skip merges that can't match.
  const lens = expected.map((w) => Math.max(...w.forms.map((f) => f.join('').length)));
  const minLens = expected.map((w) => Math.min(...w.forms.map((f) => f.join('').length)));
  const joined = expected.map((w, k) => (k + 1 < n ? joinedWord(w, expected[k + 1]) : null));
  const one: string[][] = H.map((t) => [t]);
  D[0] = 0;
  for (let i = 0; i <= n; i++) {
    const multi = i < n ? Math.max(...expected[i].forms.map((f) => f.length)) : 0;
    for (let j = 0; j <= m; j++) {
      const d = D[i * W + j];
      if (d >= INF) continue;
      const relax = (ni: number, nj: number, c: number, kind: number) => {
        const idx = ni * W + nj;
        if (d + c < D[idx]) {
          D[idx] = d + c;
          B[idx] = kind;
        }
      };
      if (i < n && j < m) relax(i + 1, j + 1, wordCost(expected[i], one[j], cache), 1);
      // A word heard as several tokens, or two words heard as one, only when they then match exactly:
      // otherwise a partial match would hide a skipped or extra word.
      if (i < n) {
        let joinedLen = H[j]?.length ?? 0;
        for (let k = 2; k <= Math.max(2, multi) && k <= 5 && j + k <= m; k++) {
          joinedLen += H[j + k - 1].length;
          if (joinedLen > lens[i] + 3 * k) break;
          if (joinedLen + 2 >= minLens[i] && wordCost(expected[i], H.slice(j, j + k), cache) === 0) relax(i + 1, j + k, 0.05, k);
        }
      }
      if (i + 1 < n && j < m && H[j].length + 2 >= minLens[i] + minLens[i + 1] && wordCost(joined[i]!, one[j], cache) === 0) relax(i + 2, j + 1, 0.05, 6);
      if (i < n) relax(i + 1, j, 1, 7); // skipped word
      if (j < m) relax(i, j + 1, i === n ? 0 : PREAMBLE_SET.has(H[j]) && preambleAllowed(expected, i) ? 0.01 : 0.9, 8); // extra word
    }
  }
  // The recitation may stop anywhere: pick the best number of words reached (more words on a tie).
  let bestI = 0;
  let best = INF;
  for (let i = 0; i <= n; i++) {
    const c = D[i * W + m];
    if (c < best - 1e-9 || Math.abs(c - best) < 1e-9) {
      best = c;
      bestI = i;
    }
  }
  const status: WordStatus[] = new Array<WordStatus>(n).fill('pending');
  const heard: (string | null)[] = new Array<string | null>(n).fill(null);
  const said: (string | null)[] = new Array<string | null>(n).fill(null);
  const endToken: number[] = new Array<number>(n).fill(0);
  const extras: Extra[] = [];
  let i = bestI;
  let j = m;
  while (i > 0 || j > 0) {
    const k = B[i * W + j];
    if (k >= 1 && k <= 5) {
      const toks = H.slice(j - k, j);
      const c = wordCost(expected[i - 1], toks, cache);
      status[i - 1] = c === 0 ? 'correct' : 'wrong';
      if (c !== 0) heard[i - 1] = toks.join(' ');
      said[i - 1] = toks.join(' ');
      endToken[i - 1] = j;
      i--;
      j -= k;
    } else if (k === 6) {
      status[i - 2] = 'correct';
      status[i - 1] = 'correct';
      endToken[i - 1] = j;
      endToken[i - 2] = j;
      i -= 2;
      j--;
    } else if (k === 7) {
      status[i - 1] = 'skipped';
      endToken[i - 1] = j;
      i--;
    } else if (k === 8) {
      if (i < n) {
        const t = H[j - 1];
        const free = PREAMBLE_SET.has(t) && preambleAllowed(expected, i);
        extras.push({ after: i - 1, heard: t, kind: free || isRepeat(t, expected, i) ? 'repeat' : 'extra' });
      }
      j--;
    } else break;
  }
  extras.reverse();
  return { status, heard, said, extras, position: bestI, endToken };
}

// ───────────────────────── Live tracking

export interface TrackerState extends AlignResult {
  counts: { correct: number; wrong: number; skipped: number; extra: number; reached: number };
}

/**
 * Follows a live recitation. Recognisers only append text (and may revise their last few words), so the words
 * already settled are frozen and each update aligns only the recent part, keeping updates fast for long passages.
 */
export class RecitationTracker {
  private cache: CostCache = new Map();
  private frozenE = 0; // expected words settled
  private frozenH = 0; // heard tokens settled
  private frozenTokens: string[] = [];
  private status: WordStatus[];
  private heard: (string | null)[];
  private said: (string | null)[];
  private extras: Extra[] = [];
  readonly expected: ExpectedWord[];

  constructor(expected: ExpectedWord[]) {
    this.expected = expected;
    this.status = new Array<WordStatus>(expected.length).fill('pending');
    this.heard = new Array<string | null>(expected.length).fill(null);
    this.said = new Array<string | null>(expected.length).fill(null);
  }

  /** Give the whole recognised text so far (all tokens, normalised or not). */
  update(text: string | string[]): TrackerState {
    const tokens = Array.isArray(text) ? text.map(normalizeArabic).filter(Boolean) : tokenize(text);
    // If the recogniser rewrote words we had settled, start over.
    for (let k = 0; k < this.frozenH; k++) {
      if (tokens[k] !== this.frozenTokens[k]) {
        this.reset();
        break;
      }
    }
    const tail = tokens.slice(this.frozenH);
    const windowEnd = Math.min(this.expected.length, this.frozenE + tail.length * 2 + 40);
    const part = this.expected.slice(this.frozenE, windowEnd);
    const r = alignRecitation(part, tail, this.cache);
    const status = this.status.slice();
    const heard = this.heard.slice();
    const said = this.said.slice();
    for (let k = 0; k < part.length; k++) {
      status[this.frozenE + k] = r.status[k];
      heard[this.frozenE + k] = r.heard[k];
      said[this.frozenE + k] = r.said[k];
    }
    const extras = [...this.extras, ...r.extras.map((x) => ({ ...x, after: x.after + this.frozenE }))];
    const position = this.frozenE + r.position;

    // Settle all but the last few words once enough has been said; later text can't change them any more.
    const p = r.position - 4;
    if (tail.length > 30 && p > 0) {
      for (let k = 0; k < p; k++) {
        this.status[this.frozenE + k] = r.status[k];
        this.heard[this.frozenE + k] = r.heard[k];
        this.said[this.frozenE + k] = r.said[k];
      }
      this.extras.push(...r.extras.filter((x) => x.after < p - 1).map((x) => ({ ...x, after: x.after + this.frozenE })));
      this.frozenE += p;
      this.frozenH += r.endToken[p - 1];
      this.frozenTokens = tokens.slice(0, this.frozenH);
    }
    return { status, heard, said, extras, position, endToken: [], counts: countStatuses(status, extras, position) };
  }

  reset() {
    this.frozenE = 0;
    this.frozenH = 0;
    this.frozenTokens = [];
    this.status.fill('pending');
    this.heard.fill(null);
    this.said.fill(null);
    this.extras = [];
  }
}

export function countStatuses(status: WordStatus[], extras: Extra[], position: number) {
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  for (let k = 0; k < position; k++) {
    if (status[k] === 'correct') correct++;
    else if (status[k] === 'wrong') wrong++;
    else if (status[k] === 'skipped') skipped++;
  }
  return { correct, wrong, skipped, extra: extras.filter((x) => x.kind === 'extra').length, reached: position };
}

// ───────────────────────── Scoring

export interface SessionScore {
  accuracy: number;
  mistakes: number;
  passed: boolean;
}

/**
 * A recitation passes when it reaches the end with at most one mistake per 25 words (two at least) and 95% of
 * words right. Extra words count half; hints count half.
 */
export function scoreSession(c: { correct: number; wrong: number; skipped: number; extra: number; hints: number }, total: number): SessionScore {
  const reached = c.correct + c.wrong + c.skipped;
  const mistakes = c.wrong + c.skipped + 0.5 * (c.extra + c.hints);
  const accuracy = total > 0 ? Math.max(0, (c.correct - 0.5 * c.hints) / total) : 0;
  const allowed = Math.max(2, Math.floor(total / 25));
  return { accuracy, mistakes, passed: reached >= total && mistakes <= allowed && accuracy >= 0.95 };
}
