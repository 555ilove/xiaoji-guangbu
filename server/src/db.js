import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

let db = null;

function createEntriesTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('moment','movie','gym','ledger')),
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      title TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      sub TEXT NOT NULL DEFAULT '',
      media_id TEXT,
      video INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 0,
      client_ref TEXT,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_entries_user_date
      ON entries(user_id, deleted_at, date DESC, time DESC);
    CREATE INDEX IF NOT EXISTS idx_entries_user_kind
      ON entries(user_id, deleted_at, kind);
    CREATE INDEX IF NOT EXISTS idx_entries_user_updated
      ON entries(user_id, updated_at DESC);
  `);
}

function migrateEntriesForLedger(db) {
  const table = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'entries'")
    .get();
  if (!table?.sql || table.sql.includes("'ledger'")) return;

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.exec(`
      DROP INDEX IF EXISTS idx_entries_user_date;
      DROP INDEX IF EXISTS idx_entries_user_kind;
      DROP INDEX IF EXISTS idx_entries_user_updated;
      ALTER TABLE entries RENAME TO entries_legacy;
    `);
    createEntriesTable(db);
    db.exec(`
      INSERT INTO entries (
        id, user_id, kind, date, time, title, note, sub, media_id, video,
        is_sample, client_ref, payload_json, created_at, updated_at, deleted_at
      )
      SELECT
        id, user_id, kind, date, time, title, note, sub, media_id, video,
        is_sample, NULL, payload_json, created_at, updated_at, deleted_at
      FROM entries_legacy;
      DROP TABLE entries_legacy;
      PRAGMA user_version = 2;
      COMMIT;
    `);
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

function ensureEntryColumns(db) {
  const columns = new Set(
    db.prepare('PRAGMA table_info(entries)').all().map(column => column.name)
  );
  if (!columns.has('client_ref')) {
    db.exec('ALTER TABLE entries ADD COLUMN client_ref TEXT;');
  }
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_entries_user_client_ref
      ON entries(user_id, client_ref)
      WHERE client_ref IS NOT NULL;
  `);
}

function ensureUserColumns(db) {
  const columns = new Set(
    db.prepare('PRAGMA table_info(users)').all().map(column => column.name)
  );
  if (!columns.has('planet')) {
    db.exec("ALTER TABLE users ADD COLUMN planet TEXT NOT NULL DEFAULT 'earth';");
  }
}

export function getDb(customDbPath = null) {
  if (db) return db;
  const dbFile = customDbPath || config.dbPath;
  fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  fs.mkdirSync(config.uploadDir, { recursive: true });

  db = new DatabaseSync(dbFile);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      openid TEXT UNIQUE,
      nickname TEXT NOT NULL DEFAULT '旅人',
      theme TEXT NOT NULL DEFAULT 'cyan',
      welcome_bg TEXT NOT NULL DEFAULT 'river',
      planet TEXT NOT NULL DEFAULT 'earth',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      orig_name TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
      size INTEGER NOT NULL DEFAULT 0,
      is_video INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reminder_grants (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      template_id TEXT NOT NULL,
      granted_at TEXT NOT NULL,
      consumed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reminder_deliveries (
      user_id TEXT NOT NULL,
      entry_id TEXT NOT NULL,
      air_time TEXT NOT NULL,
      status TEXT NOT NULL,
      sent_at TEXT,
      error TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (user_id, entry_id, air_time),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

  `);

  createEntriesTable(db);
  migrateEntriesForLedger(db);
  ensureEntryColumns(db);
  ensureUserColumns(db);
  return db;
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}
