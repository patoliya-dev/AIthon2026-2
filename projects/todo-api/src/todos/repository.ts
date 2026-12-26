import type { DatabaseSync } from 'node:sqlite';
import { decodeText } from '../db.ts';
import { toRowId } from '../ids.ts';
import type { TodoFields } from './validation.ts';

export interface StoredTodo extends TodoFields {
  id: string;
  createdAt: string;
  updatedAt: string;
}

interface TodoRow extends Omit<StoredTodo, 'id' | 'title' | 'description' | 'categoryId'> {
  id: number;
  title: Uint8Array;
  description: Uint8Array | null;
  categoryId: number | null;
}

const selectTodos = `
  SELECT id, CAST(title AS BLOB) AS title, CAST(description AS BLOB) AS description,
    status, priority, due_date AS dueDate,
    category_id AS categoryId, created_at AS createdAt, updated_at AS updatedAt
  FROM todos`;

function toStoredTodo(row: TodoRow): StoredTodo {
  return {
    ...row,
    id: String(row.id),
    title: decodeText(row.title),
    description: row.description === null ? null : decodeText(row.description),
    categoryId: row.categoryId === null ? null : String(row.categoryId),
  };
}

const toCategoryRowId = (id: string | null) => (id === null ? null : toRowId(id));

export type TodosRepository = ReturnType<typeof createTodosRepository>;

export function createTodosRepository(db: DatabaseSync) {
  return {
    list(): StoredTodo[] {
      const rows = db.prepare(`${selectTodos} ORDER BY id`).all() as unknown as TodoRow[];
      return rows.map(toStoredTodo);
    },

    find(id: string): StoredTodo | undefined {
      const row = db.prepare(`${selectTodos} WHERE id = ?`).get(toRowId(id)) as unknown as TodoRow | undefined;
      return row && toStoredTodo(row);
    },

    insert(fields: TodoFields, now: string): string {
      const { lastInsertRowid } = db
        .prepare(
          `INSERT INTO todos
            (title, description, status, priority, due_date, category_id, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          fields.title,
          fields.description,
          fields.status,
          fields.priority,
          fields.dueDate,
          toCategoryRowId(fields.categoryId),
          now,
          now,
        );
      return String(lastInsertRowid);
    },

    update(id: string, fields: TodoFields, now: string): void {
      db.prepare(
        `UPDATE todos
        SET title = ?, description = ?, status = ?, priority = ?, due_date = ?, category_id = ?, updated_at = ?
        WHERE id = ?`,
      ).run(
        fields.title,
        fields.description,
        fields.status,
        fields.priority,
        fields.dueDate,
        toCategoryRowId(fields.categoryId),
        now,
        toRowId(id),
      );
    },

    setUpdatedAt(id: string, now: string): void {
      db.prepare('UPDATE todos SET updated_at = ? WHERE id = ?').run(now, toRowId(id));
    },

    delete(id: string): void {
      db.prepare('DELETE FROM todos WHERE id = ?').run(toRowId(id));
    },
  };
}
