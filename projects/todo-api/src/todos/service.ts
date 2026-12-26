import type { DatabaseSync } from 'node:sqlite';
import type { JsonObject } from '../body.ts';
import type { CategoriesRepository } from '../categories/repository.ts';
import { inTransaction } from '../db.ts';
import { ApiError } from '../errors.ts';
import type { Subtask, SubtasksRepository } from '../subtasks/repository.ts';
import type { StoredTodo, TodoFilter, TodosRepository } from './repository.ts';
import { categoryDoesNotExist, validateNewTodo, validateTodoChanges, validateTodoListQuery } from './validation.ts';

export interface Todo extends StoredTodo {
  subtasks: Subtask[];
}

export interface TodoList {
  data: Todo[];
  total: number;
  page: number;
  limit: number;
}

export type TodosService = ReturnType<typeof createTodosService>;

export function createTodosService(
  db: DatabaseSync,
  todos: TodosRepository,
  subtasks: SubtasksRepository,
  categories: CategoriesRepository,
) {
  function withSubtasks(todo: StoredTodo): Todo {
    return { ...todo, subtasks: subtasks.listByTodo(todo.id) };
  }

  function get(id: string): Todo {
    const todo = todos.find(id);
    if (!todo) throw new ApiError(404, 'Todo not found');
    return withSubtasks(todo);
  }

  function requireCategory(id: string | null | undefined): void {
    if (typeof id === 'string' && !categories.exists(id)) throw categoryDoesNotExist();
  }

  return {
    get,

    list(query: Record<string, unknown>): TodoList {
      const { status, priority, categoryId, search, overdue, ...paging } = validateTodoListQuery(query);
      const filter: TodoFilter = {
        status,
        priority,
        categoryId,
        search: search.trim(),
        overdueOn: overdue ? new Date().toISOString().slice(0, 10) : undefined,
      };
      return {
        data: todos.list(filter, paging).map(withSubtasks),
        total: todos.count(filter),
        page: paging.page,
        limit: paging.limit,
      };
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
