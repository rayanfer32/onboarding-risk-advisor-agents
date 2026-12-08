import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

export type SqliteDb = DatabaseSync;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createDatabase(dbPath: string): SqliteDb {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);
  return db;
}

let defaultDb: SqliteDb | null = null;

export function getDb(): SqliteDb {
  if (!defaultDb) {
    const dbPath = process.env.DATABASE_PATH || './data/onboarding.db';
    defaultDb = createDatabase(dbPath);
  }
  return defaultDb;
}
