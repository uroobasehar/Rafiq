/**
 * Adds the printed-Mushaf division markers to assets/db/quran.db → ayahs:
 *
 *   rub, rub_start  quarter of a hizb (1–240). Where the KFGQPC text prints the ۞ quarter sign, the quarter starts
 *                   at that verse (one verse in Tanzil's list, 15:50, is moved to 15:49 this way); surah openings
 *                   that start a quarter carry no sign in the text and keep Tanzil's position.
 *   ruku_end        1 on the last verse of each ruku (Tanzil's 556 rukus)
 *   ruku_no         the ruku's number within its surah (the number printed above ع in Indo-Pak copies)
 *   ruku_len        verses in the ruku (printed below ع)
 *   ruku_juz        the ruku's number within the juz it ends in (printed beside ع)
 *   manzil          1–7, and manzil_start on the first verse of each manzil
 *
 * Run after build-quran-db.mjs: `node scripts/build-markers.mjs` (Node 22.18+).
 */
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ManzilList } from 'quran-meta/hafs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = new DatabaseSync(path.join(root, 'assets/db/quran.db'));

const cols = db.prepare('PRAGMA table_info(ayahs)').all().map((c) => c.name);
for (const c of ['ruku_end', 'ruku_no', 'ruku_len', 'ruku_juz', 'manzil', 'manzil_start']) {
  if (!cols.includes(c)) db.exec(`ALTER TABLE ayahs ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`);
}

const verses = db.prepare('SELECT id, surah, ayah, text, juz, rub, rub_start AS rubStart, ruku FROM ayahs ORDER BY id').all();
if (verses.length !== 6236) throw new Error(`expected 6236 verses, found ${verses.length}`);

// Quarters: follow the printed ۞ sign.
const QUARTER = '\u06DE';
const starts = new Set(verses.filter((v) => v.rubStart).map((v) => v.id));
for (const v of verses) {
  if (!v.text.includes(QUARTER) || starts.has(v.id)) continue;
  // The nearest listed start within two verses is the same quarter, printed one verse away.
  const near = [v.id + 1, v.id - 1, v.id + 2, v.id - 2].find((id) => starts.has(id) && !verses[id - 1].text.includes(QUARTER));
  if (!near) throw new Error(`۞ at ${v.surah}:${v.ayah} has no quarter start nearby`);
  starts.delete(near);
  starts.add(v.id);
  console.log(`quarter start moved from ${verses[near - 1].surah}:${verses[near - 1].ayah} to ${v.surah}:${v.ayah} (as printed)`);
}
if (starts.size !== 240) throw new Error(`expected 240 quarter starts, found ${starts.size}`);
let rub = 0;
const rubOf = verses.map((v) => {
  if (starts.has(v.id)) rub++;
  return rub;
});

// Rukus.
const rukuVerses = new Map();
for (const v of verses) rukuVerses.set(v.ruku, (rukuVerses.get(v.ruku) ?? 0) + 1);
if (rukuVerses.size !== 556) throw new Error(`expected 556 rukus, found ${rukuVerses.size}`);
const firstRukuOfSurah = new Map();
for (const v of verses) if (!firstRukuOfSurah.has(v.surah)) firstRukuOfSurah.set(v.surah, v.ruku);
const rukuEnds = verses.filter((v, i) => verses[i + 1]?.ruku !== v.ruku);
const rukuInJuz = new Map();
const counter = new Map();
for (const v of rukuEnds) {
  // Al-Fatihah stands on its own; the first para's count starts with al-Baqarah.
  if (v.surah === 1) {
    rukuInJuz.set(v.id, 1);
    continue;
  }
  const n = (counter.get(v.juz) ?? 0) + 1;
  counter.set(v.juz, n);
  rukuInJuz.set(v.id, n);
}

// Manzils: ManzilList holds the first verse id of each, with sentinels at both ends.
const manzilStarts = ManzilList.filter((id) => id >= 1 && id <= 6236);
if (manzilStarts.length !== 7) throw new Error(`expected 7 manzils, found ${manzilStarts.length}`);
const manzilOf = (id) => manzilStarts.filter((s) => s <= id).length;

const update = db.prepare('UPDATE ayahs SET rub = ?, rub_start = ?, ruku_end = ?, ruku_no = ?, ruku_len = ?, ruku_juz = ?, manzil = ?, manzil_start = ? WHERE id = ?');
db.exec('BEGIN');
verses.forEach((v, i) => {
  const end = rukuInJuz.has(v.id);
  update.run(
    rubOf[i],
    starts.has(v.id) ? 1 : 0,
    end ? 1 : 0,
    v.ruku - firstRukuOfSurah.get(v.surah) + 1,
    rukuVerses.get(v.ruku),
    end ? rukuInJuz.get(v.id) : 0,
    manzilOf(v.id),
    manzilStarts.includes(v.id) ? 1 : 0,
    v.id,
  );
});
db.exec('COMMIT');
db.close();
console.log(`Markers written: 240 quarters, ${rukuEnds.length} rukus, 7 manzils.`);
