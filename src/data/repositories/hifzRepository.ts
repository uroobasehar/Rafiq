/**
 * Hifz data: which verses are memorised (and when), each verse's revision state, test sessions and the words
 * recited wrongly. Builds today's sabaq / sabqi / manzil from the plan and the chosen Mushaf layout.
 */
import {
  finishEstimate,
  nextStrength,
  nextUnmemorised,
  rotation,
  sabaqRange,
  sabqiWindow,
  type HifzKind,
  type HifzPlan,
  type PageState,
  type VerseRef,
} from '@/core/hifz';
import { surahGoalToday, type SurahGoal, type SurahGoalToday } from '@/core/hifzGoals';
import { LAYOUT_LINES, type LayoutId } from '@/core/mushafLayout';
import { addDays, type DateKey } from '@/core/time';
import { getAppDb, getQuranDb } from '../db/database';

/** Verse numbers are counted as words in the word ids; real words of the whole Quran: */
export const QURAN_WORDS = 83668 - 6236;
/** A date before any real memorisation date, for verses the user already knew before using the app. */
export const BEFORE_APP = '2000-01-01';

export interface VerseMeta extends VerseRef {
  juz: number;
  page: number;
  page16: number;
  wid: number;
  /** words including the verse number */
  wcount: number;
}

let verseCache: VerseMeta[] | null = null;
let bySurahCache: Map<number, VerseMeta[]> | null = null;

/** Light metadata for all 6,236 verses, loaded once. */
export async function getVerseIndex(): Promise<{ verses: VerseMeta[]; bySurah: Map<number, VerseMeta[]> }> {
  if (!verseCache || !bySurahCache) {
    const db = await getQuranDb();
    verseCache = await db.getAllAsync<VerseMeta>('SELECT id, surah, ayah, juz, page, page16, wid, wcount FROM ayahs ORDER BY id');
    bySurahCache = new Map();
    for (const v of verseCache) {
      const list = bySurahCache.get(v.surah) ?? [];
      list.push(v);
      bySurahCache.set(v.surah, list);
    }
  }
  return { verses: verseCache, bySurah: bySurahCache };
}

export interface HifzAyah {
  ayahId: number;
  memorizedAt: string | null;
  lastReview: string | null;
  strength: number;
  reviews: number;
  mistakes: number;
}

export async function getHifzAyahs(): Promise<Map<number, HifzAyah>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ ayah_id: number; memorized_at: string | null; last_review: string | null; strength: number; reviews: number; mistakes: number }>(
    'SELECT ayah_id, memorized_at, last_review, strength, reviews, mistakes FROM hifz_ayah',
  );
  return new Map(rows.map((r) => [r.ayah_id, { ayahId: r.ayah_id, memorizedAt: r.memorized_at, lastReview: r.last_review, strength: r.strength, reviews: r.reviews, mistakes: r.mistakes }]));
}

export async function getMemorisedSet(): Promise<Set<number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ ayah_id: number }>('SELECT ayah_id FROM hifz_ayah WHERE memorized_at IS NOT NULL');
  return new Set(rows.map((r) => r.ayah_id));
}

/** Marks verses memorised on `date` (or as known from before, with BEFORE_APP). */
export async function markMemorised(ayahIds: number[], date: DateKey | typeof BEFORE_APP) {
  if (ayahIds.length === 0) return;
  const db = await getAppDb();
  await db.withTransactionAsync(async () => {
    for (const id of ayahIds) {
      await db.runAsync(
        `INSERT INTO hifz_ayah (ayah_id, memorized_at, last_review, strength, reviews, mistakes) VALUES (?, ?, ?, 0.6, 0, 0)
         ON CONFLICT(ayah_id) DO UPDATE SET memorized_at = COALESCE(hifz_ayah.memorized_at, excluded.memorized_at),
           last_review = COALESCE(hifz_ayah.last_review, excluded.last_review), strength = MAX(hifz_ayah.strength, 0.6)`,
        id,
        date,
        date === BEFORE_APP ? null : date,
      );
    }
  });
}

