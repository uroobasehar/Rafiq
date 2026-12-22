#!/usr/bin/env node
/**
 * Adds line-by-line Mushaf layouts to assets/db/quran.db (run after build-quran-db.mjs).
 *
 *  - 15 lines: King Fahd Complex Madani Mushaf (1405H print), 604 pages
 *  - 16 lines: Indo-Pak Mushaf (Taj Company), 548 pages
 *
 * Layout source: QUL (Tarteel AI), see scripts/data/qul/README.md. QUL addresses words by a global id
 * (1…83,668, each verse number counting as one word). We number the words of our own verified KFGQPC
 * text the same way and refuse to build unless:
 *   - the word total is exactly 83,668,
 *   - every word id is covered by exactly one verse line in each layout, and
 *   - the 15-line layout reproduces the page of every verse already in the database (quran-meta).
 *
 * Usage: node scripts/build-layouts.mjs
 */
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbFile = path.join(root, 'assets', 'db', 'quran.db');
const qulDir = path.join(root, 'scripts', 'data', 'qul');

export const TOTAL_WORDS = 83668;

/**
 * Splits verse text into QUL-compatible words. KFGQPC text occasionally separates a word from a
 * trailing combining mark with a space (e.g. 2:72 "فَٱدَّـٰرَ ٰٔتُمۡ"); such a fragment belongs to the previous word.
 */
