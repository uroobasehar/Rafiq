/**
 * Stores the Tanzil Simple text (standard spelling) unchanged in assets/db/quran.db → ayahs.simple, for the hifz
 * checker. See scripts/data/tanzil/README.md. Run after build-quran-db.mjs (Node 22.18+).
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'scripts/data/tanzil/quran-simple.json');
const raw = readFileSync(file);
const SHA256 = 'b0072fbb35ea7ad71959759530d75a2644a09d6e5085c4785a3a4ca7cbc46bd7';
const sum = createHash('sha256').update(raw).digest('hex');
if (sum !== SHA256) throw new Error(`quran-simple.json changed (sha256 ${sum}); it must stay verbatim`);
const verses = JSON.parse(raw.toString('utf8'));
if (!Array.isArray(verses) || verses.length !== 6236) throw new Error('expected 6236 verses');

const db = new DatabaseSync(path.join(root, 'assets/db/quran.db'));
const cols = db.prepare('PRAGMA table_info(ayahs)').all().map((c) => c.name);
if (!cols.includes('simple')) db.exec("ALTER TABLE ayahs ADD COLUMN simple TEXT NOT NULL DEFAULT ''");
const update = db.prepare('UPDATE ayahs SET simple = ? WHERE id = ?');
db.exec('BEGIN');
verses.forEach((v, i) => update.run(v, i + 1));
db.exec('COMMIT');
db.close();
console.log('Stored the Tanzil Simple text for 6236 verses.');
