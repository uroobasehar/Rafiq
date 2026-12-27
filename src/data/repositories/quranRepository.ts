import { LAYOUT_PAGES, pageWordRange, type LayoutId, type LayoutLine, type WordSource } from '@/core/mushafLayout';
import { decodeRuns, decodeShapes, type TajweedRun, type WordShapes } from '@/core/tajweed';
import { toDateKey, type DateKey } from '@/core/time';
import { getAppDb, getQuranDb } from '../db/database';

export interface Surah {
  id: number;
  nameAr: string;
  nameTranslit: string;
  meaningEn: string;
  meaningUr: string;
  revelation: 'meccan' | 'medinan';
  ayahCount: number;
  /** Number of rukus (sections) in the surah. */
  rukuCount: number;
  startPage: number;
  endPage: number;
  /** First page in the 16-line Indo-Pak Mushaf. */
  startPage16: number;
  firstAyahId: number;
}

export interface Ayah {
  id: number;
  surah: number;
  ayah: number;
  text: string;
  en: string;
  ur: string;
  page: number;
  /** Page in the 16-line Indo-Pak Mushaf. */
  page16: number;
  juz: number;
  hizb: number;
  rub: number;
  sajda: number;
  rubStart: number;
  /** Ruku signs (see scripts/build-markers.mjs): last verse of a ruku, its number in the surah and juz, its length. */
  rukuEnd: number;
  rukuNo: number;
  rukuLen: number;
  rukuJuz: number;
  manzil: number;
  manzilStart: number;
  wid: number;
  wcount: number;
  wmap: string;
}

export interface Juz {
  id: number;
  firstAyahId: number;
  startPage: number;
  startPage16: number;
  titleAr: string;
  firstSurah: number;
  firstAyah: number;
}

export interface Bookmark {
  id: number;
  surah: number;
  ayah: number;
  page: number;
  note: string | null;
  color: string;
  createdAt: number;
}

export const TOTAL_PAGES = 604;
const AYAH_COLS =
  'id, surah, ayah, text, en, ur, page, page16, juz, hizb, rub, sajda, rub_start AS rubStart, ruku_end AS rukuEnd, ruku_no AS rukuNo, ruku_len AS rukuLen, ruku_juz AS rukuJuz, manzil, manzil_start AS manzilStart, wid, wcount, wmap';

/** Page of a verse in a layout. */
export const pageIn = (a: Pick<Ayah, 'page' | 'page16'>, layout: LayoutId) => (layout === 16 ? a.page16 : a.page);

let surahCache: Surah[] | null = null;

export async function getSurahs(): Promise<Surah[]> {
  if (surahCache) return surahCache;
  const db = await getQuranDb();
  surahCache = await db.getAllAsync<Surah>(
    `SELECT id, name_ar AS nameAr, name_translit AS nameTranslit, meaning_en AS meaningEn, meaning_ur AS meaningUr,
            revelation, ayah_count AS ayahCount, ruku_count AS rukuCount, start_page AS startPage, end_page AS endPage, first_ayah_id AS firstAyahId,
            (SELECT MIN(page16) FROM ayahs WHERE ayahs.surah = surahs.id) AS startPage16
       FROM surahs ORDER BY id`,
  );
  return surahCache;
}

export async function getSurah(id: number): Promise<Surah | undefined> {
  return (await getSurahs()).find((s) => s.id === id);
}

let juzCache: Juz[] | null = null;
export async function getJuzList(): Promise<Juz[]> {
  if (juzCache) return juzCache;
  const db = await getQuranDb();
  juzCache = await db.getAllAsync<Juz>(
    `SELECT j.id, j.first_ayah_id AS firstAyahId, j.start_page AS startPage, a.page16 AS startPage16, j.title_ar AS titleAr,
            a.surah AS firstSurah, a.ayah AS firstAyah
       FROM juzs j JOIN ayahs a ON a.id = j.first_ayah_id ORDER BY j.id`,
  );
  return juzCache;
}

export async function getAyahsBySurah(surah: number): Promise<Ayah[]> {
  const db = await getQuranDb();
  return db.getAllAsync<Ayah>(`SELECT ${AYAH_COLS} FROM ayahs WHERE surah = ? ORDER BY ayah`, surah);
}

