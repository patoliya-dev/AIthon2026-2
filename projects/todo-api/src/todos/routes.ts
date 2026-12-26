import type { Express } from 'express';
import { readJsonObject } from '../body.ts';
import type { TodosService } from './service.ts';

export function addTodoRoutes(app: Express, todos: TodosService): void {
  app.get('/todos', (_req, res) => {
    const data = todos.list();
    res.json({ data, total: data.length });
  });

  app.post('/todos', readJsonObject, (req, res) => {
    res.status(201).json(todos.create(req.body));
  });

  app.get('/todos/:id', (req, res) => {
    res.json(todos.get(req.params.id));
  });

  app.patch('/todos/:id', readJsonObject, (req, res) => {
    res.json(todos.update(req.params.id, req.body));
  });

  app.delete('/todos/:id', (req, res) => {
    todos.delete(req.params.id);
    res.status(204).end();
  });
}
