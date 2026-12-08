import { fileURLToPath } from 'node:url';
import type { SqliteDb } from './database.js';
import { getDb } from './database.js';
import { SYNTHETIC_CASES } from './seedData.js';

export function seedIfEmpty(db: SqliteDb): number {
  const row = db.prepare('SELECT COUNT(*) as count FROM cases').get() as { count: number };
  if (row.count > 0) return 0;

  const insert = db.prepare(`
    INSERT INTO cases (id, title, status, autonomy_mode, payload_json, created_at, updated_at)
    VALUES (?, ?, 'NEW', ?, ?, ?, ?)
  `);

  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    for (const c of SYNTHETIC_CASES) {
      insert.run(c.id, c.title, c.autonomyMode, JSON.stringify(c.payload), now, now);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return SYNTHETIC_CASES.length;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const db = getDb();
  const inserted = seedIfEmpty(db);
  console.log(`Seeded ${inserted} synthetic onboarding cases.`);
}