const pageCache = new Map<number, Ayah[]>();
export async function getAyahsByPage(page: number): Promise<Ayah[]> {
  const hit = pageCache.get(page);
  if (hit) return hit;
  const db = await getQuranDb();
  const rows = await db.getAllAsync<Ayah>(`SELECT ${AYAH_COLS} FROM ayahs WHERE page = ? ORDER BY id`, page);
  if (pageCache.size > 24) pageCache.delete(pageCache.keys().next().value as number);
  pageCache.set(page, rows);
  return rows;
}

export async function getAyah(surah: number, ayah: number): Promise<Ayah | null> {
  const db = await getQuranDb();
  return db.getFirstAsync<Ayah>(`SELECT ${AYAH_COLS} FROM ayahs WHERE surah = ? AND ayah = ?`, surah, ayah);
}

export async function getAyahById(id: number): Promise<Ayah | null> {
  const db = await getQuranDb();
  return db.getFirstAsync<Ayah>(`SELECT ${AYAH_COLS} FROM ayahs WHERE id = ?`, id);
}

/** Same normalisation as scripts/build-quran-db.mjs so Arabic search ignores diacritics. */
export function normalizeArabic(s: string) {
  return s
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, '')
    .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SearchResult extends Ayah {
  surahName: string;
}

/** Search by "2:255" reference, Arabic text (diacritics-insensitive) or translation. */
export async function searchQuran(query: string, limit = 60): Promise<SearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const db = await getQuranDb();
  const ref = q.match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
  let rows: Ayah[];
  if (ref) {
    rows = await db.getAllAsync<Ayah>(`SELECT ${AYAH_COLS} FROM ayahs WHERE surah = ? AND ayah = ?`, Number(ref[1]), Number(ref[2]));
  } else if (/[\u0600-\u06FF]/.test(q)) {
    const arabic = normalizeArabic(q);
    rows = await db.getAllAsync<Ayah>(
      `SELECT ${AYAH_COLS} FROM ayahs WHERE text_search LIKE ? OR ur LIKE ? ORDER BY id LIMIT ?`,
      `%${arabic}%`,
      `%${q}%`,
      limit,
    );
  } else {
    rows = await db.getAllAsync<Ayah>(`SELECT ${AYAH_COLS} FROM ayahs WHERE en LIKE ? ORDER BY id LIMIT ?`, `%${q}%`, limit);
  }
  const surahs = await getSurahs();
  return rows.map((r) => ({ ...r, surahName: surahs[r.surah - 1]?.nameTranslit ?? '' }));
}

// ───────────── bookmarks

export async function getBookmarks(): Promise<Bookmark[]> {
  const db = await getAppDb();
  return db.getAllAsync<Bookmark>(
    'SELECT id, surah, ayah, page, note, color, created_at AS createdAt FROM bookmarks ORDER BY created_at DESC',
  );
}

export async function getBookmarkedAyahs(surah: number): Promise<Set<number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ ayah: number }>('SELECT ayah FROM bookmarks WHERE surah = ?', surah);
  return new Set(rows.map((r) => r.ayah));
}

export async function toggleBookmark(surah: number, ayah: number, page: number): Promise<boolean> {
  const db = await getAppDb();
  const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM bookmarks WHERE surah = ? AND ayah = ?', surah, ayah);
  if (existing) {
    await db.runAsync('DELETE FROM bookmarks WHERE id = ?', existing.id);
    return false;
  }
  await db.runAsync(
    'INSERT INTO bookmarks (surah, ayah, page, created_at) VALUES (?, ?, ?, ?)',
    surah,
    ayah,
    page,
    Date.now(),
  );
  return true;
}

export async function updateBookmarkNote(id: number, note: string) {
  const db = await getAppDb();
  await db.runAsync('UPDATE bookmarks SET note = ? WHERE id = ?', note.trim() || null, id);
}

export async function deleteBookmark(id: number) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM bookmarks WHERE id = ?', id);
}

// ───────────── reading progress

/**
 * Records that a Mushaf page was read today. Counts once per page per day toward the daily goal,
 * and once per khatm cycle toward completion. Returns true when this completes a khatm.
 */
