import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { test } from 'node:test';
import { expectError, expectNoContent, expectStatus, messages, startApp } from './helpers.ts';
import type { TestApp, Todo } from './helpers.ts';

/** Every endpoint that needs a body, with ids that exist. */
async function bodyEndpoints(app: TestApp): Promise<[string, string][]> {
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  return [
    ['POST', '/categories'],
    ['POST', '/todos'],
    ['PATCH', `/todos/${id}`],
    ['POST', `/todos/${id}/subtasks`],
    ['PATCH', `/todos/${id}/subtasks/${subtask.id}`],
  ];
}

test('KAN-6 AC5: an error body holds only the message', async (t) => {
  const app = await startApp(t);
  const reply = await app.get('/todos/999999');
  expectError(reply, 404, messages.noTodo);
  assert.equal(reply.text, '{"error":"Todo not found"}');
});

test('KAN-6 AC5: unknown routes and unsupported methods return Not found', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  const { id: categoryId } = await app.newCategory('Work');
  const routes = [
    ['GET', '/'], ['GET', '/unknown'], ['POST', '/unknown'],
    ['PUT', '/todos'], ['PATCH', '/todos'], ['DELETE', '/todos'], ['OPTIONS', '/todos'],
    ['PUT', `/todos/${id}`], ['POST', `/todos/${id}`],
    ['GET', `/todos/${id}/subtasks`], ['GET', `/todos/${id}/subtasks/${subtask.id}`],
    ['GET', `/categories/${categoryId}`], ['PATCH', `/categories/${categoryId}`],
    ['GET', '/todos/%'],
  ];
  for (const [method, path] of routes) {
    expectError(await app.raw(method, path), 404, messages.notFound, `${method} ${path}`);
  }
  expectError(await app.raw('POST', '/unknown', '{'), 404, messages.notFound);
});

test('KAN-6: responses do not name the framework', async (t) => {
  const app = await startApp(t);
  for (const path of ['/todos', '/unknown']) {
    const response = await fetch(app.url + path);
    await response.text();
    assert.equal(response.headers.get('x-powered-by'), null, path);
  }
});

test('KAN-6 AC5: an unexpected failure returns a generic 500 and is logged', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const app = await startApp(t);
  const { id } = await app.newTodo();
  app.db.exec('DROP TABLE subtasks');
  expectError(await app.get('/todos'), 500, messages.internal);
  expectError(await app.post(`/todos/${id}/subtasks`, { title: 'A' }), 500, messages.internal);
  assert.equal(log.mock.callCount(), 2);
});

test('KAN-6 AC5: a body that is not a JSON object is rejected by every endpoint that needs one', async (t) => {
  const app = await startApp(t);
  const endpoints = await bodyEndpoints(app);
  const before = await app.snapshot();
  const json = { 'Content-Type': 'application/json' };
  for (const [method, path] of endpoints) {
    for (const body of ['{"title": ', '[]', '[{"title": "A"}]', 'null', '"text"', '5', 'true', '', '   ', undefined]) {
      for (const headers of [json, {}]) {
        expectError(await app.raw(method, path, body, headers), 400, messages.body, `${method} ${path} ${body}`);
      }
    }
  }
  assert.deepEqual(await app.snapshot(), before);
});

test('KAN-6 AC5: a body that cannot be decoded is rejected', async (t) => {
  const app = await startApp(t);
  const body = '{"title": "A"}';
  const headers: Record<string, string>[] = [
    { 'Content-Type': 'application/json; charset=unknown' },
    { 'Content-Encoding': 'gzip' },
    { 'Content-Encoding': 'unknown' },
  ];
  for (const header of headers) {
    expectError(await app.raw('POST', '/todos', body, header), 400, messages.body, JSON.stringify(header));
  }
});

test('KAN-6 AC5: a body over 1 MB is rejected and one of a million bytes is accepted', async (t) => {
  const app = await startApp(t);
  const bodyOf = (size: number) => {
    const empty = JSON.stringify({ title: 'A', description: '' });
    return JSON.stringify({ title: 'A', description: 'x'.repeat(size - empty.length) });
  };
  const accepted = await app.raw<Todo>('POST', '/todos', bodyOf(1_000_000));
  assert.equal(accepted.status, 201);
  expectError(await app.raw('POST', '/todos', bodyOf(1024 * 1024 + 1)), 400, messages.body);
  assert.equal(expectStatus(await app.get<{ total: number }>('/todos'), 200).total, 1);
});

test('KAN-6 AC1: a body is read as JSON whatever the Content-Type', async (t) => {
  const app = await startApp(t);
  const text = '{"title": "A"}';
  for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'application/json; charset=utf-8']) {
    expectStatus(await app.raw('POST', '/todos', text, { 'Content-Type': type }), 201);
  }
  expectStatus(await app.raw('POST', '/todos', new TextEncoder().encode(text)), 201);
});

