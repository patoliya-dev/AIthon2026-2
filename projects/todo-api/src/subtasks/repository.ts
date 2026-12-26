import type { DatabaseSync } from 'node:sqlite';
import { decodeText } from '../db.ts';
import { toRowId } from '../ids.ts';
import type { SubtaskFields } from './validation.ts';

export interface Subtask extends SubtaskFields {
  id: string;
}

interface SubtaskRow {
  id: number;
  todoId: number;
  title: Uint8Array;
  done: number;
}

const selectSubtasks = 'SELECT id, todo_id AS todoId, CAST(title AS BLOB) AS title, done FROM subtasks';

const toSubtask = (row: SubtaskRow): Subtask => ({
  id: String(row.id),
  title: decodeText(row.title),
  done: row.done === 1,
});

export type SubtasksRepository = ReturnType<typeof createSubtasksRepository>;

export function createSubtasksRepository(db: DatabaseSync) {
  return {
    listByTodo(todoId: string): Subtask[] {
      const rows = db
        .prepare(`${selectSubtasks} WHERE todo_id = ? ORDER BY id`)
        .all(toRowId(todoId)) as unknown as SubtaskRow[];
      return rows.map(toSubtask);
    },

    listAllByTodo(): Map<string, Subtask[]> {
      const rows = db.prepare(`${selectSubtasks} ORDER BY id`).all() as unknown as SubtaskRow[];
      const byTodo = new Map<string, Subtask[]>();
      for (const row of rows) {
        const todoId = String(row.todoId);
        const group = byTodo.get(todoId);
        if (group) group.push(toSubtask(row));
        else byTodo.set(todoId, [toSubtask(row)]);
      }
      return byTodo;
    },

    insert(todoId: string, title: string): void {
      db.prepare('INSERT INTO subtasks (todo_id, title) VALUES (?, ?)').run(toRowId(todoId), title);
    },

    update({ id, title, done }: Subtask): void {
      db.prepare('UPDATE subtasks SET title = ?, done = ? WHERE id = ?').run(title, done ? 1 : 0, toRowId(id));
    },

    delete(id: string): void {
      db.prepare('DELETE FROM subtasks WHERE id = ?').run(toRowId(id));
    },
  };
}
