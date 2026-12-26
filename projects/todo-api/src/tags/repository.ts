import type { DatabaseSync } from 'node:sqlite';
import { decodeText } from '../db.ts';

export interface Tag {
  id: string;
  name: string;
}

interface TagRow {
  id: number;
  name: Uint8Array;
}

const SQLITE_CONSTRAINT_UNIQUE = 2067;

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && 'errcode' in error && error.errcode === SQLITE_CONSTRAINT_UNIQUE;
}

export type TagsRepository = ReturnType<typeof createTagsRepository>;

export function createTagsRepository(db: DatabaseSync) {
  return {
    nameKeyExists(nameKey: string): boolean {
      return db.prepare('SELECT 1 FROM tags WHERE name_key = ?').get(nameKey) !== undefined;
    },

    /** Returns undefined when the database refuses the name key as a duplicate. */
    insert(name: string, nameKey: string): Tag | undefined {
      try {
        const row = db
          .prepare('INSERT INTO tags (name, name_key) VALUES (?, ?) RETURNING id, CAST(name AS BLOB) AS name')
          .get(name, nameKey) as unknown as TagRow;
        return { id: String(row.id), name: decodeText(row.name) };
      } catch (error) {
        // Safety net: guarantees a 409 if the service's pre-check ever misses a duplicate. Treating
        // every unique violation as a duplicate name is safe only while name_key is the only UNIQUE column.
        if (isUniqueViolation(error)) return undefined;
        throw error;
      }
    },
  };
}
