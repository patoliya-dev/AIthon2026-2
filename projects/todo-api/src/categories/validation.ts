import type { JsonObject } from '../body.ts';
import { ApiError } from '../errors.ts';

export function validateCategoryName({ name }: JsonObject): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed === '') throw new ApiError(400, 'Category name is required');
  return trimmed;
}
