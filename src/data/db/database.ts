import * as SQLite from 'expo-sqlite';

/**
 * Local persistence (the app's "Room" layer): one read-only bundled Quran database and one
 * read-write user database with versioned migrations. Everything stays on the device.
 */

/** Bump the suffix whenever assets/db/quran.db changes, so devices import the new copy. */
const QURAN_DB_NAME = 'quran_v6.db';
const APP_DB_NAME = 'rafiq.db';

type Migration = (db: SQLite.SQLiteDatabase) => Promise<void>;

const MIGRATIONS: Migration[] = [
  // v1 — initial schema
  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS prayer_log (
        date TEXT NOT NULL,
        prayer TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (date, prayer)
      );
      CREATE INDEX IF NOT EXISTS idx_prayer_log_date ON prayer_log(date);

      CREATE TABLE IF NOT EXISTS goals (
        id TEXT PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        target INTEGER NOT NULL DEFAULT 1,
        unit TEXT NOT NULL DEFAULT 'times',
        icon TEXT NOT NULL DEFAULT 'star-four-points',
        color TEXT NOT NULL DEFAULT 'emerald',
        days TEXT NOT NULL DEFAULT '1111111',
        reminder TEXT,
        sort INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1,
        builtin TEXT,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS goal_entries (
        goal_id TEXT NOT NULL,
        date TEXT NOT NULL,
        value INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (goal_id, date)
      );
      CREATE INDEX IF NOT EXISTS idx_goal_entries_date ON goal_entries(date);

      CREATE TABLE IF NOT EXISTS quran_daily (
        date TEXT PRIMARY KEY NOT NULL,
        pages INTEGER NOT NULL DEFAULT 0,
        ayahs INTEGER NOT NULL DEFAULT 0,
        seconds INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS quran_daily_pages (
        date TEXT NOT NULL,
        page INTEGER NOT NULL,
        PRIMARY KEY (date, page)
      );

      CREATE TABLE IF NOT EXISTS quran_pages_read (
        page INTEGER PRIMARY KEY NOT NULL,
        cycle INTEGER NOT NULL DEFAULT 1,
        read_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bookmarks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        surah INTEGER NOT NULL,
        ayah INTEGER NOT NULL,
        page INTEGER NOT NULL,
        note TEXT,
        color TEXT NOT NULL DEFAULT 'gold',
        created_at INTEGER NOT NULL,
        UNIQUE (surah, ayah)
      );

      CREATE TABLE IF NOT EXISTS tasbeeh_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dhikr_id TEXT NOT NULL,
        count INTEGER NOT NULL,
        target INTEGER NOT NULL,
        date TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tasbeeh_date ON tasbeeh_sessions(date);

      CREATE TABLE IF NOT EXISTS tasbeeh_custom (
        id TEXT PRIMARY KEY NOT NULL,
        ar TEXT NOT NULL,
        label TEXT NOT NULL,
        target INTEGER NOT NULL DEFAULT 33,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS fasting_log (
        date TEXT PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL,
        status TEXT NOT NULL,
        note TEXT,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS adhkar_log (
        date TEXT NOT NULL,
        category TEXT NOT NULL,
        completed_at INTEGER NOT NULL,
        PRIMARY KEY (date, category)
      );

      CREATE TABLE IF NOT EXISTS charity_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        amount REAL NOT NULL DEFAULT 0,
        note TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_charity_date ON charity_log(date);

      CREATE TABLE IF NOT EXISTS achievements (
        id TEXT PRIMARY KEY NOT NULL,
        unlocked_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS khatm_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        completed_at INTEGER NOT NULL
      );
    `);
  },

  // v2 — habit planner (periods, plan settings), per-layout reading log, surah completions, tafsir cache
  async (db) => {
    await db.execAsync(`
      ALTER TABLE goals ADD COLUMN period TEXT NOT NULL DEFAULT 'daily';
      ALTER TABLE goals ADD COLUMN meta TEXT NOT NULL DEFAULT '{}';

      CREATE TABLE IF NOT EXISTS quran_read_pages (
        date TEXT NOT NULL,
        layout INTEGER NOT NULL,
        page INTEGER NOT NULL,
        PRIMARY KEY (date, layout, page)
      );
      INSERT OR IGNORE INTO quran_read_pages (date, layout, page) SELECT date, 15, page FROM quran_daily_pages;
      CREATE INDEX IF NOT EXISTS idx_quran_read_pages_date ON quran_read_pages(date);

      CREATE TABLE IF NOT EXISTS quran_khatm_pages (
        layout INTEGER NOT NULL,
        page INTEGER NOT NULL,
        read_at INTEGER NOT NULL,
        PRIMARY KEY (layout, page)
      );
      INSERT OR IGNORE INTO quran_khatm_pages (layout, page, read_at) SELECT 15, page, read_at FROM quran_pages_read;

      CREATE TABLE IF NOT EXISTS surah_reads (
        date TEXT NOT NULL,
        surah INTEGER NOT NULL,
        completed_at INTEGER NOT NULL,
        PRIMARY KEY (date, surah)
      );

      CREATE TABLE IF NOT EXISTS tafsir_cache (
        source TEXT NOT NULL,
        surah INTEGER NOT NULL,
        ayah INTEGER NOT NULL,
        translation TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '[]',
        PRIMARY KEY (source, surah, ayah)
      );
      CREATE TABLE IF NOT EXISTS tafsir_intro (
        source TEXT NOT NULL,
        surah INTEGER NOT NULL,
        text TEXT NOT NULL,
        PRIMARY KEY (source, surah)
      );
    `);
  },
  // v3 — hifz: memorised verses and their revision state, test sessions, and the words recited wrongly
  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS hifz_ayah (
        ayah_id INTEGER PRIMARY KEY,
        memorized_at TEXT,
        last_review TEXT,
        strength REAL NOT NULL DEFAULT 0,
        reviews INTEGER NOT NULL DEFAULT 0,
        mistakes INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_hifz_ayah_mem ON hifz_ayah(memorized_at);
      CREATE TABLE IF NOT EXISTS hifz_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        kind TEXT NOT NULL,
        first_ayah INTEGER NOT NULL,
        last_ayah INTEGER NOT NULL,
        words INTEGER NOT NULL,
        correct INTEGER NOT NULL,
        wrong INTEGER NOT NULL,
        skipped INTEGER NOT NULL,
        extra INTEGER NOT NULL,
        hints INTEGER NOT NULL,
        duration INTEGER NOT NULL,
        mode TEXT NOT NULL,
        passed INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_hifz_sessions_date ON hifz_sessions(date);
      CREATE TABLE IF NOT EXISTS hifz_mistakes (
        session_id INTEGER NOT NULL,
        word_id INTEGER NOT NULL,
        ayah_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        heard TEXT,
        date TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_hifz_mistakes_word ON hifz_mistakes(word_id);
    `);
  },
];

let appDbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let quranDbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    await db.withTransactionAsync(async () => {
      await MIGRATIONS[version](db);
    });
    version++;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}

export function getAppDb(): Promise<SQLite.SQLiteDatabase> {
  if (!appDbPromise) {
    appDbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(APP_DB_NAME);
      await migrate(db);
      return db;
    })().catch((e) => {
      appDbPromise = null;
      throw e;
    });
  }
  return appDbPromise;
}

