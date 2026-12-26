import type { Express } from 'express';
import { readJsonObject } from '../body.ts';
import type { SubtasksService } from './service.ts';

export function addSubtaskRoutes(app: Express, subtasks: SubtasksService): void {
  app.post('/todos/:id/subtasks', readJsonObject, (req, res) => {
    res.status(201).json(subtasks.create(req.params.id, req.body));
  });

  app.patch('/todos/:id/subtasks/:subtaskId', readJsonObject, (req, res) => {
    res.json(subtasks.update(req.params.id, req.params.subtaskId, req.body));
  });

  app.delete('/todos/:id/subtasks/:subtaskId', (req, res) => {
    subtasks.delete(req.params.id, req.params.subtaskId);
    res.status(204).end();
  });
}
