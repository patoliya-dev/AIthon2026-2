import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { invalidBody } from './errors.ts';

export type JsonObject = Record<string, unknown>;

const parseJson = express.json({
  type: () => true,
  limit: '1mb',
  // Without this check the parser turns an empty body into {}.
  verify: (_req, _res, buffer) => {
    if (buffer.length === 0) throw invalidBody();
  },
});

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Generic so that each route keeps the types of its own path parameters.
export function readJsonObject<P>(req: Request<P>, res: Response, next: NextFunction): void {
  parseJson(req, res, (error?: unknown) => {
    if (error || !isJsonObject(req.body)) next(invalidBody());
    else next();
  });
}