export async function markPageRead(page: number, date: DateKey, layout: LayoutId = 15): Promise<{ newToday: boolean; khatm: boolean }> {
  const db = await getAppDb();
  const res = await db.runAsync('INSERT OR IGNORE INTO quran_read_pages (date, layout, page) VALUES (?, ?, ?)', date, layout, page);
  await db.runAsync('INSERT OR IGNORE INTO quran_khatm_pages (layout, page, read_at) VALUES (?, ?, ?)', layout, page, Date.now());
  const distinct = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM quran_khatm_pages WHERE layout = ?', layout);
  let khatm = false;
  if ((distinct?.n ?? 0) >= LAYOUT_PAGES[layout]) {
    await db.withTransactionAsync(async () => {
      await db.runAsync('INSERT INTO khatm_log (completed_at) VALUES (?)', Date.now());
      await db.runAsync('DELETE FROM quran_khatm_pages WHERE layout = ?', layout);
    });
    khatm = true;
  }
  return { newToday: res.changes > 0, khatm };
}

export async function addListeningSeconds(date: DateKey, seconds: number, ayahs = 0) {
  const db = await getAppDb();
  await db.runAsync(
    `INSERT INTO quran_daily (date, seconds, ayahs) VALUES (?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET seconds = seconds + excluded.seconds, ayahs = ayahs + excluded.ayahs`,
    date,
    Math.round(seconds),
    ayahs,
  );
}

export async function getPagesReadOn(date: DateKey): Promise<number> {
  const db = await getAppDb();
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM quran_read_pages WHERE date = ?', date);
  return r?.n ?? 0;
}

/** Pages read per day, all layouts together. */
export async function getPagesByDate(from: DateKey, to: DateKey): Promise<Record<DateKey, number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; n: number }>(
    'SELECT date, COUNT(*) AS n FROM quran_read_pages WHERE date BETWEEN ? AND ? GROUP BY date',
    from,
    to,
  );
  return Object.fromEntries(rows.map((r) => [r.date, r.n]));
}

/** Exact pages read per day in one layout. */
export async function getPageListsByDate(from: DateKey, to: DateKey, layout: LayoutId): Promise<Record<DateKey, number[]>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; page: number }>(
    'SELECT date, page FROM quran_read_pages WHERE layout = ? AND date BETWEEN ? AND ? ORDER BY date, page',
    layout,
    from,
    to,
  );
  const out: Record<DateKey, number[]> = {};
  for (const r of rows) (out[r.date] ??= []).push(r.page);
  return out;
}

/** Records that a whole surah was read today (from the reader, or ticked by hand). */
export async function markSurahRead(surah: number, date: DateKey) {
  const db = await getAppDb();
  await db.runAsync('INSERT OR IGNORE INTO surah_reads (date, surah, completed_at) VALUES (?, ?, ?)', date, surah, Date.now());
}

export async function unmarkSurahRead(surah: number, date: DateKey) {
  const db = await getAppDb();
  await db.runAsync('DELETE FROM surah_reads WHERE date = ? AND surah = ?', date, surah);
}

export async function getSurahReadsByDate(from: DateKey, to: DateKey): Promise<Record<DateKey, Set<number>>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ date: DateKey; surah: number }>('SELECT date, surah FROM surah_reads WHERE date BETWEEN ? AND ?', from, to);
  const out: Record<DateKey, Set<number>> = {};
  for (const r of rows) (out[r.date] ??= new Set()).add(r.surah);
  return out;
}

export async function getKhatmsByDate(from: DateKey, to: DateKey, timeZone?: string): Promise<Record<DateKey, number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ completed_at: number }>('SELECT completed_at FROM khatm_log');
  const out: Record<DateKey, number> = {};
  for (const r of rows) {
    const d = toDateKey(new Date(r.completed_at), timeZone);
    if (d >= from && d <= to) out[d] = (out[d] ?? 0) + 1;
  }
  return out;
}

// ---- line-by-line layouts ----------------------------------------------------------------------------

export interface LayoutPage {
  page: number;
  layout: LayoutId;
  lines: LayoutLine[];
  verses: (WordSource & Ayah)[];
}

const layoutCache = new Map<string, LayoutPage>();

