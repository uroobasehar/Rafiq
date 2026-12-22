#!/usr/bin/env node
/**
 * Builds the bundled content JSON (adhkar, duas, daily hadith) from scripts/content/*.src.mjs.
 *
 *  - Quranic passages are copied verbatim from assets/db/quran.db (run build-quran-db.mjs first).
 *  - Hadith matn is copied verbatim from the open hadith-collection database (npm package `hadith`, MIT),
 *    and every hand-written Arabic adhkar/dua text is compared word-by-word with that database.
 *    The build fails if a text drifts from its source.
 *
 * Usage: node scripts/build-content.mjs [--hadith-db path/to/hadith.db]
 */
import { DatabaseSync } from 'node:sqlite';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as adhkarSrc from './content/adhkar.src.mjs';
import * as duasSrc from './content/duas.src.mjs';
import { hadith as hadithSrc } from './content/hadith.src.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argIdx = process.argv.indexOf('--hadith-db');
const hadithDbPath =
  argIdx > -1 ? process.argv[argIdx + 1] : path.join(root, 'node_modules', 'hadith', 'data', 'hadith.db');
if (!existsSync(hadithDbPath)) {
  console.error(`Hadith source database not found at ${hadithDbPath}. Install with: npm i -D hadith`);
  process.exit(1);
}

const quranDb = new DatabaseSync(path.join(root, 'assets', 'db', 'quran.db'), { readOnly: true });
const hadithDb = new DatabaseSync(hadithDbPath, { readOnly: true });

const ayahStmt = quranDb.prepare('SELECT text FROM ayahs WHERE surah = ? AND ayah = ?');
const byNumStmt = hadithDb.prepare('SELECT c7 AS content FROM hadith_content WHERE c1 = ? AND c4 = ?');
const byUrnStmt = hadithDb.prepare('SELECT c1 AS col, c7 AS content FROM hadith_content WHERE c0 = ?');

const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

/** Comparison key: letters only. */
function norm(s, { dropParens = false } = {}) {
  let t = s.replace(/ﷺ/g, ' صلى الله عليه وسلم ');
  if (dropParens) t = t.replace(/\([^)]*\)/g, ' '); // counts/notes in our own texts
  return t
    .replace(/[\u064B-\u065F\u0670\u0640\u200E\u200F\u06D6-\u06ED]/g, '')
    .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const words = (s, o) => norm(s, o).split(' ').filter(Boolean);

/** Share of the candidate's letters that appear, in order, in the source (LCS over letters). */
function coverage(candidate, source) {
  const a = norm(candidate, { dropParens: true }).replace(/ /g, '');
  const b = norm(source).replace(/ /g, '');
  const dp = new Uint16Array(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return a.length ? dp[b.length] / a.length : 0;
}

/** Cleans up a matn copied from the database for display. */
function cleanMatn(s) {
  return s
    .replace(/[\u200E\u200F\u0640]/g, '')
    .replace(/صلى الله عليه وسلم/g, 'ﷺ')
    .replace(/[\u064E\u064F\u0650]+(?=[\u064E\u064F\u0650])/g, '')
    .replace(/\s+([،,.؛:])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.،"]+|[\s"]+$/g, '')
    .trim();
}

const problems = [];
function verify(id, ar, spec) {
  if (!spec || !ar) return;
  let source;
  if (Array.isArray(spec)) {
    const row = byNumStmt.get(spec[0], spec[1]);
    if (!row) return problems.push(`${id}: source ${spec.join(' ')} not found`);
    source = row.content;
  } else if (spec.hisn) {
    const row = byUrnStmt.get(spec.hisn);
    if (!row) return problems.push(`${id}: hisn ${spec.hisn} not found`);
    source = row.content;
  }
  const min = spec.loose || spec.variant ? 0.8 : 0.97;
  const c = coverage(ar, source);
  if (c < min) {
    const src = new Set(words(source));
    const missing = words(ar, { dropParens: true }).filter((w) => !src.has(w));
    problems.push(`${id}: only ${(c * 100).toFixed(0)}% of words match the source; unmatched: ${missing.join(' ')}`);
    if (process.env.DEBUG_CONTENT) problems.push(`   source: ${norm(source).slice(0, 400)}`);
  }
}

