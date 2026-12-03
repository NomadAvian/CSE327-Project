/**
 * SQLite database bootstrap for local note storage.
 * Uses Node's built-in `node:sqlite` (DatabaseSync) for local note storage.
 *
 * Install: none – ships with Node.js >= 22.5
 */

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

let db = null;

/** Opens (or creates) the SQLite database and runs migrations. */
export async function initDb() {
  // const dbPath = path.join(app.getPath('userData'), 'andesite.db');
  // const db = new Database(dbPath);
  // db.pragma('journal_mode = WAL');
  // runMigrations(db);
  // console.log('[sqlite] initDb – stub, implement with better-sqlite3');
  return getDb();
}

/** Returns the shared SQLite database handle, opening it on first use. */
export function getDb() {
  if (!db) {
    const dbPath = process.env.LOCAL_DB_PATH
      ?? path.join(process.env.USER_DATA_DIR ?? path.join(process.env.HOME ?? '.tmp', '.local'), 'andesite', 'andesite.db');
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    db = new DatabaseSync(dbPath);
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
    runMigrations(db);
  }
  return db;
}

function runMigrations(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id         INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
      owner_id  INTEGER NOT NULL DEFAULT 1,
      title     TEXT NOT NULL DEFAULT 'Untitled',
      content   TEXT NOT NULL DEFAULT '',
      format    TEXT NOT NULL DEFAULT 'markdown',
      tags      TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS note_links (
      source_note_id INTEGER NOT NULL,
      target_note_id INTEGER NOT NULL,
      PRIMARY KEY (source_note_id, target_note_id),
      CONSTRAINT note_links_source_fk FOREIGN KEY (source_note_id) REFERENCES notes(id) ON DELETE CASCADE,
      CONSTRAINT note_links_target_fk FOREIGN KEY (target_note_id) REFERENCES notes(id) ON DELETE CASCADE
    );
  `);

  database.exec('CREATE INDEX IF NOT EXISTS notes_owner_deleted ON notes (owner_id, deleted_at)');

  // Note names are unique among notes not deleted
  try {
    database.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS notes_title_unique ON notes (title) WHERE deleted_at IS NULL',
    );
  } catch (error) {
    console.warn('[sqlite] could not create unique note-title index:', error.message);
  }
}
