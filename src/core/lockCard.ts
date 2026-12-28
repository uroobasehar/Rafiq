/**
 * The "Ayah card" widget for the lock screen: which verse it shows and at what sizes, so the whole verse and its
 * translation are readable at a glance without unlocking, and nothing is cut off with "…".
 *
 * Widths are estimated from the text length with per-character advances measured with HarfBuzz on the verses of the
 * hourly pool (95th percentile, in em): KFGQPC Hafs 0.215, Noto Nastaliq Urdu 0.39, Plus Jakarta Sans 0.5.
 * Line heights are the fonts' own (hhea ascent + descent): Hafs 1.76 em, Nastaliq 2.5 em; English is drawn at 1.4 em.
 */

export type LockLang = 'en' | 'ur';

export interface LockAyah {
  s: number;
  a: number;
  /** Arabic in the Hafs font's encoding. */
  ar: string;
  en: string;
  ur: string;
  /** Surah name, transliterated and in Arabic, for the card's header. */
  n: string;
  na: string;
}

export interface LockLayout {
  arSize: number;
  trSize: number;
  arLines: number;
  trLines: number;
}

const EM = { ar: 0.215, ur: 0.39, en: 0.5 } as const;
const LINE = { ar: 1.76, ur: 2.5, en: 1.4 } as const;
/**
 * Room for marks above a block (padding inside the text view), in em: the first line of an Android text view only
 * reaches the font's bounding box (Hafs 1.16 em, Nastaliq 1.81 em above the baseline) while marks reach 1.22 / 2.3 em.
 * Below the last line the view already keeps the bounding box (Nastaliq 1.38 em), so no padding is needed there.
 */
export const INK_PAD = { ar: { top: 0.12, bottom: 0.04 }, ur: { top: 0.5, bottom: 0 }, en: { top: 0, bottom: 0 } } as const;
/** What the font's bounding box adds to a block's height beyond its lines, in em (Android's font padding). */
const FONT_PAD = { ar: 0.05, ur: 0.7, en: 0.25 } as const;
/** Card padding, header line and gaps, in dp. */
export const CARD = { pad: 14, header: 17, gap: 6 } as const;

/** Lines a text of `chars` characters needs at `size` in a column `width` wide (with some room for word wrap). */
function linesFor(chars: number, em: number, size: number, width: number): number {
  return Math.max(1, Math.ceil((chars * em * size * 1.12) / Math.max(1, width)));
}

function blockHeight(kind: 'ar' | LockLang, lines: number, size: number): number {
  return lines * LINE[kind] * size + (INK_PAD[kind].top + INK_PAD[kind].bottom + FONT_PAD[kind]) * size;
}

/** The largest sizes at which the verse and its translation both fit a card of `width` × `height` dp, or null. */
export function lockLayout(item: { ar: string; tr: string }, lang: LockLang, width: number, height: number, minArSize = 14): LockLayout | null {
  const textW = width - 2 * CARD.pad;
  const room = height - 2 * CARD.pad - CARD.header - 2 * CARD.gap;
  if (textW <= 40 || room <= 30) return null;
  const trMax = lang === 'ur' ? 15 : 14;
  for (let k = 0; k <= 12; k++) {
    const arSize = 24 - k;
    const trSize = Math.max(11, trMax - Math.floor(k / 2));
    if (arSize < minArSize) break;
    const arLines = linesFor(item.ar.length, EM.ar, arSize, textW);
    const trLines = item.tr ? linesFor(item.tr.length, EM[lang], trSize, textW) : 0;
    const h = blockHeight('ar', arLines, arSize) + (trLines ? blockHeight(lang, trLines, trSize) : 0);
    if (h <= room) return { arSize, trSize, arLines, trLines };
  }
  return null;
}

/**
 * The verse for this hour: the pool is narrowed to the verses that fit the card whole at a comfortable size (at
 * least six, else any that fit, else the six shortest), and the hour picks one, so the card changes every hour and never shows a cut verse.
 */
export function pickLockAyah(pool: LockAyah[], lang: LockLang, width: number, height: number, hour: number): { item: LockAyah; layout: LockLayout } | null {
  if (!pool.length) return null;
  const trOf = (x: LockAyah) => (lang === 'ur' ? x.ur : x.en);
  // Verses that fit at a comfortable size (Arabic 17 and up) first; on a very small card, any that fit.
  let fits = pool.filter((x) => lockLayout({ ar: x.ar, tr: trOf(x) }, lang, width, height, 17));
  if (fits.length < 6) fits = pool.filter((x) => lockLayout({ ar: x.ar, tr: trOf(x) }, lang, width, height));
  if (fits.length < 6) {
    fits = [...pool].sort((p, q) => p.ar.length + trOf(p).length - (q.ar.length + trOf(q).length)).slice(0, 6);
  }
  const item = fits[((hour % fits.length) + fits.length) % fits.length];
  const layout = lockLayout({ ar: item.ar, tr: trOf(item) }, lang, width, height) ?? { arSize: 14, trSize: 11, arLines: 4, trLines: 5 };
  return { item, layout };
}

/** Heights offered for the card, in dp (0 = the widget's whole height). */
export const LOCK_HEIGHTS = [0, 130, 170, 210, 250] as const;

/** The card's height inside a widget `frame` dp high: the chosen height, never taller than the widget. */
export function lockCardHeight(chosen: number | undefined, frame: number): number {
  return chosen && chosen > 0 ? Math.min(chosen, frame) : frame;
}

/** The number that picks the verse: the local hour, or the local day for a card that changes once a day. */
export function lockTurn(hour: number, every: 'hour' | 'day' | undefined): number {
  return every === 'day' ? Math.floor(hour / 24) : hour;
}

/** The card's translation: its own setting, else the default for ayah cards, else the app's language. */
export function resolveLockLang(own: 'auto' | LockLang | undefined, cards: 'auto' | LockLang | undefined, appLang: string | undefined): LockLang {
  if (own === 'en' || own === 'ur') return own;
  if (cards === 'en' || cards === 'ur') return cards;
  return appLang === 'ur' ? 'ur' : 'en';
}
