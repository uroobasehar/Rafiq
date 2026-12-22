/**
 * Measures every printed Mushaf line with the app's Quran fonts, so the reader can pick a font size that fits
 * the widest line of each page exactly (no clipping, no guesswork).
 *
 * For each verse line of both layouts it stores, in assets/db/quran.db → layout_lines:
 *   tokens     how many separately drawn pieces the line has (words and verse-number ornaments)
 *   em_hafs    total advance width of those pieces in the KFGQPC Hafs font, in em
 *   em_amiri   the same in Amiri Quran
 *
 * The text is shaped with HarfBuzz exactly as the reader draws it (same word splitting, same verse markers,
 * same Amiri tanween mapping). Run after build-layouts.mjs: `node scripts/measure-lines.mjs`
 * (Node 22.18 or newer, which runs the imported TypeScript module directly).
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as hb from 'harfbuzzjs';
import { lineTokens } from '../src/core/mushafLayout.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB = path.join(root, 'assets/db/quran.db');

// Keep in sync with src/theme/fonts.ts (adaptQuranText / ayahEndMarker).
const adapt = (t, f) => (f === 'hafs' ? t : t.replace(/\u0657/g, '\u08F0').replace(/\u065E/g, '\u08F1').replace(/\u0656/g, '\u08F2'));
const marker = (n, f) => {
  const d = String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);
  return f === 'hafs' ? d : `\u06DD${d}`;
};

function loadFont(file) {
  const data = readFileSync(file);
  const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
  const font = new hb.Font(face);
  return { font, upem: face.upem };
}

const FONTS = {
  hafs: loadFont(path.join(root, 'assets/fonts/UthmanicHafs.otf')),
  amiri: loadFont(path.join(root, 'node_modules/@expo-google-fonts/amiri-quran/400Regular/AmiriQuran_400Regular.ttf')),
};

const cache = { hafs: new Map(), amiri: new Map() };
function widthEm(text, f) {
  const hit = cache[f].get(text);
  if (hit !== undefined) return hit;
  const { font, upem } = FONTS[f];
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(font, buf);
  let w = 0;
  for (const p of buf.getGlyphPositions()) w += p.xAdvance;
  buf.destroy?.();
  const em = w / upem;
  cache[f].set(text, em);
  return em;
}

const db = new DatabaseSync(DB);
const cols = db.prepare('PRAGMA table_info(layout_lines)').all().map((c) => c.name);
for (const [c, type] of [['tokens', 'INTEGER'], ['em_hafs', 'REAL'], ['em_amiri', 'REAL']]) {
  if (!cols.includes(c)) db.exec(`ALTER TABLE layout_lines ADD COLUMN ${c} ${type} NOT NULL DEFAULT 0`);
}

const verses = db.prepare('SELECT id, surah, ayah, text, wid, wcount, wmap FROM ayahs ORDER BY id').all();
const byWord = [];
for (const v of verses) for (let w = v.wid; w < v.wid + v.wcount; w++) byWord[w] = v;

const lines = db
  .prepare("SELECT layout, page, line, type, centered, first_word AS firstWord, last_word AS lastWord, surah FROM layout_lines WHERE type = 'ayah'")
  .all();
const update = db.prepare('UPDATE layout_lines SET tokens = ?, em_hafs = ?, em_amiri = ? WHERE layout = ? AND page = ? AND line = ?');

let widest = { hafs: 0, amiri: 0 };
db.exec('BEGIN');
for (const l of lines) {
  const first = byWord[l.firstWord];
  const last = byWord[l.lastWord];
  const candidates = verses.slice(first.id - 1, last.id);
  const toks = lineTokens({ ...l, centered: !!l.centered }, candidates);
  let h = 0;
  let a = 0;
  for (const t of toks) {
    if (t.text == null) {
      h += widthEm(marker(t.ayah, 'hafs'), 'hafs');
      a += widthEm(marker(t.ayah, 'amiri'), 'amiri');
    } else {
      h += widthEm(t.text, 'hafs');
      a += widthEm(adapt(t.text, 'amiri'), 'amiri');
    }
  }
  if (toks.length === 0) throw new Error(`empty line ${l.layout}/${l.page}/${l.line}`);
  widest = { hafs: Math.max(widest.hafs, h), amiri: Math.max(widest.amiri, a) };
  update.run(toks.length, Math.round(h * 1000) / 1000, Math.round(a * 1000) / 1000, l.layout, l.page, l.line);
}
db.exec('COMMIT');
db.exec('VACUUM');
db.close();
console.log(`Measured ${lines.length} lines. Widest line: ${widest.hafs.toFixed(2)} em (Hafs), ${widest.amiri.toFixed(2)} em (Amiri).`);
