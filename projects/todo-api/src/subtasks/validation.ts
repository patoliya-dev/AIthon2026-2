import type { JsonObject } from '../body.ts';
import { invalidBody } from '../errors.ts';
import { validateTitle } from '../todos/validation.ts';

export interface SubtaskFields {
  title: string;
  done: boolean;
}

export function validateSubtaskChanges(body: JsonObject): Partial<SubtaskFields> {
  const changes: Partial<SubtaskFields> = {};
  if (body.title !== undefined) changes.title = validateTitle(body.title);
  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') throw invalidBody();
    changes.done = body.done;
  }
  return changes;
}
