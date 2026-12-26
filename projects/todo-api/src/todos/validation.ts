import type { JsonObject } from '../body.ts';
import { ApiError, invalidBody } from '../errors.ts';

const statuses = ['TODO', 'IN_PROGRESS', 'DONE'] as const;
const priorities = ['LOW', 'MEDIUM', 'HIGH'] as const;
const overdueValues = ['true', 'false'] as const;
const sortFields = ['createdAt', 'dueDate', 'priority'] as const;
const sortOrders = ['asc', 'desc'] as const;
const maxTitleLength = 100;
const maxLimit = 100;

export interface TodoFields {
  title: string;
  description: string | null;
  status: (typeof statuses)[number];
  priority: (typeof priorities)[number];
  dueDate: string | null;
  categoryId: string | null;
}

export interface TodoListQuery {
  status?: TodoFields['status'];
  priority?: TodoFields['priority'];
  categoryId?: string;
  search: string;
  overdue: boolean;
  sort: (typeof sortFields)[number];
  order: (typeof sortOrders)[number];
  page: number;
  limit: number;
}

export const categoryDoesNotExist = () => new ApiError(400, 'Category does not exist');

export function validateTitle(value: unknown): string {
  const title = typeof value === 'string' ? value.trim() : '';
  if (title === '') throw new ApiError(400, 'Title is required');
  // Spreading counts code points, so an emoji is one character and not two.
  if ([...title].length > maxTitleLength) {
    throw new ApiError(400, `Title must be ${maxTitleLength} characters or less`);
  }
  return title;
}

function validateDescription(value: unknown): string | null {
  if (value !== null && typeof value !== 'string') throw invalidBody();
  return value;
}

function validateChoice<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  const choice = allowed.find((item) => item === value);
  if (choice === undefined) {
    throw new ApiError(400, `Invalid ${field}. Allowed values: ${allowed.join(', ')}`);
  }
  return choice;
}

function validateChoiceInAnyCase<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  // Lower case, because upper case would turn other letters, such as a dotless i, into ASCII ones.
  const key = typeof value === 'string' ? value.toLowerCase() : value;
  return validateChoice(
    allowed.find((item) => item.toLowerCase() === key),
    allowed,
    field,
  );
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  // Date rolls 2026-02-30 over to March, so the text must survive the round trip.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function validateDueDate(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || !isCalendarDate(value)) {
    throw new ApiError(400, 'Invalid due date. Use YYYY-MM-DD');
  }
  return value;
}

function validateCategoryId(value: unknown): string | null {
  if (value !== null && typeof value !== 'string') throw categoryDoesNotExist();
  return value;
}

/** Checks the fields that were sent, in the order the API reports errors. */
export function validateTodoChanges(body: JsonObject): Partial<TodoFields> {
  const changes: Partial<TodoFields> = {};
  if (body.title !== undefined) changes.title = validateTitle(body.title);
  if (body.description !== undefined) changes.description = validateDescription(body.description);
  if (body.status !== undefined) changes.status = validateChoice(body.status, statuses, 'status');
  if (body.priority !== undefined) changes.priority = validateChoice(body.priority, priorities, 'priority');
  if (body.dueDate !== undefined) changes.dueDate = validateDueDate(body.dueDate);
  if (body.categoryId !== undefined) changes.categoryId = validateCategoryId(body.categoryId);
  return changes;
}

export function validateNewTodo(body: JsonObject): TodoFields {
  const title = validateTitle(body.title);
  return {
    description: null,
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: null,
    categoryId: null,
    ...validateTodoChanges(body),
    title,
  };
}

function parseWholeNumber(value: unknown, max: number): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number >= 1 && number <= max ? number : null;
}

function validatePage(value: unknown): number {
  const page = parseWholeNumber(value, Number.MAX_SAFE_INTEGER);
  if (page === null) throw new ApiError(400, 'Invalid page. Use a number from 1');
  return page;
}

function validateLimit(value: unknown): number {
  const limit = parseWholeNumber(value, maxLimit);
  if (limit === null) throw new ApiError(400, `Invalid limit. Use a number from 1 to ${maxLimit}`);
  return limit;
}

function firstText(value: unknown): string | undefined {
  const first: unknown = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' ? first : undefined;
}

/**
 * Checks the query parameters in the order the API reports errors. A repeated parameter arrives as
 * an array and is invalid, except that search and categoryId use their first value.
 */
export function validateTodoListQuery(query: Record<string, unknown>): TodoListQuery {
  const { status, priority, categoryId, search, overdue = 'false' } = query;
  const { sort = 'createdAt', order = 'asc', page = '1', limit = '20' } = query;
  return {
    status: status === undefined ? undefined : validateChoiceInAnyCase(status, statuses, 'status'),
    priority: priority === undefined ? undefined : validateChoiceInAnyCase(priority, priorities, 'priority'),
    categoryId: firstText(categoryId),
    search: firstText(search) ?? '',
    overdue: validateChoice(overdue, overdueValues, 'overdue') === 'true',
    sort: validateChoice(sort, sortFields, 'sort'),
    order: validateChoice(order, sortOrders, 'order'),
    page: validatePage(page),
    limit: validateLimit(limit),
  };
}