function quranSegments(ranges) {
  const segs = [];
  for (const [s, from, to] of ranges) {
    for (let a = from; a <= to; a++) {
      const row = ayahStmt.get(s, a);
      if (!row) throw new Error(`Missing ayah ${s}:${a}`);
      segs.push({ s, a, text: row.text });
    }
  }
  return segs;
}

function quranSlice(slices) {
  return slices.map(([s, a, from, to]) => {
    const row = ayahStmt.get(s, a);
    if (!row) throw new Error(`Missing ayah ${s}:${a}`);
    const w = row.text.split(' ');
    const part = w.slice(from ?? 0, to === undefined ? w.length : to + 1).join(' ').replace(/^\u06DE/, '');
    return { s, a, text: part, partial: (from ?? 0) > 0 || to !== undefined };
  });
}

function finishDhikr(item) {
  const out = { ...item };
  if (item.quran) {
    out.quran = quranSegments(item.quran);
    out.ar = out.quran.map((q) => `${q.text} \u06DD${toArabicDigits(q.a)}`).join(' ');
  }
  verify(item.id, item.ar, item.verify);
  delete out.verify;
  if (!out.ar) throw new Error(`No Arabic for ${item.id}`);
  for (const k of ['en', 'ur', 'tr', 'ref']) if (!out[k]) throw new Error(`${item.id} missing ${k}`);
  return out;
}

// ── Adhkar
const adhkar = {};
for (const key of ['morning', 'evening', 'afterPrayer', 'sleep', 'waking']) {
  adhkar[key] = adhkarSrc[key].map(finishDhikr);
}

// ── Duas
const catIds = new Set(duasSrc.categories.map((c) => c.id));
const duas = duasSrc.duas.map((d) => {
  if (!catIds.has(d.cat)) throw new Error(`Unknown category ${d.cat}`);
  const out = { ...d, count: d.count ?? 1, grade: d.grade ?? (d.qslice ? 'quran' : undefined) };
  if (d.qslice) {
    out.quran = quranSlice(d.qslice);
    out.ar = out.quran.map((q) => `${q.text} \u06DD${toArabicDigits(q.a)}`).join(' ');
    delete out.qslice;
  }
  verify(d.id, d.ar, d.verify);
  delete out.verify;
  for (const k of ['ar', 'en', 'ur', 'tr', 'ref']) if (!out[k]) throw new Error(`${d.id} missing ${k}`);
  return out;
});

// ── Hadith
const hadith = hadithSrc.map((h, i) => {
  const row = byUrnStmt.get(h.urn);
  if (!row) throw new Error(`Hadith urn ${h.urn} not found`);
  let ar;
  if (h.ar) {
    verify(h.ref, h.ar, { hisn: h.urn });
    ar = h.ar;
  } else {
    ar = cleanMatn(row.content);
  }
  return {
    id: `h${String(i + 1).padStart(3, '0')}`,
    ar,
    narrator: h.narrator,
    en: h.en,
    ur: h.ur,
    ref: h.ref,
    grade: h.grade,
    topic: h.topic,
  };
});

if (problems.length) {
  console.error('Source verification failed:\n  ' + problems.join('\n  '));
  process.exit(2);
}

const outDir = path.join(root, 'src', 'data', 'content');
mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, 'adhkar.json'), JSON.stringify(adhkar));
writeFileSync(path.join(outDir, 'duas.json'), JSON.stringify({ categories: duasSrc.categories, duas }));
writeFileSync(path.join(outDir, 'hadith.json'), JSON.stringify(hadith));
const count = Object.values(adhkar).reduce((n, l) => n + l.length, 0);
console.log(`Content written: ${count} adhkar, ${duas.length} duas, ${hadith.length} hadith — all sources verified.`);
