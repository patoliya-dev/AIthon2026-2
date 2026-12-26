import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectNoContent, expectStatus, messages, startApp } from './helpers.ts';
import type { TestApp, Todo } from './helpers.ts';

const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const unknownIds = ['999999', 'abc', '01', '1.0', '1abc', '99999999999999999999'];

/** Sends the invalid field to both POST and PATCH and expects the same error. */
async function rejectsField(app: TestApp, field: string, values: unknown[], message: string): Promise<void> {
  const { id } = await app.newTodo();
  for (const value of values) {
    await app.rejects('POST', '/todos', { title: 'A', [field]: value }, 400, message);
    await app.rejects('PATCH', `/todos/${id}`, { [field]: value }, 400, message);
  }
}

test('KAN-6 AC1: creating a todo returns every field in the documented form', async (t) => {
  const app = await startApp(t);
  const before = Date.now();
  const todo = await app.newTodo({ title: 'Prepare demo', priority: 'HIGH', dueDate: '2026-12-31' });
  const after = Date.now();
  assert.equal(typeof todo.id, 'string');
  assert.notEqual(todo.id, '');
  assert.match(todo.createdAt, timestamp);
  assert.ok(Date.parse(todo.createdAt) >= before && Date.parse(todo.createdAt) <= after);
  assert.deepEqual(todo, {
    id: todo.id,
    title: 'Prepare demo',
    description: null,
    status: 'TODO',
    priority: 'HIGH',
    dueDate: '2026-12-31',
    categoryId: null,
    subtasks: [],
    createdAt: todo.createdAt,
    updatedAt: todo.createdAt,
  });
});

test('KAN-6 AC2: fields that are not sent get their defaults', async (t) => {
  const app = await startApp(t);
  const { id, createdAt, updatedAt, ...rest } = await app.newTodo();
  const defaults = {
    title: 'A',
    description: null,
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: null,
    categoryId: null,
    subtasks: [],
  };
  assert.deepEqual(rest, defaults);
  assert.deepEqual(await app.getTodo(id), { id, createdAt, updatedAt, ...defaults });
});

test('KAN-6 AC2: null for description, dueDate and categoryId means not set', async (t) => {
  const app = await startApp(t);
  const todo = await app.newTodo({ description: null, dueDate: null, categoryId: null });
  assert.deepEqual([todo.description, todo.dueDate, todo.categoryId], [null, null, null]);
});

test('KAN-6 AC1: a todo created with every field returns each value sent', async (t) => {
  const app = await startApp(t);
  const category = await app.newCategory('Work');
  const fields = {
    title: 'Demo',
    description: 'Slides',
    status: 'IN_PROGRESS',
    priority: 'LOW',
    dueDate: '2026-12-31',
    categoryId: category.id,
  };
  const todo = await app.newTodo(fields);
  assert.deepEqual(todo, { ...todo, ...fields });
  assert.deepEqual(await app.getTodo(todo.id), todo);
});

test('KAN-6 AC1: every status and priority is accepted, including creating a todo as DONE', async (t) => {
  const app = await startApp(t);
  for (const status of ['TODO', 'IN_PROGRESS', 'DONE']) assert.equal((await app.newTodo({ status })).status, status);
  for (const priority of ['LOW', 'MEDIUM', 'HIGH']) {
    assert.equal((await app.newTodo({ priority })).priority, priority);
  }
});

test('KAN-6 AC1: subtasks sent when creating a todo are ignored', async (t) => {
  const app = await startApp(t);
  for (const subtasks of [[{ title: 'B' }], 5, null]) {
    const { id } = await app.newTodo({ subtasks });
    assert.deepEqual((await app.getTodo(id)).subtasks, []);
  }
});

test('KAN-6 AC1: a title may have 100 characters after trimming, counting an emoji as one', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  for (const title of ['x'.repeat(100), '\u{1F600}'.repeat(100), 'x', 'a\u0000b']) {
    assert.equal((await app.newTodo({ title: `  ${title}  ` })).title, title);
    assert.equal(expectStatus(await app.patch<Todo>(`/todos/${id}`, { title: `  ${title}  ` }), 200).title, title);
    assert.equal((await app.getTodo(id)).title, title);
  }
});

test('KAN-6 AC5: a missing, null, non-text, empty or blank todo title is rejected', async (t) => {
  const app = await startApp(t);
  await app.rejects('POST', '/todos', {}, 400, messages.titleRequired);
  await rejectsField(app, 'title', [null, 123, true, ['A'], '', '   '], messages.titleRequired);
});

test('KAN-6 AC5: a todo title of 101 characters is rejected', async (t) => {
  const app = await startApp(t);
  await rejectsField(app, 'title', ['x'.repeat(101), '\u{1F600}'.repeat(101)], messages.titleLong);
});

test('KAN-6 AC1: a description is kept exactly as sent', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  for (const description of ['', ' note ', 'a\u0000b', '\u0000', 'line\nE\u0301 \u{1F600}', 'x'.repeat(20_000)]) {
    const created = await app.newTodo({ description });
    assert.equal(created.description, description);
    assert.equal((await app.getTodo(created.id)).description, description);
    const changed = expectStatus(await app.patch<Todo>(`/todos/${id}`, { description }), 200);
    assert.equal(changed.description, description);
    const list = expectStatus(await app.get<{ data: Todo[] }>('/todos'), 200);
    assert.equal(list.data.at(-1)?.description, description);
  }
});

