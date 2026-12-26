import type { DatabaseSync } from 'node:sqlite';
import { decodeText } from '../db.ts';
import { toRowId } from '../ids.ts';

export interface Category {
  id: string;
  name: string;
}

interface CategoryRow {
  id: number;
  name: Uint8Array;
}

export type CategoriesRepository = ReturnType<typeof createCategoriesRepository>;

export function createCategoriesRepository(db: DatabaseSync) {
  return {
    list(): Category[] {
      const rows = db
        .prepare('SELECT id, CAST(name AS BLOB) AS name FROM categories ORDER BY id')
        .all() as unknown as CategoryRow[];
      return rows.map((row) => ({ id: String(row.id), name: decodeText(row.name) }));
    },

    exists(id: string): boolean {
      return db.prepare('SELECT 1 FROM categories WHERE id = ?').get(toRowId(id)) !== undefined;
    },

    nameKeyExists(nameKey: string): boolean {
      return db.prepare('SELECT 1 FROM categories WHERE name_key = ?').get(nameKey) !== undefined;
    },

    isInUse(id: string): boolean {
      return db.prepare('SELECT 1 FROM todos WHERE category_id = ? LIMIT 1').get(toRowId(id)) !== undefined;
    },

    insert(name: string, nameKey: string): Category {
      const { lastInsertRowid } = db
        .prepare('INSERT INTO categories (name, name_key) VALUES (?, ?)')
        .run(name, nameKey);
      return { id: String(lastInsertRowid), name };
    },

    delete(id: string): void {
      db.prepare('DELETE FROM categories WHERE id = ?').run(toRowId(id));
    },
  };
}