export function splitWords(text) {
  const raw = text.split(/\s+/).filter(Boolean);
  const out = [];
  for (const w of raw) {
    if (out.length && /^[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/u.test(w)) out[out.length - 1] += ' ' + w;
    else out.push(w);
  }
  return out;
}

/**
 * Where KFGQPC and QUL divide words differently, how many QUL word ids each of our words stands for
 * (default 1). KFGQPC joins لَّوۡمَا، مَالِيَ، وَمَالِيَ، وَمَامِنَّآ، مَامِنَّا (two QUL words each) and writes إِلۡ يَاسِينَ
 * (37:130) as two words where QUL has one (0 = shares the previous word's id).
 */
export const WORD_MAP_EXCEPTIONS = {
  '15:7': { 0: 2 },
  '27:20': { 3: 2 },
  '36:22': { 0: 2 },
  '37:164': { 0: 2 },
  '41:47': { 24: 2 },
  '37:130': { 3: 0 },
};

/** Number of QUL word ids for each of our words in a verse (without the verse number). */
export function wordIdCounts(surah, ayah, words) {
  const ex = WORD_MAP_EXCEPTIONS[`${surah}:${ayah}`] ?? {};
  return words.map((_, i) => ex[i] ?? 1);
}

const LAYOUTS = [
  { id: 15, file: 'qpc-v1-15-lines.db', name: 'Madani 15 lines (KFGQPC 1405H)', pages: 604, lines: 15 },
  { id: 16, file: 'taj-indopak-16-lines.db', name: 'Indo-Pak 16 lines (Taj Company)', pages: 548, lines: 16 },
];

function main() {
  const db = new DatabaseSync(dbFile);
  const ayahs = db.prepare('SELECT id, surah, ayah, text, page FROM ayahs ORDER BY id').all();
  if (ayahs.length !== 6236) throw new Error('quran.db must contain 6,236 verses — run build-quran-db.mjs first');

  // Global word ids, QUL style: the words of each verse followed by its number.
  let next = 1;
  const wid = new Map();
  const wordOwner = new Int32Array(TOTAL_WORDS + 2); // word id -> ayah id
  for (const a of ayahs) {
    const counts = wordIdCounts(a.surah, a.ayah, splitWords(a.text));
    const n = counts.reduce((x, y) => x + y, 0) + 1;
    const wmap = counts.every((c) => c === 1) ? '' : counts.join(',');
    wid.set(a.id, { first: next, count: n, wmap });
    for (let w = next; w < next + n; w++) wordOwner[w] = a.id;
    next += n;
  }
  if (next - 1 !== TOTAL_WORDS) throw new Error(`Word total ${next - 1} ≠ ${TOTAL_WORDS}: word splitting does not match QUL`);

  db.exec(`
    DROP TABLE IF EXISTS layouts;
    DROP TABLE IF EXISTS layout_lines;
    CREATE TABLE layouts (id INTEGER PRIMARY KEY, name TEXT NOT NULL, pages INTEGER NOT NULL, lines INTEGER NOT NULL);
    CREATE TABLE layout_lines (
      layout INTEGER NOT NULL,
      page INTEGER NOT NULL,
      line INTEGER NOT NULL,
      type TEXT NOT NULL,          -- 'surah' | 'bismillah' | 'ayah'
      centered INTEGER NOT NULL,
      first_word INTEGER,          -- global word id (ayah lines only)
      last_word INTEGER,
      surah INTEGER,               -- surah lines only
      PRIMARY KEY (layout, page, line)
    );
  `);
  const cols = db.prepare('PRAGMA table_info(ayahs)').all().map((c) => c.name);
  for (const [col, decl] of [['wid', 'INTEGER NOT NULL DEFAULT 0'], ['wcount', 'INTEGER NOT NULL DEFAULT 0'], ['wmap', "TEXT NOT NULL DEFAULT ''"], ['page16', 'INTEGER NOT NULL DEFAULT 0']]) {
    if (!cols.includes(col)) db.exec(`ALTER TABLE ayahs ADD COLUMN ${col} ${decl}`);
  }

  const insLayout = db.prepare('INSERT INTO layouts VALUES (?,?,?,?)');
  const insLine = db.prepare('INSERT INTO layout_lines VALUES (?,?,?,?,?,?,?,?)');
  const firstPage = { 15: new Map(), 16: new Map() };

  db.exec('BEGIN');
  for (const L of LAYOUTS) {
    const src = new DatabaseSync(path.join(qulDir, L.file), { readOnly: true });
    const info = src.prepare('SELECT number_of_pages AS pages, lines_per_page AS lines FROM info').get();
    if (info.pages !== L.pages || info.lines !== L.lines) throw new Error(`${L.file}: unexpected ${info.pages}×${info.lines}`);
    const rows = src.prepare('SELECT * FROM pages ORDER BY page_number, line_number').all();
    const seen = new Uint8Array(TOTAL_WORDS + 2);
    let maxPage = 0;
    for (const r of rows) {
      if (r.line_number < 1 || r.line_number > L.lines) throw new Error(`${L.file}: bad line ${r.line_number} on page ${r.page_number}`);
      maxPage = Math.max(maxPage, r.page_number);
      const type = r.line_type === 'surah_name' ? 'surah' : r.line_type === 'basmallah' ? 'bismillah' : r.line_type === 'ayah' ? 'ayah' : null;
      if (!type) throw new Error(`${L.file}: unknown line type ${r.line_type}`);
      if (type === 'ayah') {
        const a = Number(r.first_word_id);
        const b = Number(r.last_word_id);
        if (!(a >= 1 && b >= a && b <= TOTAL_WORDS)) throw new Error(`${L.file}: bad word range on page ${r.page_number}`);
        for (let w = a; w <= b; w++) {
          if (seen[w]) throw new Error(`${L.file}: word ${w} appears twice`);
          seen[w] = 1;
          const owner = wordOwner[w];
          if (!firstPage[L.id].has(owner)) firstPage[L.id].set(owner, r.page_number);
        }
        insLine.run(L.id, r.page_number, r.line_number, type, r.is_centered ? 1 : 0, a, b, null);
      } else {
        insLine.run(L.id, r.page_number, r.line_number, type, r.is_centered ? 1 : 0, null, null, type === 'surah' ? Number(r.surah_number) : null);
      }
    }
    for (let w = 1; w <= TOTAL_WORDS; w++) if (!seen[w]) throw new Error(`${L.file}: word ${w} missing`);
    if (maxPage !== L.pages) throw new Error(`${L.file}: ${maxPage} pages`);
    insLayout.run(L.id, L.name, L.pages, L.lines);
    src.close();
    console.log(`✓ ${L.name}: ${rows.length} lines, all ${TOTAL_WORDS} words placed once`);
  }

  // The 15-line layout must agree with the verse → page mapping already in the database.
  const mismatches = ayahs.filter((a) => firstPage[15].get(a.id) !== a.page);
  if (mismatches.length) throw new Error(`15-line layout disagrees on ${mismatches.length} verse pages, e.g. ${mismatches[0].surah}:${mismatches[0].ayah}`);

  const upd = db.prepare('UPDATE ayahs SET wid = ?, wcount = ?, wmap = ?, page16 = ? WHERE id = ?');
  for (const a of ayahs) {
    const w = wid.get(a.id);
    upd.run(w.first, w.count, w.wmap, firstPage[16].get(a.id), a.id);
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_ayahs_page16 ON ayahs(page16)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_ayahs_wid ON ayahs(wid)');
  db.prepare("INSERT OR REPLACE INTO meta VALUES ('layouts', '15,16')").run();
  db.exec('COMMIT');
  db.exec('VACUUM');
  db.close();
  console.log('✓ 15-line pages match the existing verse/page data for all 6,236 verses');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
