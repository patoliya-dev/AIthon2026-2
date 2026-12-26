import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/db.ts';

export interface Category {
  id: string;
  name: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Todo {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  categoryId: string | null;
  subtasks: Subtask[];
  createdAt: string;
  updatedAt: string;
}

export interface Reply<T> {
  status: number;
  contentType: string | null;
  text: string;
  body: T;
}

export const messages = {
  body: 'Invalid request body',
  titleRequired: 'Title is required',
  titleLong: 'Title must be 100 characters or less',
  status: 'Invalid status. Allowed values: TODO, IN_PROGRESS, DONE',
  priority: 'Invalid priority. Allowed values: LOW, MEDIUM, HIGH',
  dueDate: 'Invalid due date. Use YYYY-MM-DD',
  category: 'Category does not exist',
  overdue: 'Invalid overdue. Allowed values: true, false',
  sort: 'Invalid sort. Allowed values: createdAt, dueDate, priority',
  order: 'Invalid order. Allowed values: asc, desc',
  page: 'Invalid page. Use a number from 1',
  limit: 'Invalid limit. Use a number from 1 to 100',
  nameRequired: 'Category name is required',
  nameTaken: 'Category already exists',
  inUse: 'Category is in use',
  openSubtasks: 'Complete all subtasks first',
  alreadyDone: 'Todo is already done',
  noTodo: 'Todo not found',
  noSubtask: 'Subtask not found',
  noCategory: 'Category not found',
  notFound: 'Not found',
  internal: 'Internal server error',
};

export class TestApp {
  readonly url: string;
  readonly db: DatabaseSync;
  readonly close: () => Promise<void>;

  constructor(url: string, db: DatabaseSync, close: () => Promise<void>) {
    this.url = url;
    this.db = db;
    this.close = close;
  }

  /** Sends the body exactly as given; bytes are sent without a Content-Type header. */
  async raw<T = unknown>(
    method: string,
    path: string,
    body?: string | Uint8Array<ArrayBuffer>,
    headers: Record<string, string> = {},
  ): Promise<Reply<T>> {
    const response = await fetch(this.url + path, { method, body, headers });
    const text = await response.text();
    const parsed = (text === '' ? undefined : JSON.parse(text)) as T;
    return { status: response.status, contentType: response.headers.get('content-type'), text, body: parsed };
  }

  send<T = unknown>(method: string, path: string, body: unknown): Promise<Reply<T>> {
    return this.raw<T>(method, path, JSON.stringify(body), { 'Content-Type': 'application/json' });
  }

  get<T = unknown>(path: string): Promise<Reply<T>> {
    return this.raw<T>('GET', path);
  }

  post<T = unknown>(path: string, body: unknown): Promise<Reply<T>> {
    return this.send<T>('POST', path, body);
  }

  patch<T = unknown>(path: string, body: unknown): Promise<Reply<T>> {
    return this.send<T>('PATCH', path, body);
  }

  delete(path: string): Promise<Reply<unknown>> {
    return this.raw('DELETE', path);
  }

  async newCategory(name: string): Promise<Category> {
    return expectStatus(await this.post<Category>('/categories', { name }), 201);
  }

  async newTodo(fields: Record<string, unknown> = {}): Promise<Todo> {
    return expectStatus(await this.post<Todo>('/todos', { title: 'A', ...fields }), 201);
  }

  /** Adds a subtask, completes it when asked, and returns it. */
  async newSubtask(todoId: string, title: string, done = false): Promise<Subtask> {
    const path = `/todos/${todoId}/subtasks`;
    const added = expectStatus(await this.post<Todo>(path, { title }), 201).subtasks.at(-1);
    assert.ok(added);
    if (!done) return added;
    expectStatus(await this.patch<Todo>(`${path}/${added.id}`, { done: true }), 200);
    return { ...added, done: true };
  }

  async getTodo(id: string): Promise<Todo> {
    return expectStatus(await this.get<Todo>(`/todos/${id}`), 200);
  }

  async snapshot(): Promise<unknown> {
    const todos = expectStatus(await this.get('/todos'), 200);
    const categories = expectStatus(await this.get('/categories'), 200);
    return { todos, categories };
  }

  /** Checks the error and that the rejected request changed nothing. */
  async rejects(method: string, path: string, body: unknown, status: number, message: string): Promise<void> {
    const before = await this.snapshot();
    await tick();
    const reply = body === undefined ? await this.raw(method, path) : await this.send(method, path, body);
    expectError(reply, status, message, `${method} ${path} ${JSON.stringify(body)}`);
    assert.deepEqual(await this.snapshot(), before, 'a rejected request must change nothing');
  }
}

export function expectStatus<T>(reply: Reply<T>, status: number): T {
  assert.equal(reply.status, status, reply.text);
  return reply.body;
}

export function expectError(reply: Reply<unknown>, status: number, message: string, request?: string): void {
  const actual = { status: reply.status, body: reply.body };
  assert.deepEqual(actual, { status, body: { error: message } }, request && `${request} gave ${JSON.stringify(actual)}`);
  assert.match(reply.contentType ?? '', /^application\/json/);
}

export function expectNoContent(reply: Reply<unknown>): void {
  assert.equal(reply.status, 204, reply.text);
  assert.equal(reply.text, '');
}

/** Lets the clock move on, so that a later timestamp differs from an earlier one. */
export const tick = () => delay(5);

export async function openApp(dbPath: string): Promise<TestApp> {
  const db = openDatabase(dbPath);
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  let closed = false;
  return new TestApp(`http://127.0.0.1:${port}`, db, async () => {
    if (closed) return;
    closed = true;
    server.closeAllConnections();
    server.close();
    await once(server, 'close');
    db.close();
  });
}

export async function startApp(t: TestContext): Promise<TestApp> {
  const app = await openApp(':memory:');
  t.after(() => app.close());
  return app;
}

export function tempDatabasePath(t: TestContext): string {
  const folder = mkdtempSync(join(tmpdir(), 'todo-api-test-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return join(folder, 'nested', 'todo.db');
}
