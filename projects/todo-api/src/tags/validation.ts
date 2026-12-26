import type { JsonObject } from '../body.ts';
import { ApiError } from '../errors.ts';

const MAX_NAME_LENGTH = 50;

// `\s` matches exactly the characters trim() removes, so trimming and collapsing agree on whitespace.
function normaliseName(name: string): string {
  return name.trim().replace(/\s+/gu, ' ');
}

export function validateTagName({ name }: JsonObject): string {
  const normalised = typeof name === 'string' ? normaliseName(name) : '';
  if (normalised === '') throw new ApiError(400, 'Tag name is required');
  // Spreading counts code points; .length counts UTF-16 units and would count an emoji twice.
  if ([...normalised].length > MAX_NAME_LENGTH) {
    throw new ApiError(400, 'Tag name must be 50 characters or fewer.');
  }
  return normalised;
}