export async function unmarkMemorised(ayahIds: number[]) {
  if (ayahIds.length === 0) return;
  const db = await getAppDb();
  await db.withTransactionAsync(async () => {
    for (const id of ayahIds) await db.runAsync('UPDATE hifz_ayah SET memorized_at = NULL WHERE ayah_id = ?', id);
  });
}

/** Records a revision of verses on `date`: mistakes per verse lower their strength. */
export async function recordReview(ayahs: { id: number; words: number }[], date: DateKey, mistakesByAyah: Map<number, number>) {
  const db = await getAppDb();
  await db.withTransactionAsync(async () => {
    for (const a of ayahs) {
      const row = await db.getFirstAsync<{ strength: number }>('SELECT strength FROM hifz_ayah WHERE ayah_id = ?', a.id);
      const mistakes = mistakesByAyah.get(a.id) ?? 0;
      const strength = nextStrength(row?.strength ?? 0.5, mistakes, a.words);
      await db.runAsync(
        `INSERT INTO hifz_ayah (ayah_id, memorized_at, last_review, strength, reviews, mistakes) VALUES (?, NULL, ?, ?, 1, ?)
         ON CONFLICT(ayah_id) DO UPDATE SET last_review = excluded.last_review, strength = excluded.strength,
           reviews = hifz_ayah.reviews + 1, mistakes = hifz_ayah.mistakes + excluded.mistakes`,
        a.id,
        date,
        strength,
        mistakes,
      );
    }
  });
}

/** 'tajweed': a minor slip (a letter said from the wrong place, heard as `want>got`, or a word said in place of the verse's word); not counted against memorisation. */
export type MistakeType = 'wrong' | 'skipped' | 'extra' | 'hint' | 'tajweed';

export interface SessionInput {
  date: DateKey;
  kind: HifzKind;
  firstAyah: number;
  lastAyah: number;
  words: number;
  correct: number;
  wrong: number;
  skipped: number;
  extra: number;
  hints: number;
  duration: number;
  mode: 'voice' | 'manual' | 'self';
  passed: boolean;
  mistakes: { wordId: number; ayahId: number; type: MistakeType; heard: string | null }[];
}

export interface HifzSession extends Omit<SessionInput, 'mistakes'> {
  id: number;
  createdAt: number;
}

/**
 * Saves a session and applies it: a passed sabaq marks its verses memorised; any session over memorised verses
 * counts as their revision.
 */
