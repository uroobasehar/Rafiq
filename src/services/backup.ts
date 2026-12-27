import * as Application from 'expo-application';
import { getAppDb } from '@/data/db/database';
import { useSettings, type SettingsState } from '@/stores/settingsStore';

/**
 * A complete copy of the user's own data as one JSON document: the settings and every table of the app database,
 * except caches that can be downloaded again (Tafheem notes). Used for the backup file and for the cloud backup.
 */
export const BACKUP_FORMAT = 'rafeeq-backup';
export const BACKUP_VERSION = 1;
const SKIP_TABLES = new Set(['tafsir_cache', 'tafsir_intro']);

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  app: string;
  settings: Partial<SettingsState>;
  tables: Record<string, { columns: string[]; rows: unknown[][] }>;
}

/** Settings worth carrying to another phone (everything the user chose; not run-time flags). */
function portableSettings(): Partial<SettingsState> {
  const s = useSettings.getState() as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s)) {
    if (typeof v === 'function' || k === 'hydrated' || k === 'pdfMushafs' || k === 'mushafSource' || k === 'lastPdfSource') continue;
    out[k] = v;
  }
  return out as Partial<SettingsState>;
}

export async function createBackup(): Promise<Backup> {
  const db = await getAppDb();
  const names = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%_fts%'");
  const tables: Backup['tables'] = {};
  for (const { name } of names) {
    if (SKIP_TABLES.has(name)) continue;
    const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info("${name}")`);
    const columns = cols.map((c) => c.name);
    const rows = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM "${name}"`);
    tables[name] = { columns, rows: rows.map((r) => columns.map((c) => r[c] ?? null)) };
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    app: Application.nativeApplicationVersion ?? 'dev',
    settings: portableSettings(),
    tables,
  };
}

export function parseBackup(json: string): Backup {
  const b = JSON.parse(json) as Backup;
  if (!b || b.format !== BACKUP_FORMAT || typeof b.tables !== 'object') throw new Error('not-a-backup');
  if (b.version > BACKUP_VERSION) throw new Error('newer-version');
  return b;
}

/** Replaces this phone's data with the backup's (tables that exist in both; columns matched by name). */
export async function restoreBackup(b: Backup): Promise<{ tables: number; rows: number }> {
  const db = await getAppDb();
  let tables = 0;
  let rows = 0;
  await db.withTransactionAsync(async () => {
    for (const [name, t] of Object.entries(b.tables)) {
      if (SKIP_TABLES.has(name) || !/^[a-z_][a-z0-9_]*$/i.test(name)) continue;
      const cols = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info("${name}")`)).map((c) => c.name);
      if (!cols.length) continue;
      const use = t.columns.map((c, i) => [c, i] as const).filter(([c]) => cols.includes(c));
      if (!use.length) continue;
      await db.runAsync(`DELETE FROM "${name}"`);
      const sql = `INSERT OR REPLACE INTO "${name}" (${use.map(([c]) => `"${c}"`).join(', ')}) VALUES (${use.map(() => '?').join(', ')})`;
      for (const r of t.rows) {
        await db.runAsync(sql, ...use.map(([, i]) => r[i] as never));
        rows++;
      }
      tables++;
    }
  });
  const { set } = useSettings.getState();
  const keep = { onboarded: true } as Partial<SettingsState>;
  set({ ...(b.settings as Partial<SettingsState>), ...keep });
  return { tables, rows };
}
