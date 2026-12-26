/**
 * Tajweed colours for the Quran text in assets/db/quran.db, computed once at build time.
 *
 * The rulings come from the @quran.ws/tajweed engine (MIT) and its rule corpus (CC BY 4.0); the colours and the
 * order in which two rulings on one letter are drawn come from the printed-mushaf legends in
 * @quran.ws/tajweed-schemes (CC BY 4.0). Both run on the app's own KFGQPC Hafs text, so the positions match the
 * text that is drawn.
 *
 * Output:
 *   quran.db → tajweed(scheme, ayah_id, runs)   runs = "start.len.legend;…" in UTF-16 units (= code points: the
 *                                               text is all in the BMP), widened to whole letters so a colour never
 *                                               splits a letter from its marks.
 *   src/data/tajweedSchemes.json                each scheme's legend (colour and printed label), in table order.
 *
 * Run after build-quran-db.mjs: `node scripts/build-tajweed.mjs` (Node 22.18+).
 */
import { DatabaseSync } from 'node:sqlite';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { applyScheme, schemeLegend, Tajweed } from '@quran.ws/tajweed';

// JSON data packages (loaded with require so no import attributes are needed).
const require = createRequire(import.meta.url);
const corpus = require('@quran.ws/tajweed-rules');
const lafz = require('@quran.ws/tajweed-schemes/lafz-e-noor');
const sixteen = require('@quran.ws/tajweed-schemes/tajweed-quran-16-line');
const maarifa = require('@quran.ws/tajweed-schemes/dar-al-maarifa');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = new DatabaseSync(path.join(root, 'assets/db/quran.db'));

/** Table order = the scheme number stored in the database. Ids are the app's own (settings keep them). */
const SCHEMES = [
  { id: 'indopak7', scheme: lafz, ur: null },
  {
    id: 'indopak4',
    scheme: sixteen,
    // The 16-line print has Arabic and English legends; these are the same terms as printed in Urdu copies.
    ur: { Tafkheem: 'تفخیم', Qalqala: 'قلقلہ', Ghunna: 'غنہ', Ikhfa: 'اخفاء' },
  },
  { id: 'arabic', scheme: maarifa, ur: null },
];

const verses = db.prepare('SELECT id, text FROM ayahs ORDER BY id').all();
if (verses.length !== 6236) throw new Error(`expected 6236 verses, found ${verses.length}`);
for (const v of verses) if (/[\uD800-\uDFFF]/.test(v.text)) throw new Error(`verse ${v.id} has characters outside the BMP`);

const engine = new Tajweed(corpus);
const started = Date.now();
const spansByVerse = verses.map((v) => engine.analyze(v.text));
console.log(`analysed ${verses.length} verses in ${Date.now() - started} ms`);

const MARK = /\p{M}/u;

/** Legends printed in capitals (QALQALA) read better in a list as Qalqala; mixed-case labels stay as printed. */
const titleCase = (s) => (s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : s);

db.exec('DROP TABLE IF EXISTS tajweed');
db.exec('CREATE TABLE tajweed (scheme INTEGER NOT NULL, ayah_id INTEGER NOT NULL, runs TEXT NOT NULL, PRIMARY KEY (scheme, ayah_id)) WITHOUT ROWID');
const insert = db.prepare('INSERT INTO tajweed (scheme, ayah_id, runs) VALUES (?, ?, ?)');

const meta = [];
db.exec('BEGIN');
SCHEMES.forEach(({ id, scheme, ur }, n) => {
  const legend = schemeLegend(scheme);
  const legendOf = new Map();
  legend.forEach((e, i) => e.classIds.forEach((c) => legendOf.set(c, i)));
  const rank = new Map(scheme.classes.map((c) => [c.id, c.priority]));
  let bytes = 0;
  let coloured = 0;
  verses.forEach((v, vi) => {
    const text = v.text;
    const cls = new Array(text.length).fill(-1);
    const pri = new Array(text.length).fill(Infinity);
    for (const s of applyScheme(text, spansByVerse[vi], scheme)) {
      const li = legendOf.get(s.classId);
      if (li === undefined) throw new Error(`${id}: class ${s.classId} not in the legend`);
      const p = rank.get(s.classId) ?? 99;
      for (let i = s.start; i < s.end; i++) {
        if (p < pri[i]) {
          pri[i] = p;
          cls[i] = li;
        }
      }
    }
    // Whole letters: a letter and the marks written on it take one colour (the highest-ranked one among them).
    let i = 0;
    while (i < text.length) {
      let j = i + 1;
      while (j < text.length && MARK.test(text[j])) j++;
      let best = -1;
      let bestP = Infinity;
      for (let k = i; k < j; k++) {
        if (cls[k] >= 0 && pri[k] < bestP) {
          bestP = pri[k];
          best = cls[k];
        }
      }
      for (let k = i; k < j; k++) cls[k] = best;
      i = j;
    }
    // Spaces never carry a colour (tokens are cut there anyway).
    for (let k = 0; k < text.length; k++) if (/\s/.test(text[k])) cls[k] = -1;
    const runs = [];
    for (let k = 0; k < text.length; ) {
      if (cls[k] < 0) {
        k++;
        continue;
      }
      let e = k + 1;
      while (e < text.length && cls[e] === cls[k]) e++;
      runs.push(`${k}.${e - k}.${cls[k]}`);
      coloured += e - k;
      k = e;
    }
    if (runs.length) {
      const s = runs.join(';');
      bytes += s.length;
      insert.run(n, v.id, s);
    }
  });
  meta.push({
    id,
    source: scheme.id,
    name: scheme.name,
    shortName: scheme.shortName,
    legend: legend.map((e) => ({ color: e.color, label: { ar: e.label.ar ?? e.label.en, en: titleCase(e.label.en ?? e.label.ar), ur: e.label.ur ?? ur?.[e.label.en] ?? e.label.ar } })),
  });
  console.log(`${id} (${scheme.id}): ${legend.length} colours, ${coloured} letters coloured, ${(bytes / 1024).toFixed(0)} KB`);
});
db.exec('COMMIT');
db.exec('VACUUM');

writeFileSync(
  path.join(root, 'src/data/tajweedSchemes.json'),
  JSON.stringify({ corpus: corpus.version ?? null, schemes: meta }, null, 2) + '\n',
);
console.log('wrote src/data/tajweedSchemes.json');
