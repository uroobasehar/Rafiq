/**
 * Where each letter of a word is drawn, for tajweed colours that leave the word exactly as it is without colours.
 *
 * Android shapes every differently styled piece of a text on its own, so colouring part of a word with a nested
 * <Text> breaks the word's joins and ligatures (and makes it wider). The app instead draws the word once in the
 * normal colour and lays a copy of the whole word in the tajweed colour over it, clipped to the coloured letters'
 * horizontal extent. This script finds those extents with HarfBuzz (the shaper Android and Chrome use), once per
 * font, for every word of the Quran that has a tajweed colour in any scheme.
 *
 * Output: quran.db → tajweed_shapes(font, ayah_id, data), font 0 = KFGQPC Hafs, 1 = Amiri Quran.
 *   data = "start.len:c.n.l.r,c.n.l.r…|start.len:…" — for each word (its start and length in the verse text), each
 *   glyph cluster that any scheme colours: its first character (relative to the word), how many characters it
 *   covers, and its left and right edge in thousandths of the word's advance width, measured from the left.
 *
 * Run after build-tajweed.mjs: `node scripts/measure-tajweed.mjs` (Node 22.18+).
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as hb from 'harfbuzzjs';
import { splitWords, verseWordIds } from '../src/core/mushafLayout.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = new DatabaseSync(path.join(root, 'assets/db/quran.db'));

// Keep in sync with src/theme/fonts.ts (adaptQuranText): a one-for-one character swap, so positions still match.
const adapt = (t, f) => (f === 0 ? t : t.replace(/\u0657/g, '\u08F0').replace(/\u065E/g, '\u08F1').replace(/\u0656/g, '\u08F2'));

function loadFont(file) {
  const data = readFileSync(file);
  const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
  return new hb.Font(face);
}
const FONTS = [
  loadFont(path.join(root, 'assets/fonts/UthmanicHafs.otf')),
  loadFont(path.join(root, 'node_modules/@expo-google-fonts/amiri-quran/400Regular/AmiriQuran_400Regular.ttf')),
];

/** "c.n.l.r" for each glyph cluster of `text` that `keep(start, end)` accepts, in character order. */
function clusters(text, f, keep) {
  const buf = new hb.Buffer();
  buf.addText(adapt(text, f));
  buf.guessSegmentProperties();
  hb.shape(FONTS[f], buf);
  const infos = buf.getGlyphInfos();
  const pos = buf.getGlyphPositions();
  buf.destroy?.();
  let total = 0;
  for (const p of pos) total += p.xAdvance;
  if (total <= 0) return null;
  const ext = new Map();
  let x = 0;
  infos.forEach((g, i) => {
    const adv = pos[i].xAdvance;
    if (adv > 0) {
      const e = ext.get(g.cluster) ?? [Infinity, -Infinity];
      e[0] = Math.min(e[0], x);
      e[1] = Math.max(e[1], x + adv);
      ext.set(g.cluster, e);
    } else if (!ext.has(g.cluster)) {
      ext.set(g.cluster, [Infinity, -Infinity]);
    }
    x += adv;
  });
  const out = [];
  const starts = [...ext.keys()].sort((a, b) => a - b);
  starts.forEach((c, i) => {
    const end = starts[i + 1] ?? text.length;
    const [l, r] = ext.get(c);
    if (!Number.isFinite(l) || !keep(c, end)) return;
    out.push(`${c}.${end - c}.${Math.round((l / total) * 1000)}.${Math.round((r / total) * 1000)}`);
  });
  return out.length ? out.join(',') : null;
}

const verses = db.prepare('SELECT id, surah, ayah, text, wid, wcount, wmap FROM ayahs ORDER BY id').all();
const runRows = db.prepare('SELECT scheme, ayah_id, runs FROM tajweed').all();
const runsByVerse = new Map();
for (const r of runRows) {
  if (!r.runs) continue;
  const list = runsByVerse.get(r.ayah_id) ?? [];
  for (const part of r.runs.split(';')) {
    const [s, l] = part.split('.').map(Number);
    list.push([s, s + l]);
  }
  runsByVerse.set(r.ayah_id, list);
}

db.exec('DROP TABLE IF EXISTS tajweed_shapes');
db.exec('CREATE TABLE tajweed_shapes (font INTEGER NOT NULL, ayah_id INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (font, ayah_id)) WITHOUT ROWID');
const insert = db.prepare('INSERT INTO tajweed_shapes (font, ayah_id, data) VALUES (?, ?, ?)');

let words = 0;
let bytes = 0;
db.exec('BEGIN');
for (const v of verses) {
  const runs = runsByVerse.get(v.id);
  if (!runs?.length) continue;
  // Every piece the app draws as one word: the reader's words and the Mushaf's (which may join two).
  const pieces = new Map();
  const add = (list) => {
    let cursor = 0;
    for (const w of list) {
      if (!w) continue;
      const at = v.text.indexOf(w, cursor);
      if (at < 0) continue;
      cursor = at + w.length;
      pieces.set(`${at}.${w.length}`, [at, w]);
    }
  };
  add(splitWords(v.text));
  add([...verseWordIds(v).values()].filter((w) => w));
  for (let f = 0; f < FONTS.length; f++) {
    const parts = [];
    for (const [key, [at, w]] of pieces) {
      if (!runs.some(([s, e]) => s < at + w.length && e > at)) continue;
      const c = clusters(w, f, (cs, ce) => runs.some(([s, e]) => s < at + ce && e > at + cs));
      if (c) parts.push(`${key}:${c}`);
    }
    if (!parts.length) continue;
    const data = parts.join('|');
    words += parts.length;
    bytes += data.length;
    insert.run(f, v.id, data);
  }
}
db.exec('COMMIT');
db.exec('VACUUM');
console.log(`measured ${words} coloured words (both fonts), ${(bytes / 1e6).toFixed(2)} MB of positions`);
