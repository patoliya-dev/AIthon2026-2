import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { decodeText, toSearchKey } from '../db.ts';
import { toRowId } from '../ids.ts';
import type { TodoFields, TodoListQuery } from './validation.ts';

export interface StoredTodo extends TodoFields {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface TodoFilter extends Pick<TodoListQuery, 'status' | 'priority' | 'categoryId' | 'search'> {
  /** Keeps only todos that are overdue on this date. */
  overdueOn?: string;
}

export type TodoPage = Pick<TodoListQuery, 'sort' | 'order' | 'page' | 'limit'>;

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

const priorityRank = "CASE priority WHEN 'LOW' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END";

// Ids follow creation order exactly, while timestamps can repeat.
const orderings: Record<TodoPage['sort'], Record<TodoPage['order'], string>> = {
  createdAt: { asc: 'id ASC', desc: 'id DESC' },
  dueDate: {
    asc: 'due_date IS NULL, due_date ASC, id ASC',
    desc: 'due_date IS NULL, due_date DESC, id ASC',
  },
  priority: { asc: `${priorityRank} ASC, id ASC`, desc: `${priorityRank} DESC, id ASC` },
};

function toWhere({ status, priority, categoryId, search, overdueOn }: TodoFilter) {
  const conditions: string[] = [];
  const values: SQLInputValue[] = [];
  function add(condition: string, ...bound: SQLInputValue[]): void {
    conditions.push(condition);
    values.push(...bound);
  }

  if (status !== undefined) add('status = ?', status);
  if (priority !== undefined) add('priority = ?', priority);
  // An unreadable id becomes NULL, which equals nothing, not even a missing category.
  if (categoryId !== undefined) add('category_id = ?', toRowId(categoryId));
  if (search !== '') {
    const key = toSearchKey(search);
    add(
      `(instr(search_key(CAST(title AS BLOB)), ?) > 0
        OR instr(search_key(CAST(description AS BLOB)), ?) > 0)`,
      key,
      key,
    );
  }
  if (overdueOn !== undefined) add("(due_date < ? AND status <> 'DONE')", overdueOn);

  return { where: conditions.length === 0 ? '' : `WHERE ${conditions.join(' AND ')}`, values };
}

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
    list(filter: TodoFilter, { sort, order, page, limit }: TodoPage): StoredTodo[] {
      const { where, values } = toWhere(filter);
      // The offset of a very high page is beyond the numbers JavaScript holds exactly.
      const offset = BigInt(page - 1) * BigInt(limit);
      const rows = db
        .prepare(`${selectTodos} ${where} ORDER BY ${orderings[sort][order]} LIMIT ? OFFSET ?`)
        .all(...values, limit, offset) as unknown as TodoRow[];
      return rows.map(toStoredTodo);
    },

    count(filter: TodoFilter): number {
      const { where, values } = toWhere(filter);
      const row = db.prepare(`SELECT COUNT(*) AS total FROM todos ${where}`).get(...values) as { total: number };
      return row.total;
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
