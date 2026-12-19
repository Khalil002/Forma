import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';
import { MIGRATIONS } from './migrations';
import * as schema from './schema';

export const sqlite = openDatabaseSync('forma.db');
sqlite.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;');

export const db = drizzle(sqlite, { schema });
export type Db = typeof db;

/** Applies pending migrations; returns the schema version now in use. */
export function migrate(): number {
  const row = sqlite.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    sqlite.withTransactionSync(() => {
      sqlite.execSync(sql);
      sqlite.execSync(`PRAGMA user_version = ${version + 1}`);
    });
    version += 1;
  }
  return version;
}