export function getQuranDb(): Promise<SQLite.SQLiteDatabase> {
  if (!quranDbPromise) {
    quranDbPromise = (async () => {
      await SQLite.importDatabaseFromAssetAsync(QURAN_DB_NAME, {
        assetId: require('../../../assets/db/quran.db'),
      });
      const db = await SQLite.openDatabaseAsync(QURAN_DB_NAME);
      const check = await db.getFirstAsync<{ n: number; l: number }>(
        "SELECT (SELECT COUNT(*) FROM ayahs) AS n, (SELECT COUNT(*) FROM layouts) AS l",
      );
      if (!check || check.n !== 6236 || check.l < 2) throw new Error('Quran database is incomplete');
      // Free the space of previous bundled copies, if this device still has them.
      for (const old of ['quran_v1.db', 'quran_v2.db', 'quran_v3.db', 'quran_v4.db', 'quran_v5.db']) void SQLite.deleteDatabaseAsync(old).catch(() => undefined);
      return db;
    })().catch((e) => {
      quranDbPromise = null;
      throw e;
    });
  }
  return quranDbPromise;
}

/** Wipes user data (Settings → Reset). The Quran database is untouched. */
export async function resetUserData() {
  const db = await getAppDb();
  await db.execAsync(`
    DELETE FROM prayer_log; DELETE FROM goal_entries; DELETE FROM quran_daily; DELETE FROM quran_daily_pages; DELETE FROM quran_pages_read;
    DELETE FROM quran_read_pages; DELETE FROM quran_khatm_pages; DELETE FROM surah_reads;
    DELETE FROM bookmarks; DELETE FROM tasbeeh_sessions; DELETE FROM tasbeeh_custom; DELETE FROM fasting_log;
    DELETE FROM adhkar_log; DELETE FROM charity_log; DELETE FROM achievements; DELETE FROM khatm_log;
    DELETE FROM goals WHERE builtin IS NULL;
    DELETE FROM hifz_ayah; DELETE FROM hifz_sessions; DELETE FROM hifz_mistakes;
  `);
}
