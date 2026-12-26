import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { expectError, expectNoContent, expectStatus, messages, openApp, tempDatabasePath } from './helpers.ts';

test('KAN-6 AC6: categories, todos and subtasks are unchanged after a restart', async (t) => {
  const path = tempDatabasePath(t);
  const app = await openApp(path);
  t.after(() => app.close());
  const category = await app.newCategory('\u00c9cole');
  const todo = await app.newTodo({ description: 'a\u0000b', dueDate: '2026-12-31', categoryId: category.id });
  await app.newSubtask(todo.id, 'Done', true);
  await app.newSubtask(todo.id, 'Open');
  const before = await app.snapshot();
  await app.close();

  const restarted = await openApp(path);
  t.after(() => restarted.close());
  assert.deepEqual(await restarted.snapshot(), before);
  expectError(await restarted.post('/categories', { name: 'e\u0301cole' }), 409, messages.nameTaken);
  expectError(await restarted.delete(`/categories/${category.id}`), 409, messages.inUse);
  expectError(await restarted.patch(`/todos/${todo.id}`, { status: 'DONE' }), 409, messages.openSubtasks);
});

test('KAN-6 AC6: ids of deleted items are not reused after a restart', async (t) => {
  const path = tempDatabasePath(t);
  const app = await openApp(path);
  t.after(() => app.close());
  const parent = await app.newTodo();
  const subtask = await app.newSubtask(parent.id, 'Step');
  const todo = await app.newTodo();
  const category = await app.newCategory('Work');
  expectNoContent(await app.delete(`/todos/${parent.id}/subtasks/${subtask.id}`));
  expectNoContent(await app.delete(`/todos/${todo.id}`));
  expectNoContent(await app.delete(`/categories/${category.id}`));
  await app.close();

  const restarted = await openApp(path);
  t.after(() => restarted.close());
  assert.notEqual((await restarted.newTodo()).id, todo.id);
  assert.notEqual((await restarted.newCategory('Work')).id, category.id);
  assert.notEqual((await restarted.newSubtask(parent.id, 'Step')).id, subtask.id);
});

test('MPP-1 AC7: a tag survives a restart and still blocks the same name in another case', async (t) => {
  const path = tempDatabasePath(t);
  const app = await openApp(path);
  t.after(() => app.close());
  const tag = expectStatus(await app.post<{ id: string; name: string }>('/tags', { name: 'Technology' }), 201);
  await app.close();

  const restarted = await openApp(path);
  t.after(() => restarted.close());
  expectError(await restarted.post('/tags', { name: 'technology' }), 409, 'Tag already exists.');
  expectError(await restarted.post('/tags', { name: ' TECHNOLOGY ' }), 409, 'Tag already exists.');
  const next = expectStatus(await restarted.post<{ id: string; name: string }>('/tags', { name: 'News' }), 201);
  assert.notEqual(next.id, tag.id);
});

test('MPP-1 AC7: a second app on the same database file sees tags made by the first', async (t) => {
  const path = tempDatabasePath(t);
  const first = await openApp(path);
  t.after(() => first.close());
  const second = await openApp(path);
  t.after(() => second.close());
  expectStatus(await first.post('/tags', { name: 'Tech' }), 201);
  expectError(await second.post('/tags', { name: 'TECH' }), 409, 'Tag already exists.');
  const count = second.db.prepare('SELECT COUNT(*) AS count FROM tags').get() as { count: number };
  assert.equal(count.count, 1);
});

test('MPP-1 Existing database gains tags: a database made before tags existed keeps its data and accepts tags', async (t) => {
  const path = tempDatabasePath(t);
  const app = await openApp(path);
  t.after(() => app.close());
  const category = await app.newCategory('Work');
  const todo = await app.newTodo({ description: 'Notes', dueDate: '2026-12-31', categoryId: category.id });
  await app.newSubtask(todo.id, 'Done', true);
  await app.newSubtask(todo.id, 'Open');
  const before = await app.snapshot();
  await app.close();

  // Return the file to the schema of migration 1 only, as a database from before this change.
  const old = new DatabaseSync(path);
  old.exec('DROP TABLE tags; PRAGMA user_version = 1;');
  const tables = old.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'tags'").all();
  assert.deepEqual(tables, []);
  old.close();

  const upgraded = await openApp(path);
  t.after(() => upgraded.close());
  assert.deepEqual(await upgraded.snapshot(), before);
  assert.deepEqual({ ...upgraded.db.prepare('PRAGMA user_version').get() }, { user_version: 2 });
  const tag = expectStatus(await upgraded.post<{ id: string; name: string }>('/tags', { name: 'News' }), 201);
  assert.deepEqual(tag, { id: tag.id, name: 'News' });
  expectError(await upgraded.post('/tags', { name: 'news' }), 409, 'Tag already exists.');
  expectError(await upgraded.patch(`/todos/${todo.id}`, { status: 'DONE' }), 409, messages.openSubtasks);
});
