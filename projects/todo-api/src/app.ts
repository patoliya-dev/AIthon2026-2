import type { DatabaseSync } from 'node:sqlite';
import express from 'express';
import type { Express } from 'express';
import { createCategoriesRepository } from './categories/repository.ts';
import { addCategoryRoutes } from './categories/routes.ts';
import { createCategoriesService } from './categories/service.ts';
import { errorHandler, notFound } from './errors.ts';
import { createSubtasksRepository } from './subtasks/repository.ts';
import { addSubtaskRoutes } from './subtasks/routes.ts';
import { createSubtasksService } from './subtasks/service.ts';
import { createTagsRepository } from './tags/repository.ts';
import { addTagRoutes } from './tags/routes.ts';
import { createTagsService } from './tags/service.ts';
import { createTodosRepository } from './todos/repository.ts';
import { addTodoRoutes } from './todos/routes.ts';
import { createTodosService } from './todos/service.ts';
import { addUiRoutes } from './ui/routes.ts';

export function createApp(db: DatabaseSync): Express {
  const categories = createCategoriesRepository(db);
  const todos = createTodosRepository(db);
  const subtasks = createSubtasksRepository(db);
  const todosService = createTodosService(db, todos, subtasks, categories);

  const app = express();
  app.disable('x-powered-by');
  // Routes go straight on the app: a nested Router would answer OPTIONS itself instead of 404.
  addCategoryRoutes(app, createCategoriesService(db, categories));
  addTodoRoutes(app, todosService);
  addSubtaskRoutes(app, createSubtasksService(db, subtasks, todos, todosService));
  addTagRoutes(app, createTagsService(db, createTagsRepository(db)));
  addUiRoutes(app);
  app.use(() => {
    throw notFound();
  });
  app.use(errorHandler);
  return app;
}