test('KAN-6 AC1: a body sent with GET or DELETE is ignored', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  // fetch refuses to send a body with GET.
  const get = request(`${app.url}/todos/${id}`, { method: 'GET', headers: { 'Content-Length': 1 } });
  get.end('{');
  const [response] = await once(get, 'response');
  response.resume();
  assert.equal(response.statusCode, 200);
  expectNoContent(await app.raw('DELETE', `/todos/${id}`, '{', { 'Content-Type': 'application/json' }));
});

test('KAN-6 AC1: fields an endpoint does not accept are ignored', async (t) => {
  const app = await startApp(t);
  const extra = { id: '999', createdAt: 5, updatedAt: null, colour: 'red' };
  const category = expectStatus(await app.post<{ id: string }>('/categories', { name: 'Work', ...extra }), 201);
  assert.notEqual(category.id, '999');
  assert.deepEqual(Object.keys(category).sort(), ['id', 'name']);
  const todo = await app.newTodo(extra);
  assert.notEqual(todo.id, '999');
  assert.match(todo.createdAt, /Z$/);
  assert.equal(todo.updatedAt, todo.createdAt);
  assert.equal('colour' in todo, false);
  const added = expectStatus(await app.post<Todo>(`/todos/${todo.id}/subtasks`, { title: 'Step', ...extra }), 201);
  assert.notEqual(added.subtasks[0].id, '999');
  assert.deepEqual(Object.keys(added.subtasks[0]).sort(), ['done', 'id', 'title']);
});

test('KAN-6 AC5: an unreadable body is reported before a missing resource', async (t) => {
  const app = await startApp(t);
  for (const body of ['{', '[]', '']) {
    expectError(await app.raw('PATCH', '/todos/999999', body), 400, messages.body);
    expectError(await app.raw('POST', '/todos/999999/subtasks', body), 400, messages.body);
    expectError(await app.raw('PATCH', '/todos/999999/subtasks/1', body), 400, messages.body);
  }
});

test('KAN-6 AC5: a missing resource is reported before an invalid field', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  for (const body of [{ title: '' }, { description: 5 }, { status: 'X' }, { categoryId: 'unknown' }]) {
    await app.rejects('PATCH', '/todos/999999', body, 404, messages.noTodo);
  }
  await app.rejects('POST', '/todos/999999/subtasks', {}, 404, messages.noTodo);
  await app.rejects('PATCH', '/todos/999999/subtasks/999999', { title: '' }, 404, messages.noTodo);
  await app.rejects('PATCH', `/todos/${id}/subtasks/999999`, { title: '' }, 404, messages.noSubtask);
  await app.rejects('PATCH', `/todos/${id}/subtasks/999999`, { done: 'yes' }, 404, messages.noSubtask);
});

test('KAN-6 AC5: the first invalid todo field is reported, in the documented order', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const invalid: [string, unknown, string][] = [
    ['title', '', messages.titleRequired],
    ['description', 5, messages.body],
    ['status', 'X', messages.status],
    ['priority', 'X', messages.priority],
    ['dueDate', 'X', messages.dueDate],
    ['categoryId', 'unknown', messages.category],
  ];
  for (const [index, [, , message]] of invalid.entries()) {
    // Reversed, so that the order in the body cannot decide.
    const fields = Object.fromEntries(invalid.slice(index).reverse().map(([field, value]) => [field, value]));
    await app.rejects('PATCH', `/todos/${id}`, fields, 400, message);
    await app.rejects('POST', '/todos', { title: 'A', ...fields }, 400, message);
  }
});

test('KAN-6 AC5: an invalid subtask title is reported before an invalid done', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  const path = `/todos/${id}/subtasks/${subtask.id}`;
  await app.rejects('PATCH', path, { done: 'yes', title: '' }, 400, messages.titleRequired);
});

test('KAN-6 AC5: an invalid field is reported before a conflict', async (t) => {
  const app = await startApp(t);
  const open = await app.newTodo();
  await app.newSubtask(open.id, 'Open');
  await app.rejects('PATCH', `/todos/${open.id}`, { status: 'DONE', categoryId: 'unknown' }, 400, messages.category);

  const done = await app.newTodo();
  const subtask = await app.newSubtask(done.id, 'Step', true);
  expectStatus(await app.patch(`/todos/${done.id}`, { status: 'DONE' }), 200);
  const path = `/todos/${done.id}/subtasks`;
  await app.rejects('POST', path, { title: '' }, 400, messages.titleRequired);
  await app.rejects('PATCH', `${path}/${subtask.id}`, { title: '', done: false }, 400, messages.titleRequired);
  await app.rejects('PATCH', `${path}/999999`, { done: false }, 404, messages.noSubtask);
});

test('KAN-6 AC5: a PATCH with one valid and one invalid field changes nothing', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  await app.rejects('PATCH', `/todos/${id}`, { title: 'New', priority: 'X' }, 400, messages.priority);
});
