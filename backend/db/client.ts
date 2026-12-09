import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { SEED_CATEGORIES } from "./seed";

export type DB = BetterSQLite3Database<typeof schema>;

/** Opens (or creates) a database, applies migrations and seeds categories. */
export function openDb(file: string): DB {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  db.insert(schema.categories).values(SEED_CATEGORIES).onConflictDoNothing().run();
  return db;
}

const globalForDb = globalThis as unknown as { __ledgerlensDb?: DB };

/** Shared app database, reused across hot reloads in dev. */
export function getDb(): DB {
  if (!globalForDb.__ledgerlensDb) {
    globalForDb.__ledgerlensDb = openDb(process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "finance.db"));
  }
  return globalForDb.__ledgerlensDb;
}
