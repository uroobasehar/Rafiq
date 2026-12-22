/**
 * Test double for expo-sqlite backed by Node's built-in SQLite, so repository tests run real SQL:
 * the app database lives in memory and the Quran database is the bundled assets/db/quran.db.
 */
import path from 'node:path';

const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

type Value = string | number | bigint | null | Uint8Array;

function bindings(params: unknown[]): Value[] | Record<string, Value> {
  const list = params.length === 1 && Array.isArray(params[0]) ? (params[0] as unknown[]) : params;
  if (list.length === 1 && list[0] && typeof list[0] === 'object' && !(list[0] instanceof Uint8Array)) {
    const out: Record<string, Value> = {};
    for (const [k, v] of Object.entries(list[0] as Record<string, unknown>)) out[k] = norm(v);
    return out;
  }
  return list.map(norm);
}

function norm(v: unknown): Value {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v as Value;
}

class NodeSQLiteDatabase {
  constructor(private readonly db: InstanceType<typeof DatabaseSync>) {}

  private stmt(sql: string, params: unknown[]) {
    const b = bindings(params);
    const st = this.db.prepare(sql);
    return { st, b };
  }

  async execAsync(sql: string) {
    this.db.exec(sql);
  }

  async runAsync(sql: string, ...params: unknown[]) {
    const { st, b } = this.stmt(sql, params);
    const r = Array.isArray(b) ? st.run(...b) : st.run(b);
    return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
  }

  async getFirstAsync<T>(sql: string, ...params: unknown[]): Promise<T | null> {
    const { st, b } = this.stmt(sql, params);
    const row = Array.isArray(b) ? st.get(...b) : st.get(b);
    return (row ? { ...row } : null) as T | null;
  }

  async getAllAsync<T>(sql: string, ...params: unknown[]): Promise<T[]> {
    const { st, b } = this.stmt(sql, params);
    const rows = Array.isArray(b) ? st.all(...b) : st.all(b);
    return rows.map((r) => ({ ...r })) as T[];
  }

  async withTransactionAsync(fn: () => Promise<void>) {
    this.db.exec('BEGIN');
    try {
      await fn();
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  async closeAsync() {
    this.db.close();
  }
}

const QURAN = path.join(__dirname, '..', '..', 'assets', 'db', 'quran.db');

export async function openDatabaseAsync(name: string) {
  return new NodeSQLiteDatabase(name.startsWith('quran') ? new DatabaseSync(QURAN, { readOnly: true }) : new DatabaseSync(':memory:'));
}
export async function importDatabaseFromAssetAsync() {}
export async function deleteDatabaseAsync() {}
export type SQLiteDatabase = NodeSQLiteDatabase;
