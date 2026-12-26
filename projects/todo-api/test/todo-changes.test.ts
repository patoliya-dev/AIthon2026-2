import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectStatus, messages, startApp, tick } from './helpers.ts';
import type { TestApp, Todo } from './helpers.ts';

async function fullTodo(app: TestApp): Promise<Todo> {
  const { id: categoryId } = await app.newCategory('Work');
  const { id } = await app.newTodo({ description: 'Slides', priority: 'HIGH', dueDate: '2026-12-31', categoryId });
  await app.newSubtask(id, 'Done', true);
  await app.newSubtask(id, 'Open');
  return app.getTodo(id);
}

/** Sends the PATCH after a pause and checks that only the expected fields and updatedAt changed. */
async function changesOnly(app: TestApp, todo: Todo, body: unknown, expected: Partial<Todo>): Promise<Todo> {
  await tick();
  const changed = expectStatus(await app.patch<Todo>(`/todos/${todo.id}`, body), 200);
  assert.ok(changed.updatedAt > todo.updatedAt, 'updatedAt must be later');
  assert.deepEqual(changed, { ...todo, ...expected, updatedAt: changed.updatedAt });
  assert.deepEqual(await app.getTodo(todo.id), changed);
  return changed;
}

test('KAN-6 AC3: PATCH changes only the field sent and updatedAt', async (t) => {
  const app = await startApp(t);
  const other = await app.newCategory('Home');
  const untouched = await app.newTodo({ title: 'Other' });
  let todo = await fullTodo(app);
  const changes: Partial<Todo>[] = [
    { priority: 'LOW' },
    { title: 'New' },
    { description: 'Changed' },
    { status: 'IN_PROGRESS' },
    { dueDate: '2028-02-29' },
    { categoryId: other.id },
  ];
  for (const change of changes) todo = await changesOnly(app, todo, change, change);
  assert.deepEqual(await app.getTodo(untouched.id), untouched);
});

test('KAN-6 AC3: PATCH changes several fields at once', async (t) => {
  const app = await startApp(t);
  const change = { title: 'New', status: 'IN_PROGRESS', dueDate: null };
  await changesOnly(app, await fullTodo(app), change, change);
});

test('KAN-6 AC3: null clears description, dueDate and categoryId', async (t) => {
  const app = await startApp(t);
  const cleared = { description: null, dueDate: null, categoryId: null };
  await changesOnly(app, await fullTodo(app), cleared, cleared);
});

test('KAN-6 AC3: null clears one optional field and leaves the others', async (t) => {
  const app = await startApp(t);
  let todo = await fullTodo(app);
  for (const change of [{ description: null }, { dueDate: null }, { categoryId: null }]) {
    todo = await changesOnly(app, todo, change, change);
  }
});

test('KAN-6 AC3: PATCH without an accepted field succeeds and updates only updatedAt', async (t) => {
  const app = await startApp(t);
  let todo = await fullTodo(app);
  const bodies = [{}, { subtasks: [] }, { subtasks: 5 }, { id: '999', createdAt: 5, updatedAt: 'x', colour: 'red' }];
  for (const body of bodies) todo = await changesOnly(app, todo, body, {});
});

test('KAN-6 AC4: a todo with an open subtask cannot be moved to DONE', async (t) => {
  const app = await startApp(t);
  const { id } = await fullTodo(app);
  await app.rejects('PATCH', `/todos/${id}`, { status: 'DONE', title: 'New' }, 409, messages.openSubtasks);
  await app.rejects('PATCH', `/todos/${id}`, { status: 'DONE' }, 409, messages.openSubtasks);
});

test('KAN-6 AC4: a todo with open subtasks still accepts other changes', async (t) => {
  const app = await startApp(t);
  let todo = await fullTodo(app);
  for (const change of [{ status: 'IN_PROGRESS' }, { status: 'TODO' }, { title: 'New' }]) {
    todo = await changesOnly(app, todo, change, change);
  }
});

test('KAN-6 AC4: a todo with only done subtasks, or none, can be moved to DONE', async (t) => {
  const app = await startApp(t);
  const blocked = await app.newTodo();
  await app.newSubtask(blocked.id, 'Open in another todo');
  const empty = await app.newTodo();
  const { id } = await app.newTodo();
  await app.newSubtask(id, 'One', true);
  await app.newSubtask(id, 'Two', true);
  await changesOnly(app, empty, { status: 'DONE' }, { status: 'DONE' });
  await changesOnly(app, await app.getTodo(id), { status: 'DONE' }, { status: 'DONE' });
});

test('KAN-6 AC4: completing the last open subtask lets the todo be DONE, and reopening it blocks again', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  const path = `/todos/${id}/subtasks/${subtask.id}`;
  await app.rejects('PATCH', `/todos/${id}`, { status: 'DONE' }, 409, messages.openSubtasks);
  expectStatus(await app.patch(path, { done: true }), 200);
  expectStatus(await app.patch(`/todos/${id}`, { status: 'DONE' }), 200);
  expectStatus(await app.patch(`/todos/${id}`, { status: 'TODO' }), 200);
  expectStatus(await app.patch(path, { done: false }), 200);
  await app.rejects('PATCH', `/todos/${id}`, { status: 'DONE' }, 409, messages.openSubtasks);
});

test('KAN-6 AC4: a DONE todo accepts DONE again and other changes', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo({ status: 'DONE' });
  await changesOnly(app, await app.getTodo(id), { status: 'DONE' }, {});
  await changesOnly(app, await app.getTodo(id), { title: 'New' }, { title: 'New' });
});
