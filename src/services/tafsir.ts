/**
 * Tafheem-ul-Quran (Sayyid Abul A'la Maududi): his translation with its explanatory notes, and his
 * introduction to each surah. Downloaded per surah on first use from the Quran.com public API
 * (translation resources 97 = Urdu "Tafheem e Qur'an", 95 = English "Tafhim commentary"; the notes are
 * those translations' footnotes) and then kept on the device for offline reading.
 */
import { getAppDb } from '@/data/db/database';
import { create } from 'zustand';

export type TafsirLang = 'ur' | 'en';
export const TAFSIR_SOURCES: Record<TafsirLang, { resource: number; key: string }> = {
  ur: { resource: 97, key: 'tafheem-ur' },
  en: { resource: 95, key: 'tafheem-en' },
};

const API = 'https://api.quran.com/api/v4';

export interface TafsirNote {
  n: number;
  text: string;
}

export interface TafsirAyah {
  ayah: number;
  /** Translation text; note references are written as superscript numbers (¹ ² …). */
  translation: string;
  notes: TafsirNote[];
}

export class TafsirError extends Error {
  constructor(public code: 'offline' | 'server') {
    super(code);
  }
}

const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
export const superscript = (n: number) => String(n).replace(/\d/g, (d) => SUP[Number(d)]);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function decodeEntities(s: string) {
  return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Turns Quran.com translation HTML into plain text and the ids of its footnotes, in order. */
export function parseTranslation(html: string): { text: string; notes: { id: number; n: number }[] } {
  const notes: { id: number; n: number }[] = [];
  const text = html
    .replace(/<sup[^>]*foot_note\s*=\s*"?(\d+)"?[^>]*>\s*(\d*)\s*<\/sup>/gi, (_m, id: string) => {
      const n = notes.length + 1;
      notes.push({ id: Number(id), n });
      return superscript(n);
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return { text: decodeEntities(text).replace(/[ \t]+/g, ' ').trim(), notes };
}

/** Converts the chapter-info HTML (h2 / p) into readable paragraphs. */
export function htmlToParagraphs(html: string): string {
  return decodeEntities(
    html
      .replace(/<\/(p|h\d|li)>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

async function getJson<T>(url: string, attempts = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctrl.signal });
      if (!res.ok) throw new TafsirError(res.status >= 500 ? 'server' : 'server');
      return (await res.json()) as T;
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    } finally {
      clearTimeout(timer);
    }
  }
  if (last instanceof TafsirError) throw last;
  throw new TafsirError('offline');
}

interface VersesResponse {
  verses: { verse_number: number; translations?: { text: string }[] }[];
  pagination: { next_page: number | null };
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>, onEach?: () => void): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
        onEach?.();
      }
    }),
  );
  return out;
}

export async function getCachedSurahTafsir(lang: TafsirLang, surah: number): Promise<TafsirAyah[]> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ ayah: number; translation: string; notes: string }>(
    'SELECT ayah, translation, notes FROM tafsir_cache WHERE source = ? AND surah = ? ORDER BY ayah',
    TAFSIR_SOURCES[lang].key,
    surah,
  );
  return rows.map((r) => ({ ayah: r.ayah, translation: r.translation, notes: safeNotes(r.notes) }));
}

function safeNotes(raw: string): TafsirNote[] {
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? (v as TafsirNote[]) : [];
  } catch {
    return [];
  }
}

/** Loads a surah's Tafheem notes, downloading and caching them the first time. */
export async function loadSurahTafsir(
  lang: TafsirLang,
  surah: number,
  ayahCount: number,
  onProgress?: (done: number, total: number) => void,
): Promise<TafsirAyah[]> {
  const cached = await getCachedSurahTafsir(lang, surah);
  if (cached.length >= ayahCount) return cached;

  const { resource, key } = TAFSIR_SOURCES[lang];
  const verses: { ayah: number; text: string; notes: { id: number; n: number }[] }[] = [];
  let page: number | null = 1;
  let guard = 0;
  while (page && guard++ < 20) {
    const r: VersesResponse = await getJson<VersesResponse>(`${API}/verses/by_chapter/${surah}?translations=${resource}&per_page=50&page=${page}&fields=verse_number`);
    for (const v of r.verses) {
      const parsed = parseTranslation(v.translations?.[0]?.text ?? '');
      verses.push({ ayah: v.verse_number, text: parsed.text, notes: parsed.notes });
    }
    page = r.pagination?.next_page ?? null;
  }
  if (verses.length < ayahCount) throw new TafsirError('server');

  const ids = verses.flatMap((v) => v.notes.map((n) => n.id));
  let done = 0;
  onProgress?.(0, ids.length);
  const texts = await mapLimit(
    ids,
    6,
    async (id) => {
      const r = await getJson<{ foot_note?: { text?: string } }>(`${API}/foot_notes/${id}`);
      return htmlToParagraphs(r.foot_note?.text ?? '');
    },
    () => onProgress?.(++done, ids.length),
  );
  const byId = new Map(ids.map((id, i) => [id, texts[i]]));

  const out: TafsirAyah[] = verses.map((v) => ({
    ayah: v.ayah,
    translation: v.text,
    notes: v.notes.map((n) => ({ n: n.n, text: byId.get(n.id) ?? '' })),
  }));
  const db = await getAppDb();
  await db.withTransactionAsync(async () => {
    for (const a of out) {
      await db.runAsync(
        'INSERT OR REPLACE INTO tafsir_cache (source, surah, ayah, translation, notes) VALUES (?, ?, ?, ?, ?)',
        key,
        surah,
        a.ayah,
        a.translation,
        JSON.stringify(a.notes),
      );
    }
  });
  return out;
}