test('KAN-6 AC5: a description that is not text is rejected', async (t) => {
  const app = await startApp(t);
  await rejectsField(app, 'description', [5, false, {}, ['A']], messages.body);
});

test('KAN-6 AC5: an invalid status is rejected', async (t) => {
  const app = await startApp(t);
  await rejectsField(app, 'status', ['done', 'OPEN', '', ' DONE', 1, null, ['DONE']], messages.status);
});

test('KAN-6 AC5: an invalid priority is rejected', async (t) => {
  const app = await startApp(t);
  await rejectsField(app, 'priority', ['high', 'URGENT', '', 1, null, ['HIGH']], messages.priority);
});

test('KAN-6 AC5: an invalid due date is rejected', async (t) => {
  const app = await startApp(t);
  const values = [
    '2026-02-30', '2027-02-29', '2100-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00',
    '31-12-2026', '2026-1-5', '2026/12/31', '2026-12-31T00:00:00Z', ' 2026-12-31', '2026-12-31\n',
    '', 'tomorrow', 20261231, true, ['2026-12-31'],
  ];
  await rejectsField(app, 'dueDate', values, messages.dueDate);
});

test('KAN-6 AC1: leap days and past dates are valid due dates', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  for (const dueDate of ['2028-02-29', '2000-02-29', '2020-01-01', '2026-12-31']) {
    assert.equal((await app.newTodo({ dueDate })).dueDate, dueDate);
    assert.equal(expectStatus(await app.patch<Todo>(`/todos/${id}`, { dueDate }), 200).dueDate, dueDate);
  }
});

test('KAN-6 AC5: a categoryId that is not the text id of an existing category is rejected', async (t) => {
  const app = await startApp(t);
  const deleted = await app.newCategory('Old');
  const { id } = await app.newCategory('Work');
  expectNoContent(await app.delete(`/categories/${deleted.id}`));
  const values = [deleted.id, 'unknown', '999999', '', `0${id}`, `${id}.0`, `${id} `, Number(id), true, [id]];
  await rejectsField(app, 'categoryId', values, messages.category);
});

test('KAN-6 AC1: todos are listed in creation order with their subtasks and total', async (t) => {
  const app = await startApp(t);
  assert.deepEqual(expectStatus(await app.get('/todos'), 200), { data: [], total: 0, page: 1, limit: 20 });
  const ids: string[] = [];
  for (const title of ['A', 'B', 'C']) ids.push((await app.newTodo({ title })).id);
  await app.newSubtask(ids[2], 'of C');
  await app.newSubtask(ids[0], 'of A');
  await app.newSubtask(ids[2], 'of C too', true);
  expectStatus(await app.patch(`/todos/${ids[0]}`, { priority: 'HIGH' }), 200);
  const list = expectStatus(await app.get<{ data: Todo[]; total: number }>('/todos'), 200);
  assert.deepEqual(list, { data: await Promise.all(ids.map((id) => app.getTodo(id))), total: 3, page: 1, limit: 20 });
  assert.deepEqual(list.data.map(({ title }) => title), ['A', 'B', 'C']);
  assert.deepEqual(
    list.data.map(({ subtasks }) => subtasks.map(({ title, done }) => [title, done])),
    [[['of A', false]], [], [['of C', false], ['of C too', true]]],
  );
});

test('KAN-6 AC1: getting a todo returns it with its subtasks', async (t) => {
  const app = await startApp(t);
  const todo = await app.newTodo({ title: 'Demo' });
  const subtask = await app.newSubtask(todo.id, 'Step');
  const { updatedAt } = await app.getTodo(todo.id);
  assert.deepEqual(await app.getTodo(todo.id), { ...todo, updatedAt, subtasks: [subtask] });
});

test('KAN-6 AC5: getting, changing or deleting an unknown todo returns 404', async (t) => {
  const app = await startApp(t);
  await app.newTodo();
  for (const id of unknownIds) {
    await app.rejects('GET', `/todos/${id}`, undefined, 404, messages.noTodo);
    await app.rejects('PATCH', `/todos/${id}`, {}, 404, messages.noTodo);
    await app.rejects('DELETE', `/todos/${id}`, undefined, 404, messages.noTodo);
  }
});

test('KAN-6 AC1: deleting a todo removes it and its subtasks, and leaves other todos alone', async (t) => {
  const app = await startApp(t);
  const todo = await app.newTodo();
  const open = await app.newSubtask(todo.id, 'Open');
  const done = await app.newSubtask(todo.id, 'Done', true);
  const other = await app.newTodo();
  await app.newSubtask(other.id, 'Kept');
  const kept = await app.getTodo(other.id);

  expectNoContent(await app.delete(`/todos/${todo.id}`));
  assert.deepEqual(expectStatus(await app.get('/todos'), 200), { data: [kept], total: 1, page: 1, limit: 20 });
  await app.rejects('GET', `/todos/${todo.id}`, undefined, 404, messages.noTodo);
  await app.rejects('DELETE', `/todos/${todo.id}`, undefined, 404, messages.noTodo);
  await app.rejects('POST', `/todos/${todo.id}/subtasks`, { title: 'A' }, 404, messages.noTodo);
  for (const { id } of [open, done]) {
    await app.rejects('PATCH', `/todos/${todo.id}/subtasks/${id}`, { done: true }, 404, messages.noTodo);
    await app.rejects('DELETE', `/todos/${todo.id}/subtasks/${id}`, undefined, 404, messages.noTodo);
  }
});
