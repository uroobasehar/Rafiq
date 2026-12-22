/**
 * Hifz planning: the order surahs are memorised in, today's sabaq (new lesson), sabqi (revision of the most recent
 * pages) and manzil (rotating revision of everything older), and how a revision changes a page's strength.
 * Pure functions; the repository feeds them the verses, the memorised set and the revision dates.
 */

export type HifzKind = 'sabaq' | 'sabqi' | 'manzil' | 'test';
/** forward = al-Fatihah → an-Nas; reverse = an-Nas back to al-Fatihah, surah by surah (common for children). */
export type HifzOrder = 'forward' | 'reverse';
export type SabaqUnit = 'lines' | 'ayahs' | 'pages';

export interface HifzPlan {
  enabled: boolean;
  order: HifzOrder;
  /** Begin new memorisation at this surah (then continue in the chosen order). */
  startSurah: number;
  sabaqUnit: SabaqUnit;
  sabaqAmount: number;
  /** How many of the most recently memorised pages count as sabqi. */
  sabqiWindow: number;
  sabqiPerDay: number;
  manzilPerDay: number;
  /** Seven characters, Sunday first: 1 = a hifz day. */
  days: string;
  /** Reminder spec as in the planner ("@fajr+30", "06:00") or null. */
  reminder: string | null;
  /** Recognise speech on the phone only (needs the offline Arabic model). */
  onDeviceOnly: boolean;
  /** Hide the text while testing and reveal each word once it is recited. */
  hideText: boolean;
}

export const DEFAULT_HIFZ_PLAN: HifzPlan = {
  enabled: false,
  order: 'reverse',
  startSurah: 114,
  sabaqUnit: 'lines',
  sabaqAmount: 5,
  sabqiWindow: 20,
  sabqiPerDay: 5,
  manzilPerDay: 10,
  days: '1111111',
  reminder: '@fajr+30',
  onDeviceOnly: false,
  hideText: true,
};

/** Surahs in the order they are memorised, starting at `start`. */
export function surahOrder(order: HifzOrder, start: number): number[] {
  const s = Math.min(114, Math.max(1, Math.round(start)));
  const out: number[] = [];
  if (order === 'forward') {
    for (let k = s; k <= 114; k++) out.push(k);
    for (let k = 1; k < s; k++) out.push(k);
  } else {
    for (let k = s; k >= 1; k--) out.push(k);
    for (let k = 114; k > s; k--) out.push(k);
  }
  return out;
}

export interface VerseRef {
  id: number;
  surah: number;
  ayah: number;
}

/** The first verse not yet memorised, following the plan's order; null when the whole Quran is memorised. */
export function nextUnmemorised(bySurah: Map<number, VerseRef[]>, memorised: Set<number>, order: HifzOrder, start: number): VerseRef | null {
  for (const s of surahOrder(order, start)) {
    for (const v of bySurah.get(s) ?? []) if (!memorised.has(v.id)) return v;
  }
  return null;
}

export interface LineRef {
  firstWord: number;
  lastWord: number;
}

/**
 * Today's new lesson: from `first` onwards within its surah, as many verses as the amount allows. For lines and
 * pages, the lesson ends with the last verse that finishes within those lines (always at least one verse).
 * `lines` are the printed lines from the one holding `first`'s first word, in order.
 */
export function sabaqRange(
  surahVerses: (VerseRef & { wid: number; wcount: number })[],
  first: VerseRef,
  unit: SabaqUnit,
  amount: number,
  lines: LineRef[],
  linesPerPage: number,
): { firstId: number; lastId: number } {
  const from = surahVerses.findIndex((v) => v.id === first.id);
  if (from < 0) return { firstId: first.id, lastId: first.id };
  let last = from;
  if (unit === 'ayahs') {
    last = Math.min(surahVerses.length - 1, from + Math.max(1, Math.round(amount)) - 1);
  } else {
    const count = Math.max(1, Math.round(unit === 'pages' ? amount * linesPerPage : amount));
    const end = lines[Math.min(lines.length, count) - 1]?.lastWord ?? Infinity;
    for (let k = from; k < surahVerses.length; k++) {
      const v = surahVerses[k];
      // the verse number is the last "word" of a verse
      if (v.wid + v.wcount - 1 <= end) last = k;
      else break;
    }
  }
  return { firstId: surahVerses[from].id, lastId: surahVerses[last].id };
}

export interface PageState {
  page: number;
  /** Earliest last-revision date of the memorised verses on the page (null = never revised). */
  lastReview: string | null;
  /** Latest date a verse on the page was memorised. */
  memorisedAt: string;
  strength: number;
  /** All memorised verses on the page were revised today. */
  doneToday: boolean;
}

/** The sabqi window: the most recently memorised pages, newest first, leaving out pages learnt only today. */
export function sabqiWindow(pages: PageState[], windowPages: number, today: string): PageState[] {
  return pages
    .filter((p) => p.memorisedAt < today)
    .sort((a, b) => (a.memorisedAt === b.memorisedAt ? b.page - a.page : a.memorisedAt < b.memorisedAt ? 1 : -1))
    .slice(0, Math.max(0, windowPages));
}

/**
 * Pages to revise today from a set: begins at the page revised longest ago (never-revised first, weakest on a tie)
 * and continues with the following pages in Mushaf order, so a manzil is read as one continuous portion.
 * Pages already revised today stay in the list (so the day's portion doesn't move) but are marked done.
 */
export function rotation(pages: PageState[], perDay: number, today: string): PageState[] {
  const n = Math.max(0, Math.round(perDay));
  if (n === 0 || pages.length === 0) return [];
  const doneToday = pages.filter((p) => p.lastReview === today);
  const due = pages.filter((p) => p.lastReview !== today);
  if (doneToday.length >= n || due.length === 0) return doneToday.sort((a, b) => a.page - b.page).slice(0, n);
  const byPage = due.slice().sort((a, b) => a.page - b.page);
  const anchor = due
    .slice()
    .sort((a, b) => {
      const la = a.lastReview ?? '';
      const lb = b.lastReview ?? '';
      if (la !== lb) return la < lb ? -1 : 1;
      if (a.strength !== b.strength) return a.strength - b.strength;
      return a.page - b.page;
    })[0];
  const want = n - doneToday.length;
  const start = byPage.indexOf(anchor);
  const picked: PageState[] = [];
  for (let k = 0; k < byPage.length && picked.length < want; k++) picked.push(byPage[(start + k) % byPage.length]);
  return [...doneToday, ...picked].sort((a, b) => a.page - b.page);
}

/** How a revision with `mistakes` mistakes over `words` words changes a verse's strength (0–1). */
export function nextStrength(prev: number, mistakes: number, words: number): number {
  const rate = words > 0 ? mistakes / words : 0;
  const quality = mistakes === 0 ? 1 : rate <= 0.02 ? 0.75 : rate <= 0.05 ? 0.45 : 0.15;
  return Math.round((0.6 * prev + 0.4 * quality) * 1000) / 1000;
}

/** Whether a date is a hifz day in the plan. */
export function isHifzDay(plan: Pick<HifzPlan, 'days'>, weekday: number): boolean {
  return plan.days[weekday] !== '0';
}

/** Expected completion date at the recent pace (words per day), or null if there's no pace yet. */
export function finishEstimate(remainingWords: number, wordsLast28Days: number, today: Date): Date | null {
  if (remainingWords <= 0) return today;
  if (wordsLast28Days <= 0) return null;
  const days = Math.ceil(remainingWords / (wordsLast28Days / 28));
  return new Date(today.getTime() + days * 86400000);
}