/** Maududi's introduction to the surah (background, period of revelation, themes). */
export async function loadSurahIntro(lang: TafsirLang, surah: number): Promise<string> {
  const key = TAFSIR_SOURCES[lang].key;
  const db = await getAppDb();
  const hit = await db.getFirstAsync<{ text: string }>('SELECT text FROM tafsir_intro WHERE source = ? AND surah = ?', key, surah);
  if (hit) return hit.text;
  const r = await getJson<{ chapter_info?: { text?: string } }>(`${API}/chapters/${surah}/info?language=${lang}`);
  const text = htmlToParagraphs(r.chapter_info?.text ?? '');
  if (text) await db.runAsync('INSERT OR REPLACE INTO tafsir_intro (source, surah, text) VALUES (?, ?, ?)', key, surah, text);
  return text;
}

export async function tafsirStorage(): Promise<{ surahs: number; ur: number; en: number }> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ source: string; n: number }>('SELECT source, COUNT(DISTINCT surah) AS n FROM tafsir_cache GROUP BY source');
  const ur = rows.find((r) => r.source === TAFSIR_SOURCES.ur.key)?.n ?? 0;
  const en = rows.find((r) => r.source === TAFSIR_SOURCES.en.key)?.n ?? 0;
  return { surahs: ur + en, ur, en };
}

export async function clearTafsir() {
  const db = await getAppDb();
  await db.execAsync('DELETE FROM tafsir_cache; DELETE FROM tafsir_intro;');
}

/** Progress of a whole-Tafheem download (so the screen can show it while it runs in the background). */
export const useTafsirDownload = create<{ lang: TafsirLang | null; done: number; total: number; failed: number; running: boolean }>(() => ({ lang: null, done: 0, total: 0, failed: 0, running: false }));
let cancelTafsir = false;

/** Surahs whose notes are already saved for offline reading. */
export async function cachedTafsirSurahs(lang: TafsirLang): Promise<Set<number>> {
  const db = await getAppDb();
  const rows = await db.getAllAsync<{ surah: number }>('SELECT DISTINCT surah FROM tafsir_cache WHERE source = ?', TAFSIR_SOURCES[lang].key);
  return new Set(rows.map((r) => r.surah));
}

/**
 * Downloads Tafheem-ul-Quran for every surah (notes and introductions) so it opens without internet afterwards.
 * Resumable: surahs already saved are skipped.
 */
export async function downloadAllTafsir(lang: TafsirLang, ayahCounts: number[]): Promise<void> {
  if (useTafsirDownload.getState().running) return;
  cancelTafsir = false;
  const have = await cachedTafsirSurahs(lang);
  const todo = ayahCounts.map((_, i) => i + 1).filter((n) => !have.has(n));
  useTafsirDownload.setState({ lang, done: 114 - todo.length, total: 114, failed: 0, running: true });
  try {
    for (const surah of todo) {
      if (cancelTafsir) break;
      try {
        await loadSurahTafsir(lang, surah, ayahCounts[surah - 1]);
        await loadSurahIntro(lang, surah).catch(() => '');
        useTafsirDownload.setState((s) => ({ done: s.done + 1 }));
      } catch {
        useTafsirDownload.setState((s) => ({ failed: s.failed + 1 }));
        // Stop early when offline rather than failing every surah.
        if (useTafsirDownload.getState().failed >= 3) break;
      }
    }
  } finally {
    useTafsirDownload.setState({ running: false });
  }
}

export function cancelTafsirDownload() {
  cancelTafsir = true;
}
