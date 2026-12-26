import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Append new migrations; never edit one that has been released.
const migrations = [
  `
  CREATE TABLE categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE
  ) STRICT;

  CREATE TABLE todos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL CHECK (status IN ('TODO', 'IN_PROGRESS', 'DONE')),
    priority TEXT NOT NULL CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
    due_date TEXT,
    category_id INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;
  CREATE INDEX todos_category_id ON todos(category_id);

  CREATE TABLE subtasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    todo_id INTEGER NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1))
  ) STRICT;
  CREATE INDEX subtasks_todo_id ON subtasks(todo_id);
  `,
  `
  CREATE TABLE tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE
  ) STRICT;
  `,
];

export function openDatabase(path: string): DatabaseSync {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  db.function('search_key', { deterministic: true }, (text) =>
    text instanceof Uint8Array ? toSearchKey(decodeText(text)) : null,
  );
  migrate(db);
  return db;
}

/**
 * Decodes free text selected with CAST(... AS BLOB). node:sqlite cuts a text column at the first
 * NUL character when reading it, although the whole text is stored.
 */
export function decodeText(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('utf8');
}

/**
 * Returns the bytes to compare when searching text. SQLite ignores case only for ASCII. Both case
 * steps are needed: lower case first turns a capital sharp s into the small one, which upper case
 * then makes SS, and upper case last removes the different form of a Greek sigma at the end of a word.
 */
export function toSearchKey(text: string): Uint8Array {
  return Buffer.from(text.normalize('NFC').toLowerCase().toUpperCase().normalize('NFC'));
}

export function inTransaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    // SQLite may already have rolled back by itself, for example when the disk is full.
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

function migrate(db: DatabaseSync): void {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let version = row.user_version; version < migrations.length; version++) {
    inTransaction(db, () => {
      db.exec(migrations[version]);
      db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
