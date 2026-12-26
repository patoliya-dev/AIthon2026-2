import type { DatabaseSync } from 'node:sqlite';
import type { JsonObject } from '../body.ts';
import { inTransaction } from '../db.ts';
import { ApiError } from '../errors.ts';
import type { TodosRepository } from '../todos/repository.ts';
import type { Todo, TodosService } from '../todos/service.ts';
import { validateTitle } from '../todos/validation.ts';
import type { Subtask, SubtasksRepository } from './repository.ts';
import { validateSubtaskChanges } from './validation.ts';

export type SubtasksService = ReturnType<typeof createSubtasksService>;

const todoAlreadyDone = () => new ApiError(409, 'Todo is already done');

function findSubtask(todo: Todo, subtaskId: string): Subtask {
  const subtask = todo.subtasks.find(({ id }) => id === subtaskId);
  if (!subtask) throw new ApiError(404, 'Subtask not found');
  return subtask;
}

export function createSubtasksService(
  db: DatabaseSync,
  subtasks: SubtasksRepository,
  todos: TodosRepository,
  todosService: TodosService,
) {
  function touchTodo(todoId: string): Todo {
    todos.setUpdatedAt(todoId, new Date().toISOString());
    return todosService.get(todoId);
  }

  return {
    create(todoId: string, body: JsonObject): Todo {
      return inTransaction(db, () => {
        const todo = todosService.get(todoId);
        const title = validateTitle(body.title);
        if (todo.status === 'DONE') throw todoAlreadyDone();
        subtasks.insert(todoId, title);
        return touchTodo(todoId);
      });
    },

    update(todoId: string, subtaskId: string, body: JsonObject): Todo {
      return inTransaction(db, () => {
        const todo = todosService.get(todoId);
        const subtask = findSubtask(todo, subtaskId);
        const changes = validateSubtaskChanges(body);
        if (todo.status === 'DONE' && changes.done === false) throw todoAlreadyDone();
        subtasks.update({ ...subtask, ...changes });
        return touchTodo(todoId);
      });
    },

    delete(todoId: string, subtaskId: string): void {
      inTransaction(db, () => {
        findSubtask(todosService.get(todoId), subtaskId);
        subtasks.delete(subtaskId);
        touchTodo(todoId);
      });
    },
  };
}
