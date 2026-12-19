/**
 * Test double for expo-sqlite's synchronous API, backed by Node's built-in SQLite.
 * Lets the repository layer run against a real SQLite engine in Jest.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');

type Param = string | number | null | bigint | Uint8Array;
const norm = (params: unknown): Param[] => {
  const list = params == null ? [] : Array.isArray(params) ? params : [params];
  return list.map((p) => (p === undefined ? null : typeof p === 'boolean' ? (p ? 1 : 0) : (p as Param)));
};

class Statement {
  constructor(private db: InstanceType<typeof DatabaseSync>, private sql: string) {}
  private run(params: unknown, arrays: boolean) {
    const stmt = this.db.prepare(this.sql);
    const args = norm(params);
    if (stmt.columns().length === 0) {
      const r = stmt.run(...args);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid), rows: [] as unknown[] };
    }
    stmt.setReturnArrays(arrays);
    const rows = stmt.all(...args);
    return { changes: 0, lastInsertRowId: 0, rows };
  }
  executeSync(params?: unknown) {
    const r = this.run(params, false);
    return { changes: r.changes, lastInsertRowId: r.lastInsertRowId, getAllSync: () => r.rows, getFirstSync: () => r.rows[0] ?? null };
  }
  executeForRawResultSync(params?: unknown) {
    const r = this.run(params, true);
    return { changes: r.changes, lastInsertRowId: r.lastInsertRowId, getAllSync: () => r.rows, getFirstSync: () => r.rows[0] ?? null };
  }
  finalizeSync() {}
}

class Database {
  db = new DatabaseSync(':memory:');
  execSync(sql: string) {
    this.db.exec(sql);
  }
  prepareSync(sql: string) {
    return new Statement(this.db, sql);
  }
  getFirstSync<T>(sql: string, ...params: unknown[]): T | null {
    return (this.db.prepare(sql).get(...norm(params.flat())) as T) ?? null;
  }
  getAllSync<T>(sql: string, ...params: unknown[]): T[] {
    return this.db.prepare(sql).all(...norm(params.flat())) as T[];
  }
  runSync(sql: string, ...params: unknown[]) {
    const r = this.db.prepare(sql).run(...norm(params.flat()));
    return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
  }
  withTransactionSync(fn: () => void) {
    this.db.exec('BEGIN');
    try {
      fn();
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
}

export function openDatabaseSync() {
  return new Database();
}
