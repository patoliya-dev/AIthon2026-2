import type { Express } from 'express';
import { readJsonObject } from '../body.ts';
import type { CategoriesService } from './service.ts';

export function addCategoryRoutes(app: Express, categories: CategoriesService): void {
  app.get('/categories', (_req, res) => {
    res.json({ data: categories.list() });
  });

  app.post('/categories', readJsonObject, (req, res) => {
    res.status(201).json(categories.create(req.body));
  });

  app.delete('/categories/:id', (req, res) => {
    categories.delete(req.params.id);
    res.status(204).end();
  });
}
