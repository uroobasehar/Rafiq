#!/usr/bin/env node
/**
 * Builds assets/db/quran.db — the read-only, offline Quran database bundled with the app.
 *
 * Sources (all redistributable, see docs/CREDITS.md):
 *  - Arabic Uthmani (Hafs) text: King Fahd Complex text via QuranEnc, packaged by `quran-json` (CC BY-SA 4.0)
 *  - English: Saheeh International; Urdu: Abul A'la Maududi (Tanzil via `quran-json`)
 *  - Page / juz / hizb / rub / ruku / sajda boundaries of the 604-page Madani Mushaf: `quran-meta` (MIT),
 *    cross-checked by its authors against KFGQPC data and Tanzil.
 *
 * Usage: node scripts/build-quran-db.mjs
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as hafs from 'quran-meta/hafs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const qjDir = path.dirname(require.resolve('quran-json/package.json'));
const read = (f) => JSON.parse(readFileSync(path.join(qjDir, 'dist', f), 'utf8'));

const ar = read('quran.json');
const en = read('quran_en.json');
const ur = read('quran_ur.json');

if (ar.length !== 114) throw new Error('Expected 114 surahs');

/** Strip harakat and Quranic annotation marks, normalise letter variants – used only for search. */
export function normalizeArabic(s) {
  return s
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, '')
    .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/\s+/g, ' ')
    .trim();
}

const outDir = path.join(root, 'assets', 'db');
mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'quran.db');
if (existsSync(outFile)) rmSync(outFile);

const db = new DatabaseSync(outFile);
db.exec(`
PRAGMA journal_mode = DELETE;
PRAGMA page_size = 4096;
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE surahs (
  id INTEGER PRIMARY KEY,
  name_ar TEXT NOT NULL,
  name_translit TEXT NOT NULL,
  meaning_en TEXT NOT NULL,
  meaning_ur TEXT NOT NULL,
  revelation TEXT NOT NULL,
  revelation_order INTEGER NOT NULL,
  ayah_count INTEGER NOT NULL,
  ruku_count INTEGER NOT NULL,
  first_ayah_id INTEGER NOT NULL,
  start_page INTEGER NOT NULL,
  end_page INTEGER NOT NULL
);
CREATE TABLE ayahs (
  id INTEGER PRIMARY KEY,
  surah INTEGER NOT NULL,
  ayah INTEGER NOT NULL,
  text TEXT NOT NULL,
  text_search TEXT NOT NULL,
  en TEXT NOT NULL,
  ur TEXT NOT NULL,
  page INTEGER NOT NULL,
  juz INTEGER NOT NULL,
  hizb INTEGER NOT NULL,
  rub INTEGER NOT NULL,
  ruku INTEGER NOT NULL,
  sajda INTEGER NOT NULL DEFAULT 0,
  rub_start INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX idx_ayahs_sa ON ayahs(surah, ayah);
CREATE INDEX idx_ayahs_page ON ayahs(page);
CREATE INDEX idx_ayahs_juz ON ayahs(juz);
CREATE TABLE juzs (
  id INTEGER PRIMARY KEY,
  first_ayah_id INTEGER NOT NULL,
  last_ayah_id INTEGER NOT NULL,
  start_page INTEGER NOT NULL,
  title_ar TEXT NOT NULL
);
CREATE TABLE pages (
  id INTEGER PRIMARY KEY,
  first_ayah_id INTEGER NOT NULL,
  last_ayah_id INTEGER NOT NULL,
  juz INTEGER NOT NULL,
  hizb INTEGER NOT NULL
);
`);

const insSurah = db.prepare(`INSERT INTO surahs VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
const insAyah = db.prepare(`INSERT INTO ayahs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);

let id = 0;
let sajdaCount = 0;
db.exec('BEGIN');
for (let s = 0; s < 114; s++) {
  const sa = ar[s];
  const se = en[s];
  const su = ur[s];
  const m = hafs.getSurahMeta(s + 1);
  if (sa.verses.length !== m.ayahCount) throw new Error(`Ayah count mismatch in surah ${s + 1}`);
  const firstMeta = hafs.getAyahMeta(m.firstAyahId);
  const lastMeta = hafs.getAyahMeta(m.lastAyahId);
  insSurah.run(
    s + 1,
    sa.name,
    sa.transliteration,
    se.translation,
    su.translation,
    m.isMeccan ? 'meccan' : 'medinan',
    m.surahOrder,
    m.ayahCount,
    m.rukuCount,
    m.firstAyahId,
    firstMeta.page,
    lastMeta.page,
  );
  for (let v = 0; v < sa.verses.length; v++) {
    id++;
    const meta = hafs.getAyahMeta(id);
    if (meta.surah !== s + 1 || meta.ayah !== v + 1) throw new Error(`Meta mismatch at ${id}`);
    const text = sa.verses[v].text.trim();
    if (meta.isSajdahAyah) sajdaCount++;
    insAyah.run(
      id,
      s + 1,
      v + 1,
      text,
      normalizeArabic(text),
      se.verses[v].translation.trim(),
      su.verses[v].translation.trim(),
      meta.page,
      meta.juz,
      meta.hizbId,
      meta.rubAlHizbId,
      meta.ruku,
      meta.isSajdahAyah ? 1 : 0,
      meta.isStartOfQuarter ? 1 : 0,
    );
  }
}
if (id !== 6236) throw new Error(`Expected 6236 ayahs, got ${id}`);
if (sajdaCount !== 15) throw new Error(`Expected 15 sajdas, got ${sajdaCount}`);

const firstWords = (t, n) => t.split(/\s+/).slice(0, n).join(' ');
for (let j = 1; j <= 30; j++) {
  const r = db.prepare('SELECT MIN(id) a, MAX(id) b, MIN(page) p FROM ayahs WHERE juz = ?').get(j);
  const first = db.prepare('SELECT text FROM ayahs WHERE id = ?').get(r.a);
  db.prepare('INSERT INTO juzs VALUES (?,?,?,?,?)').run(j, r.a, r.b, r.p, firstWords(first.text.replace(/\u06DE/g, '').trim(), 3));
}
for (let p = 1; p <= 604; p++) {
  const r = db.prepare('SELECT MIN(id) a, MAX(id) b, MIN(juz) j, MIN(hizb) h FROM ayahs WHERE page = ?').get(p);
  if (!r.a) throw new Error(`Empty page ${p}`);
  db.prepare('INSERT INTO pages VALUES (?,?,?,?,?)').run(p, r.a, r.b, r.j, r.h);
}
const ins = db.prepare('INSERT INTO meta VALUES (?, ?)');
ins.run('schema_version', '1');
ins.run('text_source', 'KFGQPC Uthmani Hafs via QuranEnc (quran-json 3.1.2)');
ins.run('en_source', 'Saheeh International');
ins.run('ur_source', "Abul A'la Maududi");
ins.run('layout', 'Madani Mushaf 604 pages (quran-meta)');
db.exec('COMMIT');
db.exec('VACUUM');
db.close();

console.log(`quran.db written: ${(statSync(outFile).size / 1024 / 1024).toFixed(2)} MB, ${id} ayahs`);