export async function saveSession(s: SessionInput): Promise<number> {
  const db = await getAppDb();
  const r = await db.runAsync(
    `INSERT INTO hifz_sessions (date, kind, first_ayah, last_ayah, words, correct, wrong, skipped, extra, hints, duration, mode, passed, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    s.date,
    s.kind,
    s.firstAyah,
    s.lastAyah,
    s.words,
    s.correct,
    s.wrong,
    s.skipped,
    s.extra,
    s.hints,
    Math.round(s.duration),
    s.mode,
    s.passed ? 1 : 0,
    Date.now(),
  );
  const id = r.lastInsertRowId;
  await db.withTransactionAsync(async () => {
    for (const m of s.mistakes) {
      await db.runAsync('INSERT INTO hifz_mistakes (session_id, word_id, ayah_id, type, heard, date) VALUES (?, ?, ?, ?, ?, ?)', id, m.wordId, m.ayahId, m.type, m.heard, s.date);
    }
  });
  const { verses } = await getVerseIndex();
  const range = verses.filter((v) => v.id >= s.firstAyah && v.id <= s.lastAyah);
  const perAyah = new Map<number, number>();
  for (const m of s.mistakes) if (m.type !== 'extra' && m.type !== 'tajweed') perAyah.set(m.ayahId, (perAyah.get(m.ayahId) ?? 0) + 1);
  // A self-assessed count without the words: spread it over the portion by length.
  const counted = s.wrong + s.skipped;
  if (!s.mistakes.some((m) => m.type !== 'tajweed') && counted > 0 && s.words > 0) {
    for (const v of range) perAyah.set(v.id, (counted * (v.wcount - 1)) / s.words);
  }
  if (s.kind === 'sabaq' && s.passed) await markMemorised(range.map((v) => v.id), s.date);
  const memorised = await getMemorisedSet();
  const reviewed = range.filter((v) => memorised.has(v.id)).map((v) => ({ id: v.id, words: v.wcount - 1 }));
  if (reviewed.length && (s.kind !== 'sabaq' || s.passed)) await recordReview(reviewed, s.date, perAyah);
  return id;
}

export async function getSessions(limit = 50): Promise<HifzSession[]> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<Record<string, number | string>>('SELECT * FROM hifz_sessions ORDER BY created_at DESC LIMIT ?', limit);
  return rows.map(toSession);
}

export async function getSessionsBetween(from: DateKey, to: DateKey): Promise<HifzSession[]> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<Record<string, number | string>>('SELECT * FROM hifz_sessions WHERE date >= ? AND date <= ? ORDER BY created_at', from, to);
  return rows.map(toSession);
}

function toSession(r: Record<string, number | string>): HifzSession {
  return {
    id: Number(r.id),
    date: String(r.date),
    kind: r.kind as HifzKind,
    firstAyah: Number(r.first_ayah),
    lastAyah: Number(r.last_ayah),
    words: Number(r.words),
    correct: Number(r.correct),
    wrong: Number(r.wrong),
    skipped: Number(r.skipped),
    extra: Number(r.extra),
    hints: Number(r.hints),
    duration: Number(r.duration),
    mode: r.mode as HifzSession['mode'],
    passed: Number(r.passed) === 1,
    createdAt: Number(r.created_at),
  };
}

/** Words recited wrongly most often (wrong or skipped), most first. */
export async function getWeakWords(limit = 12): Promise<{ wordId: number; ayahId: number; count: number; last: string }[]> {
  const db = await getAppDb();
  return db.getAllAsync(
    `SELECT word_id AS wordId, ayah_id AS ayahId, COUNT(*) AS count, MAX(date) AS last FROM hifz_mistakes
     WHERE type IN ('wrong', 'skipped') GROUP BY word_id ORDER BY count DESC, last DESC LIMIT ?`,
    limit,
  );
}

/** Mistakes recorded on the given verses (for highlighting weak words in a test). */
export async function getMistakeCounts(firstAyah: number, lastAyah: number): Promise<Map<number, number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ word_id: number; n: number }>(
    "SELECT word_id, COUNT(*) AS n FROM hifz_mistakes WHERE ayah_id >= ? AND ayah_id <= ? AND type IN ('wrong','skipped') GROUP BY word_id",
    firstAyah,
    lastAyah,
  );
  return new Map(rows.map((r) => [r.word_id, r.n]));
}

// ───────────────────────── Today's plan

export interface Portion {
  firstAyah: number;
  lastAyah: number;
  surah: number;
  fromAyah: number;
  toAyah: number;
  words: number;
}

export interface PagePortion extends Portion {
  page: number;
  done: boolean;
  strength: number;
}

export interface HifzToday {
  sabaq: (Portion & { done: boolean }) | null;
  sabqi: PagePortion[];
  manzil: PagePortion[];
  memorisedWords: number;
  finished: boolean;
}

const pageOf = (v: VerseMeta, layout: LayoutId) => (layout === 16 ? v.page16 : v.page);

function portionOf(vs: VerseMeta[]): Portion {
  const first = vs[0];
  const last = vs[vs.length - 1];
  return { firstAyah: first.id, lastAyah: last.id, surah: first.surah, fromAyah: first.ayah, toAyah: last.ayah, words: vs.reduce((n, v) => n + v.wcount - 1, 0) };
}

/** Memorised verses grouped by page of the layout, with each page's revision state. */
export function pageStates(verses: VerseMeta[], hifz: Map<number, HifzAyah>, layout: LayoutId, today: DateKey) {
  const pages = new Map<number, { verses: VerseMeta[]; state: PageState }>();
  for (const v of verses) {
    const h = hifz.get(v.id);
    if (!h?.memorizedAt) continue;
    const p = pageOf(v, layout);
    const entry = pages.get(p) ?? { verses: [], state: { page: p, lastReview: '9999', memorisedAt: '', strength: 1, doneToday: true } };
    entry.verses.push(v);
    const lr = h.lastReview ?? '';
    if (lr < (entry.state.lastReview ?? '')) entry.state.lastReview = lr;
    if (h.memorizedAt > entry.state.memorisedAt) entry.state.memorisedAt = h.memorizedAt;
    entry.state.strength = Math.min(entry.state.strength, h.strength);
    entry.state.doneToday = entry.state.doneToday && h.lastReview === today;
    pages.set(p, entry);
  }
  for (const e of pages.values()) if (e.state.lastReview === '') e.state.lastReview = null;
  return pages;
}

export async function getHifzToday(plan: HifzPlan, layout: LayoutId, today: DateKey): Promise<HifzToday> {
  const { verses, bySurah } = await getVerseIndex();
  const hifz = await getHifzAyahs();
  const memorised = new Set([...hifz.values()].filter((h) => h.memorizedAt).map((h) => h.ayahId));
  const memorisedWords = verses.reduce((n, v) => n + (memorised.has(v.id) ? v.wcount - 1 : 0), 0);

  // Sabaq: continue after what was memorised; today's lesson stays the same once it's done.
  const learntToday = verses.filter((v) => hifz.get(v.id)?.memorizedAt === today);
  let sabaq: HifzToday['sabaq'] = null;
  const pending = new Set([...memorised].filter((id) => !learntToday.some((v) => v.id === id)));
  const first = nextUnmemorised(bySurah, pending, plan.order, plan.startSurah);
  if (first) {
    const surahVerses = bySurah.get(first.surah) ?? [];
    const firstMeta = surahVerses.find((v) => v.id === first.id)!;
    let lines: { firstWord: number; lastWord: number }[] = [];
    if (plan.sabaqUnit !== 'ayahs') {
      const db = await getQuranDb();
      const count = Math.round(plan.sabaqUnit === 'pages' ? plan.sabaqAmount * LAYOUT_LINES[layout] : plan.sabaqAmount);
      lines = await db.getAllAsync<{ firstWord: number; lastWord: number }>(
        "SELECT first_word AS firstWord, last_word AS lastWord FROM layout_lines WHERE layout = ? AND type = 'ayah' AND last_word >= ? ORDER BY first_word LIMIT ?",
        layout,
        firstMeta.wid,
        count,
      );
    }
    const r = sabaqRange(surahVerses, first, plan.sabaqUnit, plan.sabaqAmount, lines, LAYOUT_LINES[layout]);
    const vs = surahVerses.filter((v) => v.id >= r.firstId && v.id <= r.lastId);
    sabaq = { ...portionOf(vs), done: vs.every((v) => hifz.get(v.id)?.memorizedAt === today) };
  }

  // Sabqi and manzil: whole pages of memorised verses.
  const states = pageStates(verses, hifz, layout, today);
  const all = [...states.values()].map((e) => e.state);
  const window = sabqiWindow(all, plan.sabqiWindow, today);
  const windowPages = new Set(window.map((p) => p.page));
  const older = all.filter((p) => !windowPages.has(p.page) && p.memorisedAt < today);
  const toPortion = (p: PageState): PagePortion => ({ ...portionOf(states.get(p.page)!.verses), page: p.page, done: p.doneToday, strength: p.strength });
  const sabqi = rotation(window, plan.sabqiPerDay, today).map(toPortion);
  const manzil = rotation(older, plan.manzilPerDay, today).map(toPortion);
  return { sabaq, sabqi, manzil, memorisedWords, finished: !first && learntToday.length === 0 };
}

// ───────────────────────── Surah plans

/** Today's lesson and revision for each surah plan, keyed by plan id. */
export async function getSurahGoalsToday(goals: SurahGoal[], today: DateKey): Promise<Map<string, SurahGoalToday>> {
  const out = new Map<string, SurahGoalToday>();
  if (goals.length === 0) return out;
  const { bySurah } = await getVerseIndex();
  const hifz = await getHifzAyahs();
  for (const g of goals) {
    const verses = (bySurah.get(g.surah) ?? []).map((v) => {
      const h = hifz.get(v.id);
      return { id: v.id, ayah: v.ayah, memorisedAt: h?.memorizedAt ?? null, lastReview: h?.lastReview ?? null };
    });
    out.set(g.id, surahGoalToday(g, verses, today));
  }
  return out;
}

/** Words in a range of verses (for self-assessed sessions). */
export async function wordsIn(firstAyah: number, lastAyah: number): Promise<number> {
  const { verses } = await getVerseIndex();
  return verses.filter((v) => v.id >= firstAyah && v.id <= lastAyah).reduce((n, v) => n + v.wcount - 1, 0);
}

// ───────────────────────── Journey

export interface HifzStats {
  memorisedAyahs: number;
  memorisedWords: number;
  /** share of the Quran's words, 0–1 */
  share: number;
  juz: { juz: number; share: number }[];
  surahs: { surah: number; memorised: number; total: number }[];
  /** verses memorised per month, oldest first (last 12 months) */
  months: { month: string; ayahs: number }[];
  streak: number;
  sessions: number;
  finish: Date | null;
  pagesComplete: number;
}

export async function getHifzStats(layout: LayoutId, today: DateKey, now = new Date()): Promise<HifzStats> {
  const { verses } = await getVerseIndex();
  const hifz = await getHifzAyahs();
  const mem = verses.filter((v) => hifz.get(v.id)?.memorizedAt);
  const words = (vs: VerseMeta[]) => vs.reduce((n, v) => n + v.wcount - 1, 0);
  const memorisedWords = words(mem);
  const juzWords = new Map<number, { total: number; mem: number }>();
  const surahs = new Map<number, { surah: number; memorised: number; total: number }>();
  const pages = new Map<number, { total: number; mem: number }>();
  for (const v of verses) {
    const w = v.wcount - 1;
    const isMem = !!hifz.get(v.id)?.memorizedAt;
    const j = juzWords.get(v.juz) ?? { total: 0, mem: 0 };
    j.total += w;
    if (isMem) j.mem += w;
    juzWords.set(v.juz, j);
    const s = surahs.get(v.surah) ?? { surah: v.surah, memorised: 0, total: 0 };
    s.total++;
    if (isMem) s.memorised++;
    surahs.set(v.surah, s);
    const p = pages.get(pageOf(v, layout)) ?? { total: 0, mem: 0 };
    p.total++;
    if (isMem) p.mem++;
    pages.set(pageOf(v, layout), p);
  }
  const months: { month: string; ayahs: number }[] = [];
  for (let k = 11; k >= 0; k--) {
    const d = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - k, 1));
    months.push({ month: d.toISOString().slice(0, 7), ayahs: 0 });
  }
  for (const v of mem) {
    const m = hifz.get(v.id)!.memorizedAt!.slice(0, 7);
    const row = months.find((x) => x.month === m);
    if (row) row.ayahs++;
  }
  const db = await getAppDb();
  const days = await db.getAllAsync<{ date: string }>('SELECT DISTINCT date FROM hifz_sessions ORDER BY date DESC LIMIT 400');
  const dates = new Set(days.map((d) => d.date));
  let streak = 0;
  let d = dates.has(today) ? today : addDays(today, -1);
  while (dates.has(d)) {
    streak++;
    d = addDays(d, -1);
  }
  const since = addDays(today, -27);
  const recent = words(mem.filter((v) => (hifz.get(v.id)!.memorizedAt ?? '') >= since));
  const sessions = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM hifz_sessions'))?.n ?? 0;
  return {
    memorisedAyahs: mem.length,
    memorisedWords,
    share: memorisedWords / QURAN_WORDS,
    juz: [...juzWords.entries()].sort((a, b) => a[0] - b[0]).map(([juz, j]) => ({ juz, share: j.total ? j.mem / j.total : 0 })),
    surahs: [...surahs.values()],
    months,
    streak,
    sessions,
    finish: finishEstimate(QURAN_WORDS - memorisedWords, recent, now),
    pagesComplete: [...pages.values()].filter((p) => p.total > 0 && p.mem === p.total).length,
  };
}

/** Verses of a portion, with text and Simple spelling, for a test. */
export async function getRecitationVerses(firstAyah: number, lastAyah: number) {
  const db = await getQuranDb();
  return db.getAllAsync<{ id: number; surah: number; ayah: number; text: string; simple: string; wid: number; wcount: number }>(
    'SELECT id, surah, ayah, text, simple, wid, wcount FROM ayahs WHERE id >= ? AND id <= ? ORDER BY id',
    firstAyah,
    lastAyah,
  );
}
