import type { DatabaseSync } from 'node:sqlite';
import type { JsonObject } from '../body.ts';
import type { CategoriesRepository } from '../categories/repository.ts';
import { inTransaction } from '../db.ts';
import { ApiError } from '../errors.ts';
import type { Subtask, SubtasksRepository } from '../subtasks/repository.ts';
import type { StoredTodo, TodosRepository } from './repository.ts';
import { categoryDoesNotExist, validateNewTodo, validateTodoChanges } from './validation.ts';

export interface Todo extends StoredTodo {
  subtasks: Subtask[];
}

export type TodosService = ReturnType<typeof createTodosService>;

export function createTodosService(
  db: DatabaseSync,
  todos: TodosRepository,
  subtasks: SubtasksRepository,
  categories: CategoriesRepository,
) {
  function get(id: string): Todo {
    const todo = todos.find(id);
    if (!todo) throw new ApiError(404, 'Todo not found');
    return { ...todo, subtasks: subtasks.listByTodo(id) };
  }

  function requireCategory(id: string | null | undefined): void {
    if (typeof id === 'string' && !categories.exists(id)) throw categoryDoesNotExist();
  }

  return {
    get,

    list(): Todo[] {
      const subtasksByTodo = subtasks.listAllByTodo();
      return todos.list().map((todo) => ({ ...todo, subtasks: subtasksByTodo.get(todo.id) ?? [] }));
    },

    create(body: JsonObject): Todo {
      const fields = validateNewTodo(body);
      return inTransaction(db, () => {
        requireCategory(fields.categoryId);
        return get(todos.insert(fields, new Date().toISOString()));
      });
    },

    update(id: string, body: JsonObject): Todo {
      return inTransaction(db, () => {
        const todo = get(id);
        const changes = validateTodoChanges(body);
        requireCategory(changes.categoryId);
        if (changes.status === 'DONE' && todo.subtasks.some((subtask) => !subtask.done)) {
          throw new ApiError(409, 'Complete all subtasks first');
        }
        todos.update(id, { ...todo, ...changes }, new Date().toISOString());
        return get(id);
      });
    },

    delete(id: string): void {
      inTransaction(db, () => {
        get(id);
        todos.delete(id);
      });
    },
  };
}