export async function getLayoutPage(layout: LayoutId, page: number): Promise<LayoutPage> {
  const key = `${layout}:${page}`;
  const hit = layoutCache.get(key);
  if (hit) return hit;
  const db = await getQuranDb();
  const rows = await db.getAllAsync<{
    line: number;
    type: LayoutLine['type'];
    centered: number;
    first_word: number | null;
    last_word: number | null;
    surah: number | null;
    tokens: number;
    em_hafs: number;
    em_amiri: number;
  }>(
    'SELECT line, type, centered, first_word, last_word, surah, tokens, em_hafs, em_amiri FROM layout_lines WHERE layout = ? AND page = ? ORDER BY line',
    layout,
    page,
  );
  const lines: LayoutLine[] = rows.map((r) => ({
    line: r.line,
    type: r.type,
    centered: !!r.centered,
    firstWord: r.first_word,
    lastWord: r.last_word,
    surah: r.surah,
    tokenCount: r.tokens,
    emHafs: r.em_hafs,
    emAmiri: r.em_amiri,
  }));
  const range = pageWordRange(lines);
  const verses = range
    ? await db.getAllAsync<WordSource & Ayah>(`SELECT ${AYAH_COLS} FROM ayahs WHERE wid <= ? AND wid + wcount - 1 >= ? ORDER BY id`, range.last, range.first)
    : [];
  const result: LayoutPage = { page, layout, lines, verses };
  if (layoutCache.size > 30) layoutCache.delete(layoutCache.keys().next().value as string);
  layoutCache.set(key, result);
  return result;
}

/** Ordered list of the pages a surah occupies in a layout. */
export async function getSurahPages(surah: number, layout: LayoutId): Promise<number[]> {
  const db = await getQuranDb();
  const col = layout === 16 ? 'page16' : 'page';
  const r = await db.getFirstAsync<{ a: number; b: number }>(
    `SELECT MIN(${col}) AS a, (SELECT ${col} FROM ayahs WHERE surah = ? ORDER BY ayah DESC LIMIT 1) AS b FROM ayahs WHERE surah = ?`,
    surah,
    surah,
  );
  if (!r) return [];
  // The last verse may continue onto the next page; its start page is a good, conservative end.
  return Array.from({ length: r.b - r.a + 1 }, (_, i) => r.a + i);
}

/** First page of a juz in a layout. */
export async function getJuzStartPage(juz: number, layout: LayoutId): Promise<number> {
  const db = await getQuranDb();
  const col = layout === 16 ? 'page16' : 'page';
  const r = await db.getFirstAsync<{ p: number }>(`SELECT MIN(${col}) AS p FROM ayahs WHERE juz = ?`, juz);
  return r?.p ?? 1;
}

export async function getKhatmProgress(
  layout: LayoutId = 15,
): Promise<{ pagesRead: number; khatms: number; totalPages: number; readingDays: DateKey[]; layoutPages: number }> {
  const db = await getAppDb();
  const distinct = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM quran_khatm_pages WHERE layout = ?', layout);
  const khatms = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM khatm_log');
  const total = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM quran_read_pages');
  const days = await db.getAllAsync<{ date: DateKey }>('SELECT DISTINCT date FROM quran_read_pages');
  return {
    pagesRead: distinct?.n ?? 0,
    khatms: khatms?.n ?? 0,
    totalPages: total?.n ?? 0,
    readingDays: days.map((d) => d.date),
    layoutPages: LAYOUT_PAGES[layout],
  };
}

/** Tajweed colour runs for verses `fromId`…`toId` in one scheme (verses with nothing to colour are absent). */
export async function getTajweedRuns(scheme: number, fromId: number, toId: number): Promise<Map<number, TajweedRun[]>> {
  const db = await getQuranDb();
  const rows = await db.getAllAsync<{ ayah_id: number; runs: string }>(
    'SELECT ayah_id, runs FROM tajweed WHERE scheme = ? AND ayah_id BETWEEN ? AND ?',
    scheme,
    fromId,
    toId,
  );
  return new Map(rows.map((r) => [r.ayah_id, decodeRuns(r.runs)]));
}

/** Where the coloured letters of each word are drawn, for one Quran font (0 = Hafs, 1 = Amiri), by verse id range. */
export async function getTajweedShapes(font: 0 | 1, fromId: number, toId: number): Promise<Map<number, WordShapes>> {
  const db = await getQuranDb();
  const rows = await db.getAllAsync<{ ayah_id: number; data: string }>(
    'SELECT ayah_id, data FROM tajweed_shapes WHERE font = ? AND ayah_id BETWEEN ? AND ?',
    font,
    fromId,
    toId,
  ).catch(() => []);
  return new Map(rows.map((r) => [r.ayah_id, decodeShapes(r.data)]));
}

/** Verse texts with their surah and ayah numbers, by verse id range (inclusive). */
export async function getAyahTexts(fromId: number, toId: number): Promise<{ id: number; surah: number; ayah: number; text: string }[]> {
  const db = await getQuranDb();
  return db.getAllAsync('SELECT id, surah, ayah, text FROM ayahs WHERE id BETWEEN ? AND ? ORDER BY id', fromId, toId);
}
