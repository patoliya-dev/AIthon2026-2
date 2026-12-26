import type { Express } from 'express';
import { readJsonObject } from '../body.ts';
import type { TagsService } from './service.ts';

export function addTagRoutes(app: Express, tags: TagsService): void {
  app.post('/tags', readJsonObject, (req, res) => {
    res.status(201).json(tags.create(req.body));
  });
}
