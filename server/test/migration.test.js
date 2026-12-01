import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rizhi-migration-test-'));
const dbPath = path.join(tmpDir, 'legacy.sqlite');
const uploadDir = path.join(tmpDir, 'uploads');

const legacy = new DatabaseSync(dbPath);
legacy.exec(`
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    openid TEXT UNIQUE,
    nickname TEXT NOT NULL DEFAULT '旅人',
    theme TEXT NOT NULL DEFAULT 'cyan',
    welcome_bg TEXT NOT NULL DEFAULT 'river',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE media (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    orig_name TEXT NOT NULL DEFAULT '',
    mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    size INTEGER NOT NULL DEFAULT 0,
    is_video INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('moment','movie','gym')),
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    title TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    sub TEXT NOT NULL DEFAULT '',
    media_id TEXT,
    video INTEGER NOT NULL DEFAULT 0,
    is_sample INTEGER NOT NULL DEFAULT 0,
    payload_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  INSERT INTO users (
    id, openid, nickname, theme, welcome_bg, created_at, updated_at
  ) VALUES (
    'u_legacy', 'dev_legacy', '旧用户', 'cyan', 'river',
    '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z'
  );
  INSERT INTO entries (
    id, user_id, kind, date, time, title, note, sub, media_id, video,
    is_sample, payload_json, created_at, updated_at, deleted_at
  ) VALUES (
    'e_legacy', 'u_legacy', 'moment', '2026-11-01', '08:00',
    '旧记录', '迁移保留', '', NULL, 0, 0, '{"mood":"calm"}',
    '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z', NULL
  );
`);
legacy.close();

process.env.DB_PATH = dbPath;
process.env.UPLOAD_DIR = uploadDir;

const { getDb, closeDb } = await import('../src/db.js');
const db = getDb();

try {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get('u_legacy');
  assert.equal(user.nickname, '旧用户');
  assert.equal(user.planet, 'earth');

  const entry = db.prepare('SELECT * FROM entries WHERE id = ?').get('e_legacy');
  assert.equal(entry.title, '旧记录');
  assert.equal(entry.payload_json, '{"mood":"calm"}');
  assert.equal(entry.client_ref, null);

  db.prepare(`
    INSERT INTO entries (
      id, user_id, kind, date, time, title, payload_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'e_ledger',
    'u_legacy',
    'ledger',
    '2026-12-01',
    '09:00',
    '早餐',
    '{"amountCents":1800,"direction":"expense","category":"餐饮"}',
    '2026-12-01T00:00:00.000Z',
    '2026-12-01T00:00:00.000Z'
  );
  assert.equal(db.prepare('SELECT kind FROM entries WHERE id = ?').get('e_ledger').kind, 'ledger');
  console.log('BACKEND DATABASE MIGRATION PASS');
} finally {
  closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
